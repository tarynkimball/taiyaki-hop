const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { randomUUID, createHash } = require('node:crypto');
const source = (name) => readFileSync(name, 'utf8');
const origin = 'https://localkonbini-wixsite-com.filesusr.com';

// Execute the deployment files against an in-memory subset of the Wix Data API.
function backend(enable = true) {
  const tables = { TaiyakiScores: new Map(), TaiyakiGuards: new Map() };
  let now = Date.now();
  const wixData = {
    async insert(name, item, options) {
      if (tables[name].has(item._id)) throw Error('duplicate');
      return this.save(name, item, options);
    },
    async save(name, item, options) {
      assert.equal(options.suppressAuth, true);
      const row = { ...item, _createdDate: new Date(now++), _updatedDate: new Date(now) };
      tables[name].set(item._id, row);
      return row;
    },
    async bulkRemove(name, ids) {
      ids.forEach(id => tables[name].delete(id));
    },
    query(name) {
      let rows = Array.from(tables[name].values());
      let offset = 0;
      let count = 50;
      const order = [];
      return {
        eq(k, v) { rows = rows.filter(r => r[k] === v); return this; },
        lt(k, v) { rows = rows.filter(r => r[k] < v); return this; },
        ascending(...keys) { for (const k of keys) order.push([k, 1]); return this; },
        descending(k) { order.push([k, -1]); return this; },
        skip(n) { offset = n; return this; },
        limit(n) { count = n; return this; },
        async find(options) {
          assert.ok(options.consistentRead && options.suppressAuth);
          rows.sort((a, b) => {
            for (const [key, sign] of order) {
              if (a[key] < b[key]) return -sign;
              if (a[key] > b[key]) return sign;
            }
            return 0;
          });
          return { items: rows.slice(offset, offset + count) };
        },
      };
    },
  };
  const context = vm.createContext({ wixData, createHash, response: r => r });
  for (const file of ['http-functions', 'data']) {
    let code = source('wix/backend/' + file + '.js').replace(/^import .*$/gm, '').replace(/^export /gm, '');
    if (enable) code = code.replace('writesEnabled = false', 'writesEnabled = true');
    vm.runInContext(code, context);
  }
  const request = (data, ip = randomUUID()) => ({
    headers: { origin, 'content-type': 'application/json' }, body: { json: async () => data }, ip,
  });
  return {
    context, tables, request,
    post: (data, ip) => context.post_taiyaki(request(data, ip)),
    read: async () => JSON.parse((await context.get_taiyaki(request())).body),
  };
}
const run = (score = 42) => ({ runId: randomUUID(), initials: 'TAI', score });

test('read-only default, exact origin and preflight', async () => {
  const { context, post, request, read } = backend(false);
  assert.equal((await post(run())).status, 503);
  assert.equal((await read()).writable, false);
  const preflight = context.options_taiyaki(request());
  assert.equal(preflight.status, 204);
  assert.equal(preflight.headers['Access-Control-Allow-Origin'], origin);
  for (const bad of ['null', origin + '.invalid', undefined]) {
    const req = { headers: { origin: bad } };
    assert.equal((await context.get_taiyaki(req)).status, 403);
    assert.equal((await context.post_taiyaki(req)).status, 403);
    assert.equal(context.options_taiyaki(req).status, 403);
  }
});

test('server validation, timestamp authority, rate limit and public response fields', async () => {
  const { post, read, tables } = backend();
  for (const score of [0, -1, '2', 1.1, 1000000]) assert.equal((await post(run(score))).status, 400);
  for (const initials of ['AAA!', 'aBc', 'A1B', null])
    assert.equal((await post({ ...run(), initials })).status, 422);
  assert.equal((await post({ ...run(), runId: 'bad' })).status, 400);
  assert.equal((await backend().post({ ...run(), initials: 'ASS' })).status, 200);
  const data = { ...run(), _createdDate: 0, hidden: true };
  assert.equal((await post(data, 'same')).status, 200);
  assert.equal((await post(run(), 'same')).status, 429);
  assert.ok(tables.TaiyakiScores.get(data.runId)._createdDate instanceof Date);
  assert.deepEqual((await read()).rows, [{ initials: 'TAI', score: 42 }]);
});

test('lost confirmation, concurrent duplicate, hidden and deleted retries', async () => {
  const { context, tables, post, read } = backend();
  const data = run();
  await Promise.all([post(data), post(data)]);
  assert.equal(tables.TaiyakiScores.size, 1);
  assert.equal(JSON.parse((await post(data)).body).highlight, 0);
  assert.equal(JSON.parse((await post(run())).body).highlight, 1);
  tables.TaiyakiScores.get(data.runId).hidden = true;
  assert.equal((await post(data)).status, 409);
  await context.TaiyakiScores_beforeRemove(data.runId);
  tables.TaiyakiScores.delete(data.runId);
  assert.equal((await post(data)).status, 409);
  assert.equal((await read()).rows.length, 1);
});

test('simultaneous tenth place, delayed disqualification and displaced cleanup', async () => {
  const { post, read, tables } = backend();
  for (let i = 0; i < 9; i++) await post(run(10));
  const delayed = run(2);
  await Promise.all([post(run(3)), post(run(3))]);
  assert.equal((await read()).rows.length, 10);
  assert.equal((await post(run(3))).status, 409);
  assert.equal((await post(delayed)).status, 409);
  for (const item of tables.TaiyakiScores.values()) item._createdDate = new Date(0);
  await post(run(1));
  assert.equal(tables.TaiyakiScores.size, 10);
});

function client() {
  let now = 1000;
  const values = {};
  const calls = [];
  const storage = Object.create({
    getItem: k => values[k], setItem: (k, v) => (values[k] = v), removeItem: k => delete values[k],
  });
  const env = vm.createContext({
    window: { addEventListener() {} }, navigator: { onLine: true }, crypto: { randomUUID },
    localStorage: storage, Date: { now: () => now }, AbortController,
    clearTimeout() {}, setTimeout() {}, fetch: async (_, opts) => {
      if (opts.body) calls.push(JSON.parse(opts.body));
      throw Error('network down');
    },
  });
  vm.runInContext(source('src/leaderboard.js') + '\n' + source('src/wix-scores.js'), env);
  function open() {
    Object.assign(storage, values);
    const scores = vm.runInContext('new WixScores()', env);
    scores.start(() => {}, () => {});
    return scores;
  }
  return { open, calls, values, advance: ms => (now += ms) };
}

test('reload at 19:59 preserves ID and deadline, 20:00 discards without a request', async () => {
  const { open, calls, values, advance } = client();
  await open().submit('TAI', 42);
  const original = Object.values(values)[0];
  assert.equal(JSON.parse(original).expires, 1201000);
  advance(1199000);
  const reopened = open();
  assert.deepEqual(calls, [calls[0], calls[0]]);
  assert.equal(Object.values(values)[0], original);
  await new Promise(setImmediate);
  advance(1000);
  reopened.reconnect();
  open();
  assert.equal(calls.length, 2);
  assert.deepEqual(values, {});
});

test('build targets are isolated', () => {
  assert.ok(!source('dist/taiyaki.html').includes('_functions/taiyaki'));
  assert.ok(!source('dist/taiyaki-wix.html').includes('taiyaki.local.top10'));
});
