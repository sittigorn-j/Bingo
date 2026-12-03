class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('bingo_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(value: boolean): void {
    this.muted = value;
    try {
      localStorage.setItem('bingo_muted', value ? '1' : '0');
    } catch {
      // ignore storage failure
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playBallCalled(): void {
    this.playTone(587.33, 0.11, 'triangle', 0.09, 0);
    this.playTone(880, 0.16, 'triangle', 0.08, 0.08);
  }

  playDaub(): void {
    this.playTone(440, 0.07, 'sine', 0.08, 0);
  }

  playError(): void {
    this.playTone(190, 0.12, 'sawtooth', 0.05, 0);
  }

  playChat(): void {
    this.playTone(740, 0.05, 'sine', 0.03, 0);
  }

  playCountdownTick(count: number): void {
    const freq = count === 1 ? 783.99 : count === 2 ? 659.25 : 523.25;
    this.playTone(freq, 0.12, 'triangle', 0.11, 0);
    this.playTone(freq * 1.5, 0.08, 'sine', 0.05, 0.02);
  }

  playCountdownStart(): void {
    this.playTone(523.25, 0.14, 'triangle', 0.12, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.12, 0.07);
    this.playTone(783.99, 0.18, 'triangle', 0.14, 0.14);
    this.playTone(1046.5, 0.42, 'triangle', 0.15, 0.22);
  }

  playWin(): void {
    const sequence = [
      { freq: 523.25, dur: 0.18, vol: 0.1, delay: 0 },
      { freq: 659.25, dur: 0.18, vol: 0.1, delay: 0.08 },
      { freq: 783.99, dur: 0.18, vol: 0.11, delay: 0.16 },
      { freq: 1046.5, dur: 0.36, vol: 0.12, delay: 0.25 },
      { freq: 783.99, dur: 0.16, vol: 0.09, delay: 0.38 },
      { freq: 1046.5, dur: 0.55, vol: 0.13, delay: 0.48 },
      { freq: 1318.51, dur: 0.55, vol: 0.09, delay: 0.5 },
    ];
    sequence.forEach((n) => {
      this.playTone(n.freq, n.dur, 'triangle', n.vol, n.delay);
    });
  }
}

export const soundFx = new SoundEffects();
