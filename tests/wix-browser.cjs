// Only the local build is loaded. Every Wix request, including preflight, is intercepted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 344, height: 172 }, hasTouch: true });
    const base = 'http://127.0.0.1:5173';
    const url = base + '/taiyaki-wix.html';
    const errors = [];
    const posts = [];
    const rows = [];
    let unavailable = true;
    let loseResponse = false;
    let reject = false;
    let hold;
    page.setDefaultTimeout(4000);
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', async route => {
      const req = route.request();
      if (req.url() === url) return route.continue();
      if (!req.url().startsWith('https://localkonbini.wixsite.com/localkonbini/_functions/taiyaki')) {
        errors.push(req.url().slice(0, 60));
        return route.abort();
      }
      if (unavailable) return route.abort();
      const headers = {
        'Access-Control-Allow-Origin': base, 'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      let run = new URL(req.url()).searchParams.get('run');
      if (req.method() === 'POST') {
        const data = req.postDataJSON();
        posts.push(data);
        run = data.runId;
        if (reject) return route.fulfill({ status: 409, headers, json: { error: 'rank' } });
        if (!rows.some(r => r.runId === run)) rows.push(data);
        if (loseResponse) return route.abort();
      }
      if (hold) await hold;
      return route.fulfill({ headers, json: {
        rows: rows.map(({ initials, score }) => ({ initials, score })),
        highlight: rows.findIndex(r => r.runId === run), writable: true,
      } });
    });
    const land = async score => {
      await page.evaluate(value => {
        round.reset();
        round.score = value;
        round.y = 660;
        updateUI();
      }, score);
      await page.waitForSelector('.over');
    };
    const reconnect = () => page.evaluate(() => window.dispatchEvent(new Event('online')));
    const pending = () => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith(pendingPrefix)));
    await page.goto(url);
    await page.waitForSelector('#trophy:disabled');
    await page.tap('#start');
    await land(42);
    assert.ok(await page.isHidden('#arcade'));
    unavailable = false;
    await reconnect();
    await page.waitForSelector('#trophy:enabled');
    assert.ok(await page.isHidden('#arcade'));
    await page.tap('#start');
    await land(42);
    await page.waitForSelector('#entry');
    await page.keyboard.type('ass');
    loseResponse = true;
    await page.tap('#saveScore');
    await page.waitForSelector('#trophy:disabled');
    assert.equal((await pending()).length, 1);
    let resumePost;
    loseResponse = false;
    hold = new Promise(resolve => { resumePost = resolve; });
    const retry = page.waitForRequest(req => req.method() === 'POST');
    await page.reload();
    await retry;
    await page.waitForSelector('#start:enabled');
    assert.equal(await page.locator('#arcade input').count(), 0);
    await page.tap('#start');
    await page.evaluate(() => { round.step = () => {}; });
    resumePost();
    hold = null;
    await page.waitForFunction(() => !Object.keys(localStorage).some(k => k.startsWith(pendingPrefix)));
    assert.equal(await page.evaluate(() => round.state), 'play');
    assert.ok(await page.isHidden('#arcade'));
    assert.ok(posts.length === 2 && posts.every(p => p.runId === posts[0].runId));
    assert.equal(rows.length, 1);
    await page.evaluate(() => { delete round.step; });
    await land(0);
    await page.waitForSelector('li[aria-current]');
    assert.equal(await page.textContent('li[aria-current]'), '1ASS42');
    await page.tap('#closeBoard');
    let release;
    hold = new Promise(resolve => { release = resolve; });
    const reading = page.waitForRequest(req => req.url().includes('_functions'));
    await land(2);
    await reading;
    await page.tap('#start');
    release();
    hold = null;
    await page.waitForTimeout(150);
    assert.equal(await page.evaluate(() => round.state), 'play');
    assert.ok(await page.isHidden('#arcade'));
    await land(2);
    await page.waitForSelector('#entry');
    reject = true;
    await page.tap('#saveScore');
    await page.waitForSelector('#status:not(:empty)');
    assert.match(await page.textContent('#status'), /no longer qualifies/);
    assert.deepEqual(await pending(), []);
    assert.deepEqual(errors, []);
    console.log('PASS: outage, recovery, lost acknowledgement, reload, delayed highlight, restart and rank rejection');
  } finally {
    await browser.close();
  }
})();
