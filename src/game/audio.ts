class SoundFXEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + delay);
    filter.Q.setValueAtTime(1.6, ctx.currentTime + delay);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start(ctx.currentTime + delay);
  }

  public playJump(): void {
    this.playTone(210, 460, 0.11, 'sine', 0.09);
    this.playNoiseBurst(0.08, 1200, 0.05);
  }

  public playSlash(crit = false): void {
    this.playNoiseBurst(0.11, crit ? 2800 : 2100, crit ? 0.14 : 0.09);
    this.playTone(crit ? 680 : 480, crit ? 190 : 140, 0.09, 'triangle', crit ? 0.11 : 0.07);
  }

  public playHit(heavy = false): void {
    this.playTone(heavy ? 180 : 240, 55, heavy ? 0.14 : 0.08, 'sawtooth', heavy ? 0.14 : 0.08);
  }

  public playTornado(): void {
    this.playNoiseBurst(0.35, 950, 0.14);
    this.playTone(310, 620, 0.28, 'sine', 0.09);
  }

  public playWindWall(): void {
    this.playNoiseBurst(0.24, 1500, 0.11);
    this.playTone(390, 580, 0.22, 'sine', 0.08);
    this.playTone(585, 780, 0.22, 'triangle', 0.06, 0.05);
  }

  public playBlockProjectile(): void {
    this.playTone(880, 1320, 0.09, 'sine', 0.09);
  }

  public playDash(): void {
    this.playNoiseBurst(0.12, 2400, 0.11);
    this.playTone(520, 260, 0.1, 'sine', 0.08);
  }

  public playLastBreath(): void {
    this.playNoiseBurst(0.45, 1800, 0.16);
    this.playTone(220, 880, 0.12, 'sawtooth', 0.12, 0.0);
    this.playTone(620, 280, 0.11, 'triangle', 0.11, 0.12);
    this.playTone(760, 320, 0.11, 'triangle', 0.11, 0.24);
    this.playTone(240, 60, 0.28, 'sawtooth', 0.16, 0.36);
  }

  public playCoin(): void {
    this.playTone(987, 1318, 0.09, 'sine', 0.07);
  }

  public playPotion(): void {
    this.playTone(440, 740, 0.18, 'sine', 0.09);
    this.playTone(660, 990, 0.16, 'triangle', 0.07, 0.06);
  }

  public playLevelUp(): void {
    this.playTone(523, 523, 0.14, 'triangle', 0.11, 0);
    this.playTone(659, 659, 0.14, 'triangle', 0.11, 0.1);
    this.playTone(784, 784, 0.16, 'triangle', 0.12, 0.2);
    this.playTone(1046, 1046, 0.32, 'sine', 0.14, 0.3);
  }

  public playPortal(): void {
    this.playTone(320, 760, 0.28, 'sine', 0.1);
    this.playNoiseBurst(0.22, 1400, 0.07);
  }

  public playHurt(): void {
    this.playTone(170, 75, 0.14, 'sawtooth', 0.11);
  }

  public playUiClick(): void {
    this.playTone(620, 780, 0.05, 'sine', 0.05);
  }
}

export const soundFX = new SoundFXEngine();
