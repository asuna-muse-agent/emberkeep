// audio.js — all of EMBERKEEP's sound is synthesized with WebAudio.
//
// No audio files, no network: every effect is an oscillator (or a short
// noise burst) shaped by a gain envelope. The context is created lazily on
// the first user gesture, and every call is guarded so a browser without
// audio (or a headless screenshot run) never breaks the game.
let ctx = null;
let master = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

// Call from the first click / keypress so the browser allows sound.
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.32;
}
export function isMuted() {
  return muted;
}

// One shaped tone: type + start/end frequency + duration + volume.
function tone(type, fromHz, toHz, dur, vol, delay = 0) {
  if (muted) return;
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, fromHz), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Sound is garnish; a failure never stops the game.
  }
}

// A short burst of filtered noise for explosions and impacts.
function noise(dur, vol, cutoff = 1200, delay = 0) {
  if (muted) return;
  const c = ensureContext();
  if (!c || !master) return;
  try {
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  } catch {
    // Sound is garnish; a failure never stops the game.
  }
}

export const sfx = {
  shoot() { tone('square', 880, 420, 0.07, 0.10); },
  hit() { tone('triangle', 320, 180, 0.06, 0.12); },
  kill() { tone('sawtooth', 520, 90, 0.16, 0.14); noise(0.10, 0.10, 1800); },
  graze() { tone('sine', 1320, 1980, 0.09, 0.12); },
  pickup() { tone('sine', 660, 990, 0.08, 0.12); tone('sine', 990, 1320, 0.08, 0.10, 0.06); },
  dash() { noise(0.14, 0.12, 2600); },
  hurt() { tone('sawtooth', 220, 70, 0.28, 0.20); noise(0.18, 0.14, 900); },
  explode() { noise(0.35, 0.22, 700); tone('sine', 160, 40, 0.3, 0.18); },
  boss() { tone('sawtooth', 110, 55, 0.7, 0.20); tone('sawtooth', 165, 82, 0.7, 0.14, 0.1); },
  wailer() { tone('sawtooth', 700, 1400, 0.35, 0.10); tone('sawtooth', 900, 1600, 0.3, 0.08, 0.08); },
  wave() { tone('sine', 523, 523, 0.12, 0.14); tone('sine', 659, 659, 0.12, 0.14, 0.11); tone('sine', 784, 784, 0.18, 0.14, 0.22); },
  shop() { tone('triangle', 440, 660, 0.12, 0.12); tone('triangle', 660, 880, 0.14, 0.12, 0.1); },
  buy() { tone('sine', 880, 1174, 0.1, 0.14); tone('sine', 1174, 1568, 0.12, 0.12, 0.08); },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone('triangle', f, f, 0.22, 0.16, i * 0.13));
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone('sawtooth', f, f * 0.94, 0.3, 0.14, i * 0.18));
  },
};
