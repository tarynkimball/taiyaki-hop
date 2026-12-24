const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Round, rules, odds } = require('../src/engine.js');
const dt = 1 / 120;
function run(r, ticks) {
  for (let i = 0; i < ticks; i++) r.step(dt);
}
test('initial jump, safe ceiling, freeze, resume, ground and restart', () => {
  const r = new Round();
  r.reset();
  assert.equal(r.v, -rules.impulse);
  r.y = 39;
  run(r, 1);
  assert.equal(r.y, 38);
  assert.equal(r.v, 0);
  r.pause();
  const frozen = JSON.stringify(r);
  run(r, 300);
  assert.equal(JSON.stringify(r), frozen);
  r.jump();
  assert.equal(r.v, -rules.impulse);
  run(r, 200);
  assert.equal(r.state, 'over');
  r.score = 9;
  r.reset();
  assert.equal(r.score, 0);
  assert.equal(r.pairs.length, 0);
});
test('both paws stop scoring and jumping until landing', () => {
  for (const side of [-1, 1]) {
    const r = new Round();
    r.reset();
    r.spawn(5);
    r.y = r.last.mid + side * 113;
    run(r, 1);
    assert.equal(r.state, 'fall');
    r.jump();
    assert.ok(r.v > 0);
    run(r, 200);
    assert.equal(r.state, 'over');
    assert.equal(r.score, 0);
  }
});
test('exactly one point per clear', () => {
  const r = new Round();
  r.reset();
  r.spawn(3);
  r.y = r.last.mid;
  run(r, 1);
  assert.equal(r.score, 0);
  run(r, 1);
  assert.equal(r.score, 1);
  run(r, 5);
  assert.equal(r.score, 1);
  run(r, 25);
  assert.equal(r.score, 1);
});
test('difficulty thresholds, forced recovery, proportions and coats', () => {
  assert.deepEqual([0, 4, 5, 9, 10, 19, 20, 600].map(odds), [0, 0, 0.1, 0.1, 0.2, 0.2, 0.3, 0.3]);
  let seed = 3;
  for (const score of [0, 5, 10, 20]) {
    const r = new Round(() => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    r.score = score;
    const coats = new Set();
    let eligible = 0,
      narrow = 0;
    for (let i = 0; i < 10000; i++) {
      const last = r.last;
      r.spawn(400);
      const p = r.last;
      coats.add(p.coat);
      assert.ok(p.mid >= rules.top && p.mid <= rules.bottom);
      if (last) {
        const change = Math.abs(last.mid - p.mid);
        assert.ok(change >= 39.99);
        if (last.narrow || p.narrow || last.steep) assert.ok(change <= rules.narrowShift + 0.01);
      }
      if (last?.narrow) assert.equal(p.narrow, false);
      else eligible++;
      if (p.narrow) {
        narrow++;
        assert.equal(p.height, rules.gap * 0.85);
      }
    }
    assert.equal(coats.size, 4);
    assert.ok(Math.abs(narrow / eligible - odds(score)) < 0.02);
  }
});
test('early climbs and drops are varied and playable at four taps per second', () => {
  let climbs = 0,
    drops = 0;
  for (let seed = 0; seed < 200; seed++) {
    let n = seed;
    const r = new Round(() => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 2 ** 32);
    r.reset();
    let lastTap = 0,
      previous = null;
    for (let i = 0; i < 12000 && r.state === 'play'; i++) {
      const p = r.pairs.find((p) => p.x > -98);
      if (p) {
        if (previous && p !== previous && r.score < 5) {
          if (p.mid - previous.mid > 265) drops++;
          if (previous.mid - p.mid > 265) climbs++;
        }
        previous = p;
        if (i - lastTap >= 30 && r.y >= p.mid + 25 && (r.v > 0 || r.y > p.mid + 50)) {
          r.jump();
          lastTap = i;
        }
      }
      r.step(dt);
    }
    assert.ok(r.score >= 47 && r.state === 'play', 'seed ' + seed + ' cleared ' + r.score);
  }
  assert.ok(climbs > 0 && drops > 0);
});
test('all five fillings have equal ranges and only change on landing', () => {
  for (let i = 0; i < 100; i++) {
    const r = new Round(() => i / 100);
    r.reset();
    assert.equal(r.flavor, null);
    r.y = 655;
    r.v = 10;
    run(r, 1);
    assert.equal(r.flavor, Math.floor(i / 20));
    r.random = () => 0;
    run(r, 100);
    assert.equal(r.flavor, Math.floor(i / 20));
    r.reset();
    assert.equal(r.flavor, null);
  }
});
