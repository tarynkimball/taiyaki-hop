// Optional integration check. Run against the local dist server using Playwright.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const screenshots = mkdtempSync(join(tmpdir(), 'taiyaki-hop-'));
console.log('Screenshots', screenshots);

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    const base = 'http://127.0.0.1:5173/';
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith(base)) return route.continue();
      errors.push(url.slice(0, 55));
      return route.abort();
    });
    page.setDefaultTimeout(3500);
    await page.goto(base + 'demo.html');
    const frame = page.frameLocator('iframe');
    await frame.locator('#mode').tap();
    await page.waitForURL('**/taiyaki.html?demo');
    const musicPaused = () => page.evaluate(() => music.paused);
    assert.equal(await musicPaused(), true);
    await page.tap('#start');
    await page.waitForFunction(() => music.currentTime > 0 && music.loop && !music.paused);
    const state = () => page.evaluate(() => round.state);
    assert.equal(await state(), 'play');
    await page.touchscreen.tap(212, 455);
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForSelector('.paused');
    assert.equal(await musicPaused(), true);
    const paused = await page.evaluate(() => [round.y, round.score, round.distance]);
    await page.screenshot({ path: join(screenshots, 'paused.png') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    assert.deepEqual(await page.evaluate(() => [round.y, round.score, round.distance]), paused);
    await page.touchscreen.tap(140, 260);
    assert.equal(await state(), 'play');
    assert.equal(await musicPaused(), false);
    await page.waitForSelector('.over');
    assert.equal(await musicPaused(), true);
    await page.screenshot({ path: join(screenshots, 'over.png') });
    await page.tap('#start');
    assert.equal(await state(), 'play');
    assert.equal(await page.evaluate(() => round.score), 0);
    await page.waitForSelector('.over');
    await page.tap('#mode');
    await page.waitForURL('**/demo.html');
    await page.goto(base + 'taiyaki.html');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForSelector('#start:enabled');
    await page.screenshot({ path: join(screenshots, 'landscape.png') });
    await page.focus('#start');
    await page.keyboard.down('Space');
    assert.equal(await state(), 'play');
    await page.waitForTimeout(220);
    await page.keyboard.down('Space');
    assert.ok(await page.evaluate(() => round.v > -200));
    await page.keyboard.up('Space');
    await page.mouse.click(290, 160, { button: 'right' });
    assert.ok(await page.evaluate(() => round.v > -200));
    await page.mouse.click(290, 160);
    assert.ok(await page.evaluate(() => round.v < -200));
    await page.waitForSelector('.over');
    await page.click('#mode');
    await page.waitForFunction(() => !!document.fullscreenElement);
    await page.click('#mode');
    await page.waitForFunction(() => !document.fullscreenElement);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      window.toneCount = 0;
      const create = AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator = function () {
        window.toneCount++;
        return create.call(this);
      };
    });
    await page.tap('#sound');
    await page.tap('#start');
    assert.equal(await page.evaluate(() => window.toneCount), 0);
    await page.tap('#sound');
    await page.touchscreen.tap(180, 400);
    assert.equal(await page.evaluate(() => window.toneCount), 2);
    await page.waitForFunction(() => audioContext.state === 'running');
    await page.evaluate(() => {
      window.splats = 0;
      window.chimes = 0;
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer === cueBuffers.get('landing')) window.splats++;
        if (this.buffer === cueBuffers.get('point')) window.chimes++;
        return play.apply(this, args);
      };
    });
    for (const enabled of [true, false]) {
      if (!enabled) await page.tap('#sound');
      await page.evaluate(() => {
        round.reset();
        round.spawn(1);
        round.y = round.last.mid;
        updateUI();
      });
      await page.waitForFunction(() => round.score === 1);
      await page.waitForTimeout(90);
      assert.equal(await page.evaluate(() => window.chimes), 1);
    }
    await page.tap('#sound');
    await page.evaluate(() => {
      round.reset();
      round.spawn(5);
      round.y = round.last.mid - 115;
      updateUI();
    });
    await page.waitForSelector('.fall');
    assert.equal(await page.evaluate(() => window.splats), 1);
    await page.waitForSelector('.over');
    assert.equal(await page.evaluate(() => window.splats), 1);
    for (let index = 0; index < 5; index++) {
      if (index === 1) await page.tap('#sound');
      await page.evaluate((i) => {
        round.reset();
        round.random = () => (i + 0.5) / 5;
        round.y = 655;
        round.v = 20;
        updateUI();
      }, index);
      await page.waitForSelector('.over');
      assert.equal(await page.evaluate(() => round.flavor), index);
      assert.equal(await page.evaluate(() => window.splats), 2); // Direct hit then muted hits
      await page.screenshot({
        path: join(screenshots, `flavor${index}.png`),
        clip: { x: 0, y: 670, width: 230, height: 174 },
      });
    }
    assert.equal(await page.evaluate(() => window.chimes), 1);
    assert.equal(await musicPaused(), true);
    await page.tap('#sound');
    await page.tap('#music');
    await page.reload();
    await page.waitForSelector('#start:enabled');
    assert.equal(await page.getAttribute('#music', 'aria-label'), 'Unmute music');
    await page.tap('#start');
    assert.equal(await musicPaused(), true);
    assert.equal(await page.evaluate(() => effectsGain.gain.value), 1);
    await page.tap('#music');
    await page.waitForFunction(() => music.currentTime > 0 && !music.paused);
    await page.tap('#sound');
    assert.equal(await musicPaused(), true);
    assert.equal(await page.evaluate(() => effectsGain.gain.value), 0);
    await page.tap('#sound');
    assert.equal(await musicPaused(), false);
    assert.deepEqual(errors, []);
    console.log(
      'PASS: local-only loads, embed and return, touch, pause, resume, restart, keyboard, mouse, fullscreen, mute, sound and flavors',
    );
  } finally {
    await browser.close();
  }
})();
