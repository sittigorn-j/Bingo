class SoundEffects {
  private ctx: AudioContext | null = null;
  private muted = false;
  private voiceEnabled = true;
  private ttsRawBufferCache = new Map<string, ArrayBuffer>();
  private ttsDecodedCache = new Map<string, AudioBuffer>();
  private ttsBlobUrlCache = new Map<string, string>();
  private ttsFetchInFlight = new Map<string, Promise<ArrayBuffer | null>>();
  private ttsMissingKeyUntil = 0;
  private currentSource: AudioBufferSourceNode | null = null;
  private reusableAudio: HTMLAudioElement | null = null;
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
    if (this.currentSource) {
      try {
        this.currentSource.stop();
        this.currentSource.disconnect();
      } catch {
        // ignore stop errors on already-ended source
      }
      this.currentSource = null;
    }
    if (this.reusableAudio) {
      try {
        this.reusableAudio.pause();
        this.reusableAudio.currentTime = 0;
      } catch {
        // ignore audio reset error
      }
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speechSynthesis cancel errors
      }
    }
  }

  private async fetchVoiceBuffer(
    cacheKey: string,
    endpoint: string,
    timeoutMs = 3500
  ): Promise<ArrayBuffer | null> {
    const cached = this.ttsRawBufferCache.get(cacheKey);
    if (cached) return cached;

    const existing = this.ttsFetchInFlight.get(cacheKey);
    if (existing) return existing;

    if (Date.now() < this.ttsMissingKeyUntil) {
      return null;
    }

    const task = (async (): Promise<ArrayBuffer | null> => {
      const controller =
        typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer =
        controller && typeof window !== 'undefined'
          ? window.setTimeout(() => controller.abort(), timeoutMs)
          : null;

      try {
        const res = await fetch(endpoint, {
          method: 'GET',
          signal: controller?.signal,
        });
        if (res.status === 503) {
          this.ttsMissingKeyUntil = Date.now() + 60_000;
          return null;
        }
        if (!res.ok) {
          return null;
        }
        const buf = await res.arrayBuffer();
        if (!buf || buf.byteLength <= 44) {
          return null;
        }
        this.ttsRawBufferCache.set(cacheKey, buf);
        return buf;
      } catch {
        return null;
      } finally {
        if (timer !== null && typeof window !== 'undefined') {
          window.clearTimeout(timer);
        }
      }
    })();

    this.ttsFetchInFlight.set(cacheKey, task);
    try {
      return await task;
    } finally {
      this.ttsFetchInFlight.delete(cacheKey);
    }
  }

  private speakFallback(text: string, lang: 'th-TH' | 'en-US'): void {
    if (
      this.muted ||
      !this.voiceEnabled ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }

    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang;
      utter.pitch = 1.25;
      utter.rate = 1.05;
      utter.volume = 0.95;

      const voices = synth.getVoices();
      const langPrefix = lang.split('-')[0].toLowerCase();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix));
      if (matchedVoice) {
        utter.voice = matchedVoice;
      }

      synth.speak(utter);
    } catch {
      // ignore fallback speech failure
    }
  }

  private async playBufferViaAudioContext(
    cacheKey: string,
    rawBuf: ArrayBuffer,
    seq: number
  ): Promise<boolean> {
    const ctx = this.getContext();
    if (!ctx) return false;

    try {
      let decoded = this.ttsDecodedCache.get(cacheKey);
      if (!decoded) {
        decoded = await ctx.decodeAudioData(rawBuf.slice(0));
        this.ttsDecodedCache.set(cacheKey, decoded);
      }

      if (seq !== this.announceSeq || this.muted || !this.voiceEnabled) {
        return true;
      }

      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }

      const source = ctx.createBufferSource();
      source.buffer = decoded;
      const gain = ctx.createGain();
      gain.gain.value = 0.95;
      source.connect(gain);
      gain.connect(ctx.destination);

      this.currentSource = source;
      source.onended = () => {
        if (this.currentSource === source) {
          this.currentSource = null;
        }
      };
      source.start(0);
      return true;
    } catch {
      return false;
    }
  }

  private async playBufferViaElement(
    cacheKey: string,
    rawBuf: ArrayBuffer,
    seq: number
  ): Promise<boolean> {
    if (seq !== this.announceSeq || this.muted || !this.voiceEnabled) {
      return true;
    }

    try {
      let url = this.ttsBlobUrlCache.get(cacheKey);
      if (!url) {
        const blob = new Blob([rawBuf], { type: 'audio/wav' });
        url = URL.createObjectURL(blob);
        this.ttsBlobUrlCache.set(cacheKey, url);
      }
      if (!this.reusableAudio) {
        this.reusableAudio = new Audio();
      }
      this.reusableAudio.pause();
      this.reusableAudio.src = url;
      this.reusableAudio.currentTime = 0;
      this.reusableAudio.volume = 0.95;
      await this.reusableAudio.play();
      return true;
    } catch {
      return false;
    }
  }

  private playVoiceOrFallback(
    cacheKey: string,
    endpoint: string,
    fallbackText: string,
    fallbackLang: 'th-TH' | 'en-US',
    minDelayMs = 180
  ): void {
    if (this.muted || !this.voiceEnabled || typeof window === 'undefined') {
      return;
    }

    this.stopVoice();
    const seq = this.announceSeq;
    const startedAt = Date.now();

    void this.fetchVoiceBuffer(cacheKey, endpoint).then((rawBuf) => {
      if (seq !== this.announceSeq || this.muted || !this.voiceEnabled) {
        return;
      }

      const elapsed = Date.now() - startedAt;
      const remainingDelay = Math.max(0, minDelayMs - elapsed);

      const triggerPlayback = () => {
        if (seq !== this.announceSeq || this.muted || !this.voiceEnabled) {
          return;
        }

        if (!rawBuf) {
          this.speakFallback(fallbackText, fallbackLang);
          return;
        }

        void this.playBufferViaAudioContext(cacheKey, rawBuf, seq).then(
          (played) => {
            if (played) return;
            void this.playBufferViaElement(cacheKey, rawBuf, seq).then(
              (playedEl) => {
                if (!playedEl) {
                  this.speakFallback(fallbackText, fallbackLang);
                }
              }
            );
          }
        );
      };

      if (remainingDelay > 0) {
        this.announceTimer = window.setTimeout(() => {
          this.announceTimer = null;
          triggerPlayback();
        }, remainingDelay);
      } else {
        triggerPlayback();
      }
    });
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
    this.playVoiceOrFallback(
      `ball-num-${num}`,
      `/api/tts/ball/${num}`,
      String(num),
      'th-TH',
      180
    );
  }

  preloadBingoAnnouncement(): void {
    if (this.muted || !this.voiceEnabled || typeof window === 'undefined') {
      return;
    }
    void this.fetchVoiceBuffer('bingo-word', '/api/tts/bingo', 5000);
  }

  playBingoWin(): void {
    this.playWin();
    this.playVoiceOrFallback(
      'bingo-word',
      '/api/tts/bingo',
      'Bingo!',
      'en-US',
      180
    );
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
