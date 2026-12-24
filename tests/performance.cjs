// Play a repeatable three-point sequence. Run with Node and Playwright.
const { chromium } = require('playwright');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const url = pathToFileURL(resolve(process.argv[2] || 'dist/taiyaki.html')).href;
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  try {
    for (const [width, height, deviceScaleFactor] of [
      [390, 844, 3],
      [1536, 900, 2],
    ]) {
      const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
      await page.goto(url);
      await page.click('#start');
      const results = await page.evaluate(async () => {
        round.reset();
        round.random = () => 0.05;
        const physics = round.step.bind(round);
        round.step = (dt) => {
          const next = round.pairs.find((p) => p.x > -81);
          if (next && round.y >= next.mid + 25 && (round.v > 0 || round.y > next.mid + 50))
            round.jump();
          physics(dt);
        };
        const intervals = [],
          cueSetup = [];
        const originalCue = playCue;
        playCue = (name) => {
          const t = performance.now();
          originalCue(name);
          if (name === 'point') cueSetup.push(performance.now() - t);
        };
        let last = await new Promise(requestAnimationFrame);
        const startTime = last;
        while (round.score < 3 && round.state === 'play' && last - startTime < 15000) {
          const time = await new Promise(requestAnimationFrame);
          intervals.push(time - last);
          last = time;
        }
        if (round.score !== 3 || cueSetup.length !== 3) throw Error('Incomplete three-point run');
        intervals.sort((a, b) => a - b);
        return {
          canvas: [ctx.canvas.width, ctx.canvas.height],
          frames: intervals.length,
          meanMs: ((last - startTime) / intervals.length).toFixed(2),
          p95Ms: intervals[Math.floor(0.95 * intervals.length)].toFixed(2),
          over25ms: intervals.filter((n) => n > 25).length,
          firstCueSetupMs: cueSetup[0].toFixed(2),
        };
      });
      console.log(width, height, results);
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
