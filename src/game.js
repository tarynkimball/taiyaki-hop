const STEP_SECONDS = 1 / 120;
const MAX_FRAME_SECONDS = 0.08;
const MAX_CANVAS_PIXELS = 1440000;
const IDLE_FRAME_MS = 32;

const $ = (s) => document.querySelector(s);
const game = $('#game'),
  start = $('#start'),
  title = $('#title'),
  mode = $('#mode');
const round = new Round(),
  embedded = window.self !== window.top;
const params = new URLSearchParams(location.search);
const returnToDemo = !embedded && params.has('demo');
const inlineDemo = embedded && params.has('inlineDemo');
const rotateButton = $('#rotate');
const portraitViewport = matchMedia('(orientation: portrait)');
const statusDisplay = $('#status');
const scoreDisplay = $('#score');
const originalTitle = [...title.childNodes];
const hint = $('#hint');
const actions = $('#actions');
const startLabel = $('#start span');
const modeIcon = $('#mode path');
if (matchMedia('(pointer:coarse)').matches) hint.textContent = 'Tap to jump';

const arcade = createArcade(activate, new ScoreStore());
let width, height, portrait;
let dirty = true,
  painted = 0;
let previous = 0,
  accumulator = 0;

// Layout and view switching

function resize() {
  const { clientWidth: w, clientHeight: h } = game;
  if (!w || !h) return;
  dirty = true;
  const isPortrait = w < h;
  if (portrait !== undefined && portrait !== isPortrait) pause();
  portrait = isPortrait;
  height = Math.max(rules.height, (320 * h) / w);
  width = (w * height) / h;
  // Keep high-density displays from multiplying the full-screen fill cost.
  const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_CANVAS_PIXELS / (w * h)));
  const pixelWidth = Math.round(w * ratio);
  const pixelHeight = Math.round(h * ratio);
  if (ctx.canvas.width === pixelWidth && ctx.canvas.height === pixelHeight) return;
  ctx.canvas.width = pixelWidth;
  ctx.canvas.height = pixelHeight;
}

function setRotation(rotated) {
  document.body.classList.toggle('rotated', rotated);
  rotateButton.setAttribute('aria-pressed', String(rotated));
  rotateButton.title = rotated ? 'Restore orientation' : 'Rotate game';
  rotateButton.setAttribute('aria-label', rotateButton.title);
}

function updateModeButton() {
  const fullscreen = !!document.fullscreenElement;
  const menu = round.state === 'idle' || round.state === 'over';
  arcade.trophy.hidden = !menu;
  mode.hidden = !menu || !(embedded || returnToDemo || fullscreen || document.fullscreenEnabled);
  const back = returnToDemo || fullscreen;
  mode.title = back ? 'Return to smaller view' : 'Expand game';
  mode.setAttribute('aria-label', mode.title);
  modeIcon.setAttribute(
    'd',
    back ? 'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6' : 'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  );
  // A fixed Wix iframe has its own orientation. Only rotate a full viewport.
  const canRotate = (!embedded || fullscreen) && portraitViewport.matches;
  if (!canRotate) setRotation(false);
  rotateButton.hidden = !canRotate || !(menu || round.state === 'paused');
}

function openGamePage() {
  // Wix hosts the HTML at its own URL. Use the current URL so re-publishing
  // never leaves a stale link to an earlier version of the game.
  const tab = window.open(location.href, '_blank');
  if (tab) {
    tab.opener = null;
    return;
  }
  const link = document.createElement('a');
  link.href = location.href;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Open game in browser';
  statusDisplay.replaceChildren(link);
}

async function switchView() {
  statusDisplay.replaceChildren();
  if (inlineDemo)
    return parent.postMessage('taiyaki-expand', location.protocol === 'file:' ? '*' : location.origin);
  if (returnToDemo) return location.assign('./demo.html');
  if (document.fullscreenElement) return document.exitFullscreen();
  if (document.fullscreenEnabled) {
    try {
      await document.documentElement.requestFullscreen();
      return;
    } catch {
      // Some webviews advertise fullscreen but reject the request.
    }
  }
  if (embedded) openGamePage();
  else statusDisplay.textContent = 'Fullscreen unavailable';
}

// Only states with a visible menu need a heading and button label.
const menus = {
  idle: [originalTitle, 'Start'],
  paused: [['Paused'], 'Resume'],
  over: [['Game Over'], 'Start Over'],
};
function updateUI() {
  dirty = true;
  game.className = round.state;
  syncMusic(round.state === 'play');
  scoreDisplay.hidden = round.state === 'idle';
  scoreDisplay.textContent = round.score;
  const menu = menus[round.state];
  actions.hidden = title.hidden = !menu;
  if (menu) {
    const [heading, label] = menu;
    title.replaceChildren(...heading);
    startLabel.textContent = label;
    hint.hidden = round.state !== 'idle';
  }
  updateModeButton();
}

// Route all player inputs through the same action to avoid double jumps.
function activate() {
  if (round.state === 'play') {
    round.jump();
    return hopSound();
  }
  if (start.disabled || round.state === 'fall' || arcade.dialog.open) return;
  statusDisplay.replaceChildren();
  if (round.state === 'paused') round.jump();
  else {
    arcade.leave();
    round.reset();
  }
  hopSound();
  previous = 0;
  accumulator = 0;
  game.focus({ preventScroll: true });
  updateUI();
}

function pause() {
  if (round.state === 'play') {
    round.pause();
    updateUI();
  }
}

new ResizeObserver(resize).observe(game);
mode.onclick = switchView;
rotateButton.onclick = () => {
  setRotation(!document.body.classList.contains('rotated'));
  game.focus({ preventScroll: true });
};
portraitViewport.addEventListener('change', () => {
  pause();
  updateModeButton();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
screen.orientation?.addEventListener('change', pause);
window.addEventListener('orientationchange', pause);
document.addEventListener('fullscreenchange', updateUI);
start.onclick = activate;
game.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || (e.target !== game && e.target !== start)) return;
  e.preventDefault();
  if (e.repeat) return;
  activate();
});
game.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.isPrimary || e.target.closest('button,a,#volumes')) return;
  if (round.state !== 'play' && round.state !== 'paused') return;
  e.preventDefault();
  activate();
});

// Advance simulation at 120 Hz independently of the display refresh rate.
function advance(now) {
  accumulator += previous ? Math.min(MAX_FRAME_SECONDS, (now - previous) / 1000) : 0;
  previous = now;
  const state = round.state;
  const previousScore = round.score;
  while (accumulator >= STEP_SECONDS) {
    round.step(STEP_SECONDS);
    accumulator -= STEP_SECONDS;
  }
  if (round.score > previousScore) {
    playCue('point');
    scoreDisplay.textContent = round.score;
  }
  // Only the first impact leaves play. Falling into the ground stays silent.
  if (state === 'play' && (round.state === 'fall' || round.state === 'over')) playCue('landing');
  if (round.state !== state) {
    updateUI();
    if (round.state === 'over') {
      const score = round.score;
      setTimeout(() => {
        if (round.state === 'over') arcade.offer(score);
      }, 0);
    }
  }
}

function frame(now) {
  advance(now);
  // Save battery while waiting for input or showing a still result.
  if (
    dirty ||
    round.state === 'play' ||
    round.state === 'fall' ||
    (round.state === 'idle' && now - painted >= IDLE_FRAME_MS)
  ) {
    draw(round, width, height, now / 1000);
    painted = now;
    dirty = false;
  }
  requestAnimationFrame(frame);
}
Promise.all([fish.decode(), flavors.decode(), shops.decode(), document.fonts.ready])
  .then(() => {
    resize();
    start.disabled = false;
    updateUI();
    frame(performance.now());
  })
  .catch(() => {
    statusDisplay.textContent = 'Artwork unavailable. Reload to retry.';
  });
