// audio.js — WebAudio synth sound for Tidebreak Night GP.
// No audio assets: engine hum, beeps, skid hiss, boost whoosh and a
// finish fanfare are all synthesised. Safe when AudioContext is missing.

export function createAudio() {
  const audio = {
    muted: false,
    _ctx: null,
    _engineOsc: null,
    _engineGain: null,
    _skidSrc: null,
    _skidGain: null,
    _started: false,

    _ensure() {
      if (this._ctx) return this._ctx;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this._ctx = new AC();
      } catch (e) {
        this._ctx = null;
      }
      return this._ctx;
    },

    _resume() {
      const ctx = this._ensure();
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    },

    start() {
      const ctx = this._ensure();
      if (!ctx || this._started) return;
      this._resume();
      try {
        // Engine: two detuned sawtooth oscillators through a low-pass filter.
        this._engineOsc = ctx.createOscillator();
        this._engineOsc.type = "sawtooth";
        this._engineOsc.frequency.value = 55;
        const osc2 = ctx.createOscillator();
        osc2.type = "square";
        osc2.frequency.value = 28;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 420;
        this._engineGain = ctx.createGain();
        this._engineGain.gain.value = 0.0;
        this._engineOsc.connect(filter);
        osc2.connect(filter);
        filter.connect(this._engineGain);
        this._engineGain.connect(ctx.destination);
        this._engineOsc.start();
        osc2.start();
        this._engineOsc2 = osc2;
        this._engineFilter = filter;

        // Skid hiss: looped white-noise buffer, gated by a gain node.
        const len = ctx.sampleRate * 1;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this._skidSrc = ctx.createBufferSource();
        this._skidSrc.buffer = buf;
        this._skidSrc.loop = true;
        const skidFilter = ctx.createBiquadFilter();
        skidFilter.type = "bandpass";
        skidFilter.frequency.value = 2400;
        skidFilter.Q.value = 0.8;
        this._skidGain = ctx.createGain();
        this._skidGain.gain.value = 0.0;
        this._skidSrc.connect(skidFilter);
        skidFilter.connect(this._skidGain);
        this._skidGain.connect(ctx.destination);
        this._skidSrc.start();
        this._started = true;
      } catch (e) {
        // Audio is decorative: never let it break the game.
        this._started = false;
      }
    },

    // frac 0..1 = speed fraction, drifting = skid hiss on/off.
    setSpeed(frac, drifting) {
      if (!this._ctx || !this._started || this.muted) {
        if (this._engineGain) this._engineGain.gain.value = 0;
        if (this._skidGain) this._skidGain.gain.value = 0;
        return;
      }
      this._resume();
      const f = Math.min(1, Math.max(0, frac || 0));
      const t = this._ctx.currentTime;
      if (this._engineOsc) this._engineOsc.frequency.setTargetAtTime(55 + f * 165, t, 0.08);
      if (this._engineOsc2) this._engineOsc2.frequency.setTargetAtTime(28 + f * 82, t, 0.08);
      if (this._engineFilter) this._engineFilter.frequency.setTargetAtTime(380 + f * 1400, t, 0.1);
      if (this._engineGain) this._engineGain.gain.setTargetAtTime(0.05 + f * 0.06, t, 0.1);
      if (this._skidGain) {
        this._skidGain.gain.setTargetAtTime(drifting ? 0.09 : 0.0, t, 0.05);
      }
    },

    _tone(freq, dur, type, vol, when = 0) {
      const ctx = this._ensure();
      if (!ctx || this.muted) return;
      this._resume();
      try {
        const t0 = ctx.currentTime + when;
        const osc = ctx.createOscillator();
        osc.type = type || "sine";
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(vol || 0.2, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
      } catch (e) { /* ignore */ }
    },

    // Countdown beep; final=true is the higher GO beep.
    beep(final) {
      this._tone(final ? 880 : 440, final ? 0.5 : 0.18, "square", 0.16);
    },

    // Rising filtered-noise whoosh for a boost pad / drift boost.
    boost() {
      const ctx = this._ensure();
      if (!ctx || this.muted) return;
      this._resume();
      try {
        const len = ctx.sampleRate * 0.5;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(500, ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(3200, ctx.currentTime + 0.45);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.22, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        src.start();
      } catch (e) { /* ignore */ }
    },

    // Short major-arpeggio fanfare on finishing.
    fanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      notes.forEach((n, i) => this._tone(n, 0.32, "triangle", 0.2, i * 0.13));
    },

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted) {
        if (this._engineGain) this._engineGain.gain.value = 0;
        if (this._skidGain) this._skidGain.gain.value = 0;
      }
      return this.muted;
    },
  };
  return audio;
}
