import wixData from 'wix-data';
import { response } from 'wix-http-functions';
import { createHash } from 'crypto';

// Enable only after the published read-only probe works in both game views.
const writesEnabled = false;
const gameOrigin = 'https://localkonbini-wixsite-com.filesusr.com';
const scores = 'TaiyakiScores';
const guards = 'TaiyakiGuards';
const read = { suppressAuth: true, consistentRead: true };
const write = { suppressAuth: true };
const runPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function reply(status, body) {
  const headers = {
    'Access-Control-Allow-Origin': gameOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  };
  return response({ status, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
}

function allowed(request) {
  return request.headers.origin === gameOrigin;
}

export function options_taiyaki(request) {
  return allowed(request) ? reply(204) : response({ status: 403 });
}

function ranked() {
  return wixData.query(scores).eq('hidden', false)
    .descending('score').ascending('_createdDate', '_id');
}

async function board() {
  return (await ranked().limit(10).find(read)).items;
}

function standings(rows, runId) {
  return reply(200, {
    rows: rows.map(({ initials, score }) => ({ initials, score })),
    highlight: rows.findIndex((row) => row._id === runId),
    writable: writesEnabled,
  });
}

export async function get_taiyaki(request) {
  if (!allowed(request)) return response({ status: 403 });
  try {
    return standings(await board(), request.query?.run);
  } catch {
    return reply(503, { error: 'unavailable' });
  }
}

async function lookup(collection, id) {
  return (await wixData.query(collection).eq('_id', id).limit(1).find(read)).items[0];
}

// A concurrent duplicate must never overwrite a score or a rate-limit record.
async function insertOnce(collection, item) {
  try {
    await wixData.insert(collection, item, write);
    return null;
  } catch (error) {
    const existing = await lookup(collection, item._id);
    if (!existing) throw error;
    return existing;
  }
}

// Share five-second buckets across backend instances without storing raw IPs.
function rateKey(ip) {
  const bucket = Math.floor(Date.now() / 5000);
  const digest = createHash('sha256').update(bucket + ':' + ip).digest('hex');
  return 'r-' + digest.slice(0, 32);
}

async function prune() {
  // Keep recent runs and deletion markers beyond the full retry window.
  const cutoff = new Date(Date.now() - 21 * 60000);
  const expired = await wixData.query(guards).lt('_updatedDate', cutoff).limit(100).find(read);
  const displaced = await ranked().skip(10).limit(100).find(read);
  const old = displaced.items.filter((row) => row._createdDate < cutoff);
  if (expired.items.length) await wixData.bulkRemove(guards, expired.items.map(r => r._id), write);
  if (old.length) await wixData.bulkRemove(scores, old.map(r => r._id), { ...write, suppressHooks: true });
}

export async function post_taiyaki(request) {
  if (!allowed(request)) return response({ status: 403 });
  if (!writesEnabled) return reply(503, { error: 'readonly' });
  if (!/^application\/json(?:;|$)/i.test(request.headers['content-type'] || ''))
    return reply(415, { error: 'format' });
  let data;
  try {
    data = await request.body.json();
  } catch {
    return reply(400, { error: 'format' });
  }
  const { runId, initials, score } = data || {};
  if (typeof runId !== 'string' || !runPattern.test(runId) ||
      !Number.isSafeInteger(score) || score < 1 || score > 999999)
    return reply(400, { error: 'invalid' });
  if (typeof initials !== 'string' || !/^[A-Z]{3}$/.test(initials))
    return reply(422, { error: 'initials' });

  try {
    if (!request.ip || await insertOnce(guards, { _id: rateKey(request.ip) }))
      return reply(429, { error: 'slow' });
    // Clean even on a rejected score so bursts cannot leave permanent rate records.
    await prune();
    let existing = await lookup(scores, runId);
    if (!existing) {
      if (await lookup(guards, runId)) return reply(409, { error: 'closed' });
      const rows = await board();
      if (rows.length === 10 && score <= rows[9].score) return reply(409, { error: 'rank' });
      existing = await insertOnce(scores, { _id: runId, initials, score, hidden: false });
    }
    if (existing && (existing.hidden || existing.score !== score || existing.initials !== initials))
      return reply(409, { error: 'closed' });
    const fresh = await board();
    if (!existing && !fresh.some(row => row._id === runId)) return reply(409, { error: 'rank' });
    return standings(fresh, runId);
  } catch {
    return reply(503, { error: 'unavailable' });
  }
}
