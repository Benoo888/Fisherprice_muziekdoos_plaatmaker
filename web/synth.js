// Music-box style playback of the pins of one side, using the Web Audio API.
const PARTIALS = [
  { ratio: 1, gain: 0.8, decay: 1.6 },
  { ratio: 2.01, gain: 0.14, decay: 0.7 },
  { ratio: 5.4, gain: 0.07, decay: 0.25 },
];

export class Player {
  constructor() {
    this.ctx = null;
    this.startedAt = 0;
    this.duration = 0;
  }

  get playing() {
    return this.ctx !== null;
  }

  // events: [{ time (s), midi }]; duration: length of the revolution part to play.
  play(events, duration) {
    this.stop();
    this.ctx = new AudioContext();
    const ctx = this.ctx;
    const master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    const base = ctx.currentTime + 0.1;
    for (const e of events) this.#tone(ctx, master, base + e.time, 440 * 2 ** ((e.midi - 69) / 12));
    this.startedAt = base;
    this.duration = duration;
  }

  // Seconds since the start of playback, or null when stopped / finished.
  position() {
    if (!this.ctx) return null;
    const pos = this.ctx.currentTime - this.startedAt;
    if (pos > this.duration + 1.5) {
      this.stop();
      return null;
    }
    return Math.max(0, pos);
  }

  stop() {
    if (this.ctx) this.ctx.close();
    this.ctx = null;
  }

  #tone(ctx, out, when, freq) {
    for (const p of PARTIALS) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq * p.ratio;
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(p.gain, when + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0005, when + p.decay);
      osc.connect(gain).connect(out);
      osc.start(when);
      osc.stop(when + p.decay + 0.05);
    }
  }
}
