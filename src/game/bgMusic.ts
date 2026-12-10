// Procedural Web Audio upbeat arcade groove for Royal Ludo
// Cheerful marimba/pluck melody over a warm I-V-vi-IV pop-arcade bass & light percussion

const STEP_MS = 165;

// Bright, upbeat C-major / A-minor / F-major / G-major arcade melody (64 steps = 4 bars)
const MELODY_PATTERN: (number | null)[] = [
  // Bar 1 (C major)
  523.25, null, 659.25, null,
  783.99, null, 659.25, 587.33,
  523.25, null, 587.33, 659.25,
  783.99, null, 1046.5, null,
  // Bar 2 (G major)
  783.99, null, 587.33, null,
  659.25, null, 587.33, 493.88,
  587.33, null, 659.25, 783.99,
  587.33, null, null, null,
  // Bar 3 (A minor -> F major)
  523.25, null, 659.25, null,
  880.0, null, 783.99, 659.25,
  698.46, null, 880.0, null,
  783.99, null, 698.46, null,
  // Bar 4 (G7 -> C resolve)
  659.25, null, 587.33, 523.25,
  587.33, null, 783.99, null,
  659.25, null, 523.25, null,
  null, null, null, null,
];

const BASS_PATTERN: (number | null)[] = [
  // Bar 1 (C3 bounce)
  130.81, null, null, 130.81,
  null, null, 196.0, null,
  130.81, null, null, 130.81,
  null, null, 196.0, null,
  // Bar 2 (G2 bounce)
  98.0, null, null, 98.0,
  null, null, 146.83, null,
  98.0, null, null, 123.47,
  146.83, null, 196.0, null,
  // Bar 3 (A2 -> F2 bounce)
  110.0, null, null, 110.0,
  null, null, 164.81, null,
  87.31, null, null, 87.31,
  null, null, 130.81, null,
  // Bar 4 (G2 -> C3)
  98.0, null, null, 98.0,
  146.83, null, 196.0, null,
  130.81, null, 196.0, null,
  130.81, null, null, null,
];

const PAD_CHORDS: Record<number, number[]> = {
  0: [261.63, 329.63, 392.0], // C
  16: [246.94, 293.66, 392.0], // G/B
  32: [220.0, 261.63, 329.63], // Am
  40: [174.61, 220.0, 261.63], // F
  48: [196.0, 246.94, 293.66], // G
};

class LudoMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private ducked = false;
  private unlocked = false;
  private timerId: number | null = null;
  private step = 0;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopLoop();
        } else {
          this.syncPlayback();
        }
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.unlocked = true;
    this.ensureContext();
    this.syncPlayback();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.syncPlayback();
  }

  public setDucked(ducked: boolean): void {
    this.ducked = ducked;
    this.updateVolume();
  }

  private updateVolume(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = !this.enabled ? 0.0001 : this.ducked ? 0.07 : 0.7;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.1);
  }

  private syncPlayback(): void {
    if (!this.enabled || !this.unlocked || (typeof document !== 'undefined' && document.hidden)) {
      this.updateVolume();
      this.stopLoop();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.updateVolume();
    if (this.timerId === null) {
      this.playStep();
      this.timerId = window.setInterval(() => {
        this.playStep();
      }, STEP_MS);
    }
  }

  private stopLoop(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private playStep(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
      return;
    }
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const idx = this.step % MELODY_PATTERN.length;
    this.step += 1;

    const padNotes = PAD_CHORDS[idx];
    if (padNotes) {
      padNotes.forEach((f) => this.triggerSoftPad(f, now));
    }

    const melodyFreq = MELODY_PATTERN[idx];
    if (melodyFreq) {
      this.triggerMarimbaPluck(melodyFreq, now);
    }

    const bassFreq = BASS_PATTERN[idx];
    if (bassFreq) {
      this.triggerBounceBass(bassFreq, now);
    }

    // Crisp 4-on-the-floor light groove
    if (idx % 4 === 0) {
      this.triggerSoftKick(now);
    } else if (idx % 4 === 2) {
      this.triggerSnapTick(now);
    } else if (idx % 2 === 1) {
      this.triggerHiHat(now);
    }
  }

  private triggerMarimbaPluck(freq: number, now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    const harmGain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    harm.type = 'sine';
    harm.frequency.setValueAtTime(freq * 2, now);
    harmGain.gain.setValueAtTime(0.18, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(950, now + 0.24);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);

    osc.connect(filter);
    harm.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    harm.start(now);
    osc.stop(now + 0.3);
    harm.stop(now + 0.3);
  }

  private triggerSoftPad(freq: number, now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(0.018, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 1.25);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 1.3);
  }

  private triggerBounceBass(freq: number, now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.24);
  }

  private triggerSoftKick(now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);

    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.12);
  }

  private triggerSnapTick(now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);

    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.055);
  }

  private triggerHiHat(now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(1850, now);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, now);

    gain.gain.setValueAtTime(0.012, now);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.025);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.03);
  }
}

export const bgMusic = new LudoMusicEngine();
