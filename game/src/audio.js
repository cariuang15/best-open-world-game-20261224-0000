// Synthesised sound: gulls, waves, pickups and the beacon chord.
// No audio files — every note is made here with WebAudio.

let ctx = null;
let muted = false;
let waveGain = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  // Looping filtered noise: the sea breathing under everything.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 480;
  waveGain = ctx.createGain();
  waveGain.gain.value = 0.05;
  src.connect(filter).connect(waveGain).connect(ctx.destination);
  src.start();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.09;
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(waveGain.gain);
  lfo.start();
}

export function setMuted(value) {
  muted = value;
  if (waveGain) waveGain.gain.value = muted ? 0 : 0.05;
}

export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slide = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export const sfx = {
  pickup() { tone(880, 0.12, 'sine', 0.1); tone(1318, 0.18, 'sine', 0.09, 0.07); },
  coin() { tone(1568, 0.09, 'square', 0.05); tone(2093, 0.16, 'square', 0.045, 0.06); },
  talk() { tone(520, 0.08, 'triangle', 0.08); tone(660, 0.1, 'triangle', 0.07, 0.08); },
  board() { tone(300, 0.2, 'triangle', 0.1, 0, -120); tone(740, 0.14, 'sine', 0.07, 0.12); },
  splash() { tone(220, 0.25, 'sine', 0.08, 0, -140); },
  pinch() { tone(180, 0.16, 'sawtooth', 0.09, 0, -80); },
  gull() { tone(1400, 0.22, 'sine', 0.035, 0, -500); tone(1250, 0.18, 'sine', 0.03, 0.28, -420); },
  beacon() {
    [392, 494, 587, 784].forEach((f, i) => tone(f, 1.1, 'triangle', 0.1, i * 0.16));
    tone(1175, 1.4, 'sine', 0.07, 0.7);
  },
  festival() {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.5, 'triangle', 0.1, i * 0.22));
  },
  quest() { tone(659, 0.14, 'triangle', 0.09); tone(988, 0.24, 'triangle', 0.09, 0.12); },
};
