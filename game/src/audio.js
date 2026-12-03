// audio.js — WebAudio synth only (no audio files): engine hum, drift scrape,
// nitro whoosh, countdown beeps, crowd cheer. Never throws without a user
// gesture: everything is guarded and lazily created on first input.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidSrc = null;
  }

  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      return true;
    } catch {
      return false;
    }
  }

  resume() {
    if (this.ensure() && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) { this.muted = m; if (this.engineGain) this.engineGain.gain.value = m ? 0 : 0.05; }

  // Continuous engine hum whose pitch follows speed (0..1).
  engine(speed01, drifting) {
    if (this.muted || !this.ensure()) return;
    try {
      if (!this.engineOsc) {
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc.type = 'sawtooth';
        this.engineGain = this.ctx.createGain();
        this.engineGain.gain.value = 0.04;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 900;
        this.engineOsc.connect(filter); filter.connect(this.engineGain); this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      }
      this.engineOsc.frequency.value = 70 + speed01 * 160 + (drifting ? 30 : 0);
      this.engineGain.gain.value = this.muted ? 0 : 0.03 + speed01 * 0.04;
    } catch { /* audio is decoration, never fatal */ }
  }

  beep(freq = 440, dur = 0.12, vol = 0.15) {
    if (this.muted || !this.ensure()) return;
    try {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'square'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(); o.stop(this.ctx.currentTime + dur);
    } catch { /* ignore */ }
  }

  countdownBeep(final) { this.beep(final ? 880 : 440, final ? 0.4 : 0.15, 0.18); }

  // Noise burst: nitro whoosh / drift scrape.
  noise(dur = 0.3, vol = 0.12, freq = 1200) {
    if (this.muted || !this.ensure()) return;
    try {
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = freq;
      const g = this.ctx.createGain(); g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(this.ctx.destination);
      src.start();
    } catch { /* ignore */ }
  }

  nitro() { this.noise(0.5, 0.2, 2400); }
  skid() { this.noise(0.25, 0.08, 900); }
  cheer() { this.noise(1.2, 0.15, 700); }
}
