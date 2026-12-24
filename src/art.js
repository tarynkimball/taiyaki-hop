// Paint in a fixed-height world so a resize never changes jump physics.
const ctx = document.querySelector('canvas').getContext('2d', { alpha: false });
const flavors = document.querySelector('#flavors');
const fish = document.querySelector('#fish'),
  shops = document.querySelector('#shops');

const ink = '#512416';
function oval(x, y, w, h, color, angle = 0, brush = ctx) {
  brush.beginPath();
  brush.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
  brush.fillStyle = color;
  brush.fill();
}
const outline = new Path2D(
  'M-31 920 L-31 71 C-43 61 -49 44 -42 33 Q-39 25 -33 23 Q-32 10 -18 10 Q-10 -1 0 5 Q11 -1 20 10 Q34 10 34 24 C53 35 43 60 31 71 L31 920 Z',
);
const pad = new Path2D(
  'M-17 58 C-26 48 -15 43 -10 39 Q0 29 10 39 C15 43 26 48 17 58 C12 64 6 58 0 59 C-6 58 -12 64 -17 58',
);
function paintPaw(ctx, dir, coat) {
  ctx.save();
  ctx.translate(50, 0);
  ctx.fillStyle = { calico: '#fff9e9', white: '#fffdfa', orange: '#f6a44c', black: '#48404a' }[
    coat
  ];
  ctx.fill(outline);
  ctx.save();
  ctx.clip(outline);
  for (let i = 0; i < 9; i++) {
    const sign = (i % 2 === 0 ? 1 : -1) * dir;
    if (coat === 'calico')
      oval(34 * sign, 105 + 78 * i, 34, 34, i % 2 ? '#56372e' : '#ffac45', 0, ctx);
    if (coat === 'orange') oval(32 * sign, 89 + i * 44, 30, 8, '#d67530', -0.18 * sign, ctx);
  }
  ctx.fillStyle = '#642f2312';
  ctx.fillRect(20, 67, 13, 750);
  ctx.restore();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5.5;
  ctx.stroke(outline);
  ctx.fillStyle = '#ff9187';
  ctx.fill(pad);
  for (const side of [-1, 1]) {
    oval(28 * side, 32, 7, 9, '#ff9187', 0.36 * side, ctx);
    oval(10 * side, 19, 7.7, 9, '#ff9187', 0.14 * side, ctx);
  }
  ctx.restore();
}

function pastry(x, y, width, angle, flavor = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flavor > 0) {
    const index = flavor - 1;
    const sx = 50 + 887 * (index % 2),
      sy = 75 + 444 * Math.floor(index / 2);
    ctx.drawImage(flavors, sx, sy, 762, 310, -width / 2, -width * 0.15, width, (width * 310) / 762);
  } else if (flavor === 0) {
    ctx.scale(-1, 1);
    ctx.drawImage(fish, 98, 650, 1088, 545, -width / 2, -width / 4, width, width / 2);
  } else ctx.drawImage(fish, 221, 38, 794, 546, -width / 2, -width * 0.344, width, width * 0.688);
  ctx.restore();
}
const sparklePath = new Path2D('M0 -1 Q.16 -.12 .8 0 Q.12 .18 0 1 Q-.14 .15 -.8 0 Q-.12 -.14 0 -1');
function sparkle(x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = '#ffcb4d';
  ctx.strokeStyle = '#fff8db';
  ctx.lineWidth = 0.24;
  ctx.stroke(sparklePath);
  ctx.fill(sparklePath);
  ctx.restore();
}

function makeGrain() {
  const grain = document.createElement('canvas');
  grain.width = grain.height = 200;
  const g = grain.getContext('2d'),
    pixels = g.createImageData(200, 200);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = Math.random() * 255;
    pixels.data[i + 3] = 13;
  }
  g.putImageData(pixels, 0, 0);
  return grain;
}

function cloud(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const tint = ctx.createLinearGradient(0, -60, 0, 19);
  tint.addColorStop(0, '#fffdf1');
  tint.addColorStop(1, '#ffdfbf');
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = tint;
  ctx.fill(
    new Path2D(
      'M-114 7 Q-110 -5 -86 -7 Q-80 -28 -56 -24 Q-39 -54 -9 -41 C5 -80 65 -55 59 -26 Q81 -29 87 -7 Q112 -9 118 6 Q4 24 -114 7',
    ),
  );
  oval(37, 5, 56, 5, '#fff6da', 0, ctx);
  oval(-79, 19, 39, 2, '#fff8e0', 0, ctx);
  ctx.restore();
}
// Paint paths, texture and gradients once. Keep tile sizes independent of
// the screen so rotating the phone never rebuilds the artwork.
function tile(w, h, scale, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const brush = canvas.getContext('2d');
  brush.scale(scale, scale);
  paint(brush);
  return canvas;
}
const skyTile = tile(880, 720, 1, (brush) => {
  const sky = brush.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, '#88dce7');
  sky.addColorStop(0.56, '#c3f2eb');
  sky.addColorStop(1, '#ffebbe');
  brush.fillStyle = sky;
  brush.fillRect(0, 0, 880, 720);
  for (const x of [0, 880]) {
    cloud(brush, x + 44, 130, 1.06);
    cloud(brush, x - 65, 112, 0.53);
  }
  cloud(brush, 366, 80, 0.64);
  cloud(brush, 568, 246, 1.12);
  cloud(brush, 180, 492, 0.49);
  cloud(brush, 750, 434, 0.7);
  brush.fillStyle = brush.createPattern(makeGrain(), 'repeat');
  brush.fillRect(0, 0, 880, 720);
});
const roofs = tile(200, 164, 1, (brush) => {
  for (const x of [0, 200]) {
    oval(x, 132, 141, 97, '#84bd95', 0, brush);
    brush.fillStyle = '#f4d7ac';
    brush.fillRect(x, 41, 121, 123);
    brush.fillStyle = '#7096ac';
    brush.beginPath();
    brush.moveTo(x - 13, 45);
    brush.lineTo(x + 58, 0);
    brush.lineTo(x + 135, 45);
    brush.fill();
  }
});
const pavement = tile(111, 32, 1, (brush) => {
  brush.fillStyle = '#ffdc95';
  brush.fillRect(0, 0, 111, 32);
  brush.fillStyle = '#fff1bd';
  brush.fillRect(0, 0, 111, 6);
  for (const x of [0, 111]) oval(x, 13, 13, 2, '#eeb26e', 0, brush);
  oval(35, 23, 6, 2, '#efbb77', 0, brush);
  oval(68, 10, 7, 2, '#fff1bd', 0, brush);
});
const paws = {};
for (const coat of rules.coats) {
  paws[coat] = [1, -1].map((dir) => tile(100, 640, 1.5, (brush) => paintPaw(brush, dir, coat)));
}

function paw(x, y, dir, coat, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, dir * scale);
  ctx.drawImage(paws[coat][dir === 1 ? 0 : 1], -50, 0, 100, 640);
  ctx.restore();
}

function scrollTile(image, w, y, offset) {
  // Round both shared edges to the same backing pixel to prevent seams.
  const ratio = ctx.canvas.width / w;
  for (let x = -(offset % image.width); x < w; x += image.width) {
    const left = Math.round(x * ratio) / ratio;
    const right = Math.round((x + image.width) * ratio) / ratio;
    ctx.drawImage(image, left, y, right - left, image.height);
  }
}

function scenery(w, d) {
  scrollTile(skyTile, w, 0, d * 0.05);
  ctx.globalAlpha = 0.49;
  scrollTile(roofs, w, 524, d * 0.15);
  ctx.globalAlpha = 0.94;
  for (let x = -((d * 0.3) % 852) - 12; x < w; x += 852)
    ctx.drawImage(shops, 0, 96, 2172, 505, x, 488, 872, 203);
  ctx.globalAlpha = 1;
  scrollTile(pavement, w, 688, d);
}

function drawTitle(w, t) {
  const bob = Math.sin(t * 2.9) * 8;
  const wide = w > 770;
  const left = wide ? w * 0.15 : Math.min(52, w * 0.12);
  const right = w - left;
  paw(left, wide ? 343 : 100, -1, 'calico', wide ? 1.45 : 0.79);
  paw(right, wide ? 366 : 524, 1, 'orange', wide ? 1.45 : 0.79);
  const size = Math.min(206, w * 0.42);
  pastry(w / 2, 300 + bob, size, 0.08 + 0.04 * Math.sin(t * 2.9));
  for (const [x, y, r] of [
    [-0.61, -0.09, 12],
    [-0.51, -0.24, 7],
    [0.59, 0.09, 11],
    [0.52, 0.23, 6],
  ])
    sparkle(w / 2 + x * size, 300 + y * size, r + Math.sin(t * 4 + x) * 2);
}

function drawGapMarker(next, px, w) {
  // Preview the next opening while its paws are still offscreen.
  if (next && px + next.x > w + 12) {
    ctx.save();
    ctx.globalAlpha = clamp((px + next.x - w - 12) / 32, 0, 1);
    ctx.translate(w - 16, next.mid);
    ctx.beginPath();
    ctx.moveTo(5, -9);
    ctx.lineTo(-5, 0);
    ctx.lineTo(5, 9);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = '#ffcd69';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawRound(round, w) {
  const px = Math.max(w * 0.28, w - 868, 85);
  for (const p of round.pairs) {
    const x = px + p.x;
    if (x < -50 || x > w + 50) continue;
    paw(x, p.mid - p.height / 2, -1, p.coat);
    paw(x, p.mid + p.height / 2, 1, p.coat);
  }
  if (round.state === 'play')
    drawGapMarker(
      round.pairs.find((p) => !p.passed),
      px,
      w,
    );
  if (round.state === 'over') {
    oval(px, 688, 79, 6, '#7333194f');
    pastry(px, 654, 157, 0, round.flavor);
  } else pastry(px, round.y, rules.fishWidth, fishAngle(round.v));
  if (['paused', 'over'].includes(round.state)) {
    const haze = ctx.createRadialGradient(w / 2, 355, 42, w / 2, 355, 300);
    haze.addColorStop(0, '#fff3dcd9');
    haze.addColorStop(1, '#fff3dc00');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, w, 720);
  }
}

function draw(round, w, h, t) {
  ctx.save();
  const zoom = ctx.canvas.height / h;
  ctx.setTransform(ctx.canvas.width / w, 0, 0, zoom, 0, ((h - 720) * zoom) / 2);
  const offset = (h - 720) / 2;
  if (offset) {
    ctx.fillStyle = '#88dce7';
    ctx.fillRect(0, -offset, w, offset);
    ctx.fillStyle = '#ffdc95';
    ctx.fillRect(0, 720, w, offset);
  }
  scenery(w, round.distance);
  if (round.state === 'idle') drawTitle(w, t);
  else drawRound(round, w);
  ctx.restore();
}
