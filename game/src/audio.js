// Sound, all generated in code with WebAudio: an engine hum that follows the
// player's speed, a countdown beep, a skid hiss and a finish fanfare. No
// audio files, no network. The context is created on the first user gesture.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let skidSrc = null;
let skidGain = null;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 60;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  engineOsc.connect(filter);
  filter.connect(engineGain);
  engineGain.connect(ctx.destination);
  engineOsc.start();

  const noiseLen = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < noiseLen; i += 1) data[i] = Math.random() * 2 - 1;
  skidSrc = ctx.createBufferSource();
  skidSrc.buffer = buffer;
  skidSrc.loop = true;
  const skidFilter = ctx.createBiquadFilter();
  skidFilter.type = 'bandpass';
  skidFilter.frequency.value = 1400;
  skidGain = ctx.createGain();
  skidGain.gain.value = 0;
  skidSrc.connect(skidFilter);
  skidFilter.connect(skidGain);
  skidGain.connect(ctx.destination);
  skidSrc.start();
  return ctx;
}

/** Call from a click or keydown: unlocks audio for the session. */
export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') void c.resume();
}

/** Engine hum follows speed; skid hiss follows drifting. Call every frame. */
export function updateEngine(speedRatio, drifting) {
  if (!ctx || !engineOsc || !engineGain) return;
  const now = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, now, 0.08);
  engineGain.gain.setTargetAtTime(0.028 + speedRatio * 0.05, now, 0.1);
  if (skidGain) skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, now, 0.05);
}

/** Silence the engine (menu, results). */
export function muteEngine() {
  if (!ctx || !engineGain) return;
  engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
  if (skidGain) skidGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
}

function beep(freq, duration, when = 0) {
  const c = ensureContext();
  if (!c) return;
  const osc = c.createOscillator();
  osc.type = 'square';
  osc.frequency.value = freq;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.12, c.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + when + duration);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(c.currentTime + when);
  osc.stop(c.currentTime + when + duration + 0.02);
}

export function beepCountdown(final) {
  beep(final ? 880 : 440, final ? 0.5 : 0.18);
}

/** Three rising notes for the finish. */
export function playFanfare() {
  beep(523, 0.22, 0);
  beep(659, 0.22, 0.22);
  beep(784, 0.5, 0.44);
}

/** Short scrape noise when a car kisses the wall. */
export function playScrape() {
  const c = ensureContext();
  if (!c) return;
  const dur = 0.12;
  const buffer = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 2500;
  const gain = c.createGain();
  gain.gain.value = 0.12;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start();
}
