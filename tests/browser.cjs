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
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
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
    async function setVolume(channel, level) {
      await page.tap('#sound');
      await page.fill('#' + channel + 'Volume', String(level));
      await page.tap('#sound');
    }
    assert.equal(await page.evaluate(() => music.volume), 0.07);
    await page.tap('#sound');
    await page.tap('#effectsVolume');
    assert.equal(await page.inputValue('#effectsVolume'), '50');
    await page.tap('#sound');
    assert.equal(await page.isVisible('#start'), true);
    await setVolume('effects', 0);
    await page.tap('#start');
    assert.equal(await page.evaluate(() => window.toneCount), 0);
    await setVolume('effects', 100);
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
      if (!enabled) await setVolume('effects', 0);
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
    await setVolume('effects', 100);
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
      if (index === 1) await setVolume('effects', 0);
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
    await setVolume('effects', 100);
    await setVolume('music', 0);
    await page.reload();
    await page.waitForSelector('#start:enabled');
    assert.equal(await page.inputValue('#musicVolume'), '0');
    await page.tap('#start');
    assert.equal(await musicPaused(), true);
    assert.equal(await page.evaluate(() => effectsGain.gain.value), 1);
    await setVolume('music', 10);
    await page.waitForFunction(() => music.currentTime > 0 && !music.paused);
    await setVolume('effects', 0);
    assert.equal(await musicPaused(), false);
    assert.equal(await page.evaluate(() => effectsGain.gain.value), 0);
    await setVolume('effects', 50);
    assert.equal(await page.evaluate(() => effectsGain.gain.value), 0.5);
    await checkArcade(page, base, screenshots);
    assert.deepEqual(errors, []);
    console.log(
      'PASS: local-only loads, embed and return, touch, pause, resume, restart, keyboard, mouse, fullscreen, mute, sound and flavors',
    );
  } finally {
    await browser.close();
  }
})();

// Use the real landing transition without requiring a long skill run.
async function land(view, score) {
  await view.locator('#game').evaluate((_, score) => {
    round.reset();
    round.score = score;
    round.y = 660;
    updateUI();
  }, score);
  await view.locator('.over').waitFor();
}

async function checkPanel(view) {
  const visible = await view.locator('#arcade section').evaluate((panel) => {
    const rect = panel.getBoundingClientRect();
    return rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight;
  });
  assert.ok(visible, 'entire panel fits');
}

async function checkArcade(page, base, screenshots) {
  await page.goto(base + 'demo.html');
  await page.locator('iframe').evaluate((element) => {
    element.style.cssText = 'width:344px;height:172px';
    element.scrollIntoView({ block: 'center' });
  });
  const frame = page.frameLocator('iframe');
  await frame.locator('#trophy').tap();
  await checkPanel(frame);
  await frame.locator('#closeBoard').tap();
  await frame.locator('#start').tap();
  assert.ok(await frame.locator('#trophy').isHidden());
  await land(frame, 42);
  const first = '#letters div:first-child button:nth-child(2)';
  await frame.locator(first).waitFor();
  await checkPanel(frame);
  const rect = await frame.locator(first).boundingBox();
  const client = await page.context().newCDPSession(page);
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  async function swipe(distance, expected) {
    for (const [type, touchPoints] of [
      ['touchStart', [{ x, y }]],
      ['touchMove', [{ x, y: y + distance }]],
      ['touchEnd', []],
    ]) await client.send('Input.dispatchTouchEvent', { type, touchPoints });
    assert.equal(await frame.locator(first).textContent(), expected);
  }
  await swipe(-23, 'Z');
  await swipe(23, 'A');
  await swipe(23, 'B');
  await client.detach();
  await frame.locator('#letters div:first-child button:first-child').tap();
  await frame.locator(first).filter({ hasText: 'A' }).waitFor();
  assert.equal(await frame.locator(first).textContent(), 'A');
  await frame.locator('#letters div:first-child button:first-child').tap();
  assert.equal(await frame.locator(first).textContent(), 'Z');
  assert.match(await frame.locator('#boardTitle').textContent(), /42/);
  await checkPanel(frame);
  await page.keyboard.type('tai');
  await frame.locator('#saveScore').tap();
  await frame.locator('[aria-current]').waitFor();
  await checkPanel(frame);
  await frame.locator('#arcade').screenshot({ path: join(screenshots, 'small-board.png') });
  await frame.locator('#closeBoard').tap();
  await frame.locator('#start:focus').waitFor();
  await frame.locator('#mode').tap();
  await page.waitForURL('**/taiyaki.html?demo');
  await page.tap('#trophy');
  assert.equal(await page.textContent('#standings li'), '1TAI42');
  await page.tap('#replay');
  assert.equal(await page.evaluate(() => round.state), 'play');
  await land(page, 42);
  await page.waitForSelector(first);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.textContent(first), 'Z');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.textContent('#letters'), 'ZBA');
  await page.keyboard.type('tai');
  await checkPanel(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await checkPanel(page);
  assert.equal(await page.textContent('#letters'), 'TAI');
  await page.keyboard.press('Enter');
  await page.waitForSelector('li[aria-current]');
  assert.deepEqual(await page.locator('li[aria-current]').allTextContents(), ['2TAI42']);
  await checkPanel(page);
  await page.keyboard.press('Escape');
  await page.waitForSelector('#start:focus');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.tap('#rotate');
  await page.tap('#trophy');
  await checkPanel(page);
  await page.tap('#closeBoard');
  await page.tap('#rotate');
  await page.goto(base + 'taiyaki.html');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.click('#mode');
  await page.waitForFunction(() => !!document.fullscreenElement);
  await land(page, 1);
  await page.click('#letters div:first-child button:last-child');
  await page.evaluate(() => document.exitFullscreen());
  assert.equal(await page.textContent(first), 'B');
  await page.click('#saveScore');
  await page.waitForSelector('li[aria-current]');
  await checkPanel(page);
  await page.click('#closeBoard');
  await page.click('#mode');
  await page.waitForFunction(() => !!document.fullscreenElement);
  assert.ok(await page.isHidden('#arcade'));
  await page.click('#mode');
  await page.reload();
  await page.click('#trophy');
  assert.equal(await page.textContent('li:nth-child(3)'), '3BAA1');
  await page.click('#closeBoard');
  await land(page, 0);
  assert.ok(await page.isHidden('#arcade'));

  const other = await page.context().newPage();
  try {
    await other.goto(base + 'taiyaki.html');
    await other.waitForSelector('#start:enabled');
    await Promise.all([page, other].map(async (tab) => {
      await land(tab, 5);
      await tab.waitForSelector('#entry');
      await tab.evaluate(() => {
        document.querySelector('#saveScore').click();
        document.querySelector('#saveScore').click();
      });
      await tab.waitForSelector('li[aria-current]');
    }));
    assert.deepEqual(await page.evaluate(() => new LocalLeaderboard().read().map((r) => r.score)),
      [42, 42, 5, 5, 1]);
  } finally {
    await other.close();
  }
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw Error('blocked'); } });
  });
  await page.reload();
  await page.waitForSelector('#start:enabled');
  await page.setViewportSize({ width: 344, height: 172 });
  await page.context().setOffline(true);
  await land(page, 1);
  await page.click('#saveScore');
  await page.waitForSelector('li[aria-current]');
  assert.match(await page.textContent('#boardMessage'), /reload/);
  await checkPanel(page);
  await page.click('#replay');
  assert.equal(await page.evaluate(() => round.state), 'play');
  await page.context().setOffline(false);
  console.log('PASS: arcade controls, compact embed, rotation, fullscreen, reload, concurrent tabs and session fallback');
}
