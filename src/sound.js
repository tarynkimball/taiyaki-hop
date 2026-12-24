const soundButton = document.querySelector('#sound');
const volumes = document.querySelector('#volumes');
const musicLevel = document.querySelector('#musicVolume');
const effectsLevel = document.querySelector('#effectsVolume');
const music = document.querySelector('#bgm');
let audioContext, effectsGain;
let active = false;
for (const slider of [musicLevel, effectsLevel]) {
  const key = 'taiyaki-' + slider.id;
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) slider.value = saved;
    else if (localStorage.getItem('taiyaki-muted') === 'yes' ||
      (slider === musicLevel && localStorage.getItem('taiyaki-music-muted') === 'yes')) {
      slider.value = 0;
    }
  } catch {}
  slider.oninput = () => {
    updateAudioControls();
    if (active) prepareAudio();
    try { localStorage.setItem(key, slider.value); } catch {}
  };
}

// Keep the playhead between short rounds so players hear the whole track.
function syncMusic(playing) {
  active = playing;
  if (!active || !musicLevel.valueAsNumber) {
    music.pause();
  } else if (music.paused) {
    music.play().catch(() => {
      /* Playback may require another gesture. */
    });
  }
}

function updateAudioControls() {
  music.volume = musicLevel.valueAsNumber / 100;
  if (effectsGain) effectsGain.gain.value = effectsLevel.valueAsNumber / 100;
  soundButton.classList.toggle('muted', !musicLevel.valueAsNumber && !effectsLevel.valueAsNumber);
  syncMusic(active);
}
updateAudioControls();

function showVolumes(open) {
  volumes.hidden = !open;
  soundButton.setAttribute('aria-expanded', String(open));
}
soundButton.onclick = () => showVolumes(volumes.hidden);
document.addEventListener('pointerdown', (event) => {
  if (!volumes.hidden && !event.target.closest('#volumes,#sound')) showVolumes(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !volumes.hidden) {
    showVolumes(false);
    soundButton.focus();
  }
});

function prepareAudio() {
  if (!effectsLevel.valueAsNumber) return;
  const Context = window.AudioContext || window.webkitAudioContext;
  if (!Context) return;
  try {
    if (!audioContext) {
      audioContext = new Context({ latencyHint: 'interactive' });
      effectsGain = audioContext.createGain();
      effectsGain.gain.value = effectsLevel.valueAsNumber / 100;
      effectsGain.connect(audioContext.destination);
      // Prepare cues between frames, well before the first scoring pass.
      setTimeout(() => {
        for (const name of Object.keys(cues)) {
          getCue(name);
        }
      }, 0);
    }
    const ac = audioContext;
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return ac;
  } catch {
    return null;
  }
}

function hopSound() {
  const ac = prepareAudio();
  if (!ac) return;
  try {
    const pitch = 1 + Math.random() * 0.075;
    function bubble(delay, hz, level, duration) {
      const at = ac.currentTime + delay;
      const tone = ac.createOscillator(),
        gain = ac.createGain();
      tone.type = 'sine';
      tone.frequency.setValueAtTime(hz * pitch, at);
      tone.frequency.exponentialRampToValueAtTime(hz * pitch * 2.25, at + duration * 0.46);
      tone.frequency.exponentialRampToValueAtTime(hz * pitch * 2.05, at + duration);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      tone.connect(gain).connect(effectsGain);
      tone.start(at);
      tone.stop(at + duration + 0.005);
    }
    bubble(0, 370, 0.075, 0.16);
    bubble(0.045, 740, 0.023, 0.105);
  } catch {
    /* Gameplay remains available if the browser blocks audio. */
  }
}

// Build each cue once. A short attack and a tapered release keep it soft.
const cues = {
  // Two round descending bubbles, with a tiny upward bounce at the end.
  landing: [
    [0, 784, 523, 0.105, 0.077],
    [0.098, 523, 330, 0.165, 0.086],
    [0.214, 392, 440, 0.098, 0.033],
  ],
  // C6 to E6 with a quiet, quickly fading bell overtone.
  point: [
    [0, 1046.5, 1046.5, 0.21, 0.049],
    [0, 2093, 2093, 0.075, 0.009],
    [0.037, 1318.5, 1318.5, 0.27, 0.042],
  ],
};
const cueBuffers = new Map();
function makeCue(ac, notes) {
  const rate = ac.sampleRate;
  const length = Math.max(...notes.map(([delay, , , duration]) => delay + duration));
  const buffer = ac.createBuffer(1, Math.ceil(length * rate), rate);
  const samples = buffer.getChannelData(0);
  for (const [delay, from, to, duration, volume] of notes) {
    const start = Math.round(delay * rate);
    let phase = 0;
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate,
        progress = t / duration;
      const hz = to + (from - to) * (1 - progress) ** 3;
      phase += (2 * Math.PI * hz) / rate;
      const envelope = Math.min(1, t / 0.006) * (1 - progress) ** 2.5;
      samples[start + i] += Math.sin(phase) * volume * envelope;
    }
  }
  return buffer;
}

function getCue(name) {
  if (!cueBuffers.has(name)) cueBuffers.set(name, makeCue(audioContext, cues[name]));
  return cueBuffers.get(name);
}

function playCue(name) {
  if (!effectsLevel.valueAsNumber || !audioContext) return;
  try {
    const source = audioContext.createBufferSource();
    source.buffer = getCue(name);
    source.connect(effectsGain);
    source.start();
  } catch {
    /* Audio is optional. */
  }
}
