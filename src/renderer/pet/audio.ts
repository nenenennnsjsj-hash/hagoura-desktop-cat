/**
 * Synthesized cat sounds via the Web Audio API — no audio files, no external
 * services. Meows are formant sweeps; purrs are amplitude-modulated noise;
 * chirps and crunches are short percussive blips.
 */
export class CatAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private volume = 0.5;
  private muted = false;

  ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : this.volume;
  }

  private out(): AudioNode {
    const ctx = this.ensure();
    return this.master ?? ctx.destination;
  }

  /** Classic "mrrrow": pitch sweep + formant filter. */
  meow(pitch = 1): void {
    const ctx = this.ensure();
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(340 * pitch, t0);
    osc.frequency.exponentialRampToValueAtTime(560 * pitch, t0 + 0.12);
    osc.frequency.exponentialRampToValueAtTime(300 * pitch, t0 + 0.42);
    filter.type = 'bandpass';
    filter.Q.value = 4.5;
    filter.frequency.setValueAtTime(900 * pitch, t0);
    filter.frequency.exponentialRampToValueAtTime(1500 * pitch, t0 + 0.18);
    filter.frequency.exponentialRampToValueAtTime(800 * pitch, t0 + 0.45);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.55, t0 + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.25, t0 + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
    osc.connect(filter).connect(gain).connect(this.out());
    osc.start(t0);
    osc.stop(t0 + 0.55);
  }

  /** Soft throat purr: filtered noise with slow amplitude modulation. */
  purr(durationMs = 1200): void {
    const ctx = this.ensure();
    const t0 = ctx.currentTime;
    const dur = durationMs / 1000;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    const gain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 26;
    lfoGain.gain.value = 0.16;
    gain.gain.value = 0.22;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.out());
    src.start(t0);
    lfo.start(t0);
    lfo.stop(t0 + dur);
    src.stop(t0 + dur);
  }

  /** Tiny excited chirp. */
  chirp(): void {
    const ctx = this.ensure();
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(900, t0);
    osc.frequency.exponentialRampToValueAtTime(1650, t0 + 0.07);
    osc.frequency.exponentialRampToValueAtTime(1100, t0 + 0.16);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
    osc.connect(gain).connect(this.out());
    osc.start(t0);
    osc.stop(t0 + 0.2);
  }

  /** Eating crunches. */
  crunch(times = 3): void {
    const ctx = this.ensure();
    for (let n = 0; n < times; n++) {
      const t0 = ctx.currentTime + n * 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = 'square';
      osc.frequency.setValueAtTime(220 + Math.random() * 120, t0);
      filter.type = 'highpass';
      filter.frequency.value = 300;
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
      osc.connect(filter).connect(gain).connect(this.out());
      osc.start(t0);
      osc.stop(t0 + 0.14);
    }
  }
}
