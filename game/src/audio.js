// audio.js — WebAudio synth for Sunbreak Coast GP. No audio files:
// the engine is a detuned sawtooth pair, skids are filtered noise,
// nitro is a rising sweep, the countdown is plain beeps.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidSrc = null;
    this.skidGain = null;
  }

  // Must be called from a user gesture at least once.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;
      const osc2 = this.ctx.createOscillator();
      osc2.type = 'square';
      osc2.frequency.value = 30;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.4;
      osc2.connect(g2);
      g2.connect(this.engineGain);
      this.engineOsc.connect(this.engineGain);
      this.engineOsc.start();
      osc2.start();
      // Skid noise: looped white-noise buffer through a bandpass.
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.skidSrc = this.ctx.createBufferSource();
      this.skidSrc.buffer = buf;
      this.skidSrc.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 900;
      bp.Q.value = 1.2;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      this.skidSrc.connect(bp);
      bp.connect(this.skidGain);
      this.skidGain.connect(this.ctx.destination);
      this.skidSrc.start();
    } catch (e) {
      this.ctx = null;
    }
  }

  setEngine(speed01, drifting, running) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const target = running ? 0.05 + speed01 * 0.10 : 0;
    this.engineGain.gain.setTargetAtTime(target, t, 0.08);
    this.engineOsc.frequency.setTargetAtTime(55 + speed01 * 165, t, 0.06);
    if (this.skidGain) {
      this.skidGain.gain.setTargetAtTime(drifting && speed01 > 0.2 ? 0.06 : 0, t, 0.05);
    }
  }

  beep(freq, dur, type) {
    if (!this.ctx || this.muted) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.18, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + dur);
    } catch (e) { /* audio is best-effort */ }
  }

  countdownBeep(n) {
    this.beep(n === 0 ? 880 : 440, n === 0 ? 0.5 : 0.18, 'square');
  }

  nitroWhoosh() {
    if (!this.ctx || this.muted) return;
    try {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(180, this.ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(900, this.ctx.currentTime + 0.5);
      g.gain.setValueAtTime(0.12, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.55);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start();
      o.stop(this.ctx.currentTime + 0.6);
    } catch (e) { /* best-effort */ }
  }

  fanfare() {
    if (!this.ctx || this.muted) return;
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.beep(f, 0.35, 'triangle'), i * 130);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}
