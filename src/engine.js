const rules = {
  height: 720,
  floor: 688,
  fishWidth: 108,
  gravity: 1420,
  impulse: 385,
  speed: 181,
  spacing: 320,
  gap: 194,
  narrowFactor: 0.85,
  top: 174,
  bottom: 514,
  narrowShift: 140,
  coats: ['calico', 'black', 'white', 'orange'],
};
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const odds = (score) => (score < 5 ? 0 : score < 10 ? 0.1 : score < 20 ? 0.2 : 0.3);

// Approximate the pastry with a round body, a nose and a smaller tail.
// Ignore transparent corners and use the same rotation as the drawing.
const fishAngle = (v) => clamp(v * 0.0009, -0.16, 0.61);
const fishParts = [
  [10, -2, 30],
  [33, -5, 15],
  [-15, 2, 22],
  [-36, 9, 12],
];
function touchesPair(pair, y, v) {
  if (Math.abs(pair.x) > 100) return false;
  const angle = fishAngle(v),
    cos = Math.cos(angle),
    sin = Math.sin(angle);
  for (const [x0, y0, r] of fishParts) {
    const x = Math.abs(pair.x - (x0 * cos - y0 * sin));
    const inset = pair.height / 2 - Math.abs(y + x0 * sin + y0 * cos - pair.mid);
    if (x < 30 + r && inset < -36) return true; // foreleg
    // Distance to the rounded end of a paw, including its wider toes.
    const dx = Math.max(0, x - 9),
      dy = Math.max(0, inset + 36);
    if (dx * dx + dy * dy < (34 + r) ** 2) return true;
  }
  return false;
}

// Draw from bands instead of taking a small random walk around the last gap.
// First aim near the center, then mix in climbs, drops and short corrections.
function nextHeight(last, narrow, random) {
  if (!last) return 284 + random() * 120;
  const { top, bottom, narrowShift } = rules;
  const edge = last.mid < 230 || last.mid > 458;
  const gentle = narrow || last.narrow || last.steep;
  const roll = random();

  if (!gentle && ((edge && roll < 0.28) || (last.first && roll < 0.65))) {
    const inset = random() * 42;
    return last.mid < 344 ? bottom - inset : top + inset;
  }
  const limit = gentle ? narrowShift : 220;
  const min = last.first ? 88 : 40;
  const up = Math.min(limit, last.mid - top);
  const down = Math.min(limit, bottom - last.mid);
  const sign = up < min ? 1 : down < min ? -1 : random() < 0.5 ? -1 : 1;
  return last.mid + sign * (min + random() * ((sign === 1 ? down : up) - min));
}

class Round {
  constructor(random = Math.random) {
    this.random = random;
    this.reset();
    this.state = 'idle';
  }
  reset() {
    this.state = 'play';
    this.score = 0;
    this.flavor = null;
    this.distance = 0;
    this.y = 349;
    this.pairs = [];

    this.v = -rules.impulse;
  }
  get last() {
    return this.pairs[this.pairs.length - 1];
  }
  jump() {
    if (this.state === 'paused') this.state = 'play';
    if (this.state === 'play') this.v = -rules.impulse;
  }
  pause() {
    if (this.state === 'play') this.state = 'paused';
  }
  spawn(x) {
    const last = this.last;
    const narrow = !last?.narrow && this.random() < odds(this.score);
    const height = rules.gap * (narrow ? rules.narrowFactor : 1);
    const mid = nextHeight(last, narrow, this.random);
    const shift = last ? mid - last.mid : 0;
    // A long climb takes multiple taps. Falling the same distance is faster.
    const extra = Math.max(0, -shift - 135) * 0.95 + Math.max(0, shift - 195) * 0.38;
    x += extra;
    const coat = rules.coats[Math.floor(this.random() * rules.coats.length)];
    this.pairs.push({
      x,
      mid,
      height,
      narrow,
      coat,
      first: !last,
      steep: Math.abs(shift) > 220,
      passed: false,
    });
  }
  step(dt) {
    if (this.state !== 'play' && this.state !== 'fall') return;
    this.moveFish(dt);
    if (this.state === 'play') this.movePaws(dt);
  }
  moveFish(dt) {
    this.v = Math.min(605, this.v + rules.gravity * dt);
    this.y += this.v * dt;
    if (this.y < 38) {
      this.y = 38;
      this.v = Math.max(0, this.v);
    }
    if (this.y >= rules.floor - 33) {
      this.y = rules.floor - 33;
      this.flavor = Math.floor(this.random() * 5);
      this.state = 'over';
      return;
    }
  }
  movePaws(dt) {
    const dx = dt * rules.speed;
    this.distance += dx;
    if (!this.last) this.spawn(386);
    for (const p of this.pairs) p.x -= dx;
    if (this.last.x <= 605) this.spawn(this.last.x + rules.spacing);
    if (this.pairs[0].x < -1750) this.pairs.shift();
    for (const p of this.pairs) {
      if (touchesPair(p, this.y, this.v)) {
        this.state = 'fall';
        this.v = Math.max(this.v, 40);
        return;
      }
      if (!p.passed && p.x <= 0) {
        p.passed = true;
        this.score++;
      }
    }
  }
}
if (typeof module !== 'undefined') module.exports = { Round, rules, odds };
