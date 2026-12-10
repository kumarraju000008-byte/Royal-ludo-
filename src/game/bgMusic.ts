// Procedural Web Audio background music engine for Royal Ludo
// Plays a gentle Indian pentatonic (Raag Bhupali) santoor & tabla-inspired loop offline

const STEP_MS = 270;

// Raag Bhupali in D major pentatonic: D4=293.66, E4=329.63, F#4=369.99, A4=440, B4=493.88, D5=587.33, E5=659.25, F#5=739.99
const MELODY_PATTERN: (number | null)[] = [
  587.33, null, 493.88, 440.0,
  369.99, null, 440.0, null,
  493.88, 587.33, 659.25, null,
  587.33, null, 440.0, null,
  369.99, null, 440.0, 493.88,
  587.33, null, 493.88, 440.0,
  329.63, null, 369.99, 440.0,
  293.66, null, null, null,
];

const BASS_PATTERN: (number | null)[] = [
  146.83, null, null, null,
  null, null, 220.0, null,
  146.83, null, null, null,
  196.0, null, 220.0, null,
  146.83, null, null, null,
  null, null, 220.0, null,
  164.81, null, 220.0, null,
  146.83, null, null, null,
];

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
    const target = !this.enabled ? 0.0001 : this.ducked ? 0.08 : 0.75;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(target, now, 0.12);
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
    if (!this.enabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') {
      return;
    }

    const now = this.ctx.currentTime;
    const idx = this.step % MELODY_PATTERN.length;
    this.step += 1;

    const melodyFreq = MELODY_PATTERN[idx];
    if (melodyFreq) {
      this.triggerSantoorPluck(melodyFreq, now);
    }

    const bassFreq = BASS_PATTERN[idx];
    if (bassFreq) {
      this.triggerWarmDrone(bassFreq, now);
    }

    // Soft rhythmic tabla-style pulse on steady beats
    if (idx % 4 === 0) {
      this.triggerTablaLow(now);
    } else if (idx % 4 === 2) {
      this.triggerWoodTap(now);
    }
  }

  private triggerSantoorPluck(freq: number, now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2100, now);
    filter.frequency.exponentialRampToValueAtTime(700, now + 0.42);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.22, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.5);
    osc2.stop(now + 0.5);
  }

  private triggerWarmDrone(freq: number, now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 1.0);
  }

  private triggerTablaLow(now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.11);

    gain.gain.setValueAtTime(0.048, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.15);
  }

  private triggerWoodTap(now: number): void {
    if (!this.ctx || !this.masterGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);

    gain.gain.setValueAtTime(0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.055);
  }
}

export const bgMusic = new LudoMusicEngine();
