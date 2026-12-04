class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted = false;
  private voiceEnabled = true;
  private ttsBlobUrlCache = new Map<string, string>();
  private ttsFetchInFlight = new Map<string, Promise<string | null>>();
  private ttsBackoffUntil = 0;
  private currentVoiceAudio: HTMLAudioElement | null = null;
  private announceTimer: number | null = null;
  private announceSeq = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem('bingo_muted') === '1';
      this.voiceEnabled = localStorage.getItem('bingo_voice_enabled') !== '0';
    } catch {
      this.muted = false;
      this.voiceEnabled = true;
    }

    if (typeof window !== 'undefined') {
      const unlock = () => {
        if (!this.muted) {
          this.getContext();
        }
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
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
    if (value) {
      this.stopVoice();
    }
    try {
      localStorage.setItem('bingo_muted', value ? '1' : '0');
    } catch {
      // ignore storage failure
    }
  }

  isVoiceEnabled(): boolean {
    return this.voiceEnabled;
  }

  setVoiceEnabled(value: boolean): void {
    this.voiceEnabled = value;
    if (!value) {
      this.stopVoice();
    }
    try {
      localStorage.setItem('bingo_voice_enabled', value ? '1' : '0');
    } catch {
      // ignore storage failure
    }
  }

  stopVoice(): void {
    this.announceSeq += 1;
    if (this.announceTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.announceTimer);
      this.announceTimer = null;
    }
    if (this.currentVoiceAudio) {
      try {
        this.currentVoiceAudio.pause();
        this.currentVoiceAudio.currentTime = 0;
      } catch {
        // ignore audio reset error
      }
      this.currentVoiceAudio = null;
    }
  }

  private async fetchVoiceUrl(
    cacheKey: string,
    endpoint: string
  ): Promise<string | null> {
    const cached = this.ttsBlobUrlCache.get(cacheKey);
    if (cached) return cached;

    const existing = this.ttsFetchInFlight.get(cacheKey);
    if (existing) return existing;

    if (Date.now() < this.ttsBackoffUntil) {
      return null;
    }

    const task = (async (): Promise<string | null> => {
      try {
        const res = await fetch(endpoint, { method: 'GET' });
        if (res.status === 503) {
          this.ttsBackoffUntil = Date.now() + 60_000;
          return null;
        }
        if (!res.ok) {
          return null;
        }
        const blob = await res.blob();
        if (!blob || blob.size <= 44) {
          return null;
        }
        const url = URL.createObjectURL(blob);
        this.ttsBlobUrlCache.set(cacheKey, url);
        return url;
      } catch {
        return null;
      }
    })();

    this.ttsFetchInFlight.set(cacheKey, task);
    try {
      return await task;
    } finally {
      this.ttsFetchInFlight.delete(cacheKey);
    }
  }

  private playVoice(cacheKey: string, endpoint: string, delayMs = 180): void {
    if (this.muted || !this.voiceEnabled || typeof window === 'undefined') {
      return;
    }

    this.stopVoice();
    const seq = this.announceSeq;
    const urlPromise = this.fetchVoiceUrl(cacheKey, endpoint);

    this.announceTimer = window.setTimeout(() => {
      this.announceTimer = null;
      void urlPromise.then((url) => {
        if (
          !url ||
          seq !== this.announceSeq ||
          this.muted ||
          !this.voiceEnabled
        ) {
          return;
        }
        const audio = new Audio(url);
        audio.volume = 0.95;
        this.currentVoiceAudio = audio;
        audio.onended = () => {
          if (this.currentVoiceAudio === audio) {
            this.currentVoiceAudio = null;
          }
        };
        audio.onerror = () => {
          if (this.currentVoiceAudio === audio) {
            this.currentVoiceAudio = null;
          }
        };
        audio.play().catch(() => {
          if (this.currentVoiceAudio === audio) {
            this.currentVoiceAudio = null;
          }
        });
      });
    }, delayMs);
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

  playBallAnnouncement(num: number): void {
    this.playBallCalled();
    if (!Number.isInteger(num) || num < 1 || num > 75) {
      return;
    }
    this.playVoice(`ball-num-${num}`, `/api/tts/ball/${num}`, 180);
  }

  preloadBingoAnnouncement(): void {
    if (this.muted || !this.voiceEnabled || typeof window === 'undefined') {
      return;
    }
    void this.fetchVoiceUrl('bingo-word', '/api/tts/bingo');
  }

  playBingoWin(): void {
    this.playWin();
    this.playVoice('bingo-word', '/api/tts/bingo', 180);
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
