import { DEFAULT_CHANNEL_VOLUME, loadChannelVolume, loadGameVolume, normalizeGameVolume, type AudioChannel } from './settings';
import { chooseYoneRVoice, YONE_R_VOICE_LINES, type YoneRVoiceLine } from './yoneRVoice';

import { chooseYoneEVoice, YONE_E_LINES, type YoneEVoiceLine, type YoneEVoicePhase } from './yoneEVoice';

import { YASUO_GAME_AUDIO, yasuoVoiceChance, type YasuoGameCue } from './yasuoGameAudio';
import { YONE_GAME_AUDIO, yoneVoiceChance, type YoneGameCue } from './yoneGameAudio';
import type { ChampionKind } from './types';

type YoneRPart = 'charge' | 'dash' | 'hit';
// Preserve relative levels within synthesized effects, using the loudest source as unity.
const SYNTH_SFX_REFERENCE = .16;
// Keep Fate Sealed at 5% when SFX is at its default.
const YONE_R_SFX_TRIM = Math.min(1, .05 / DEFAULT_CHANNEL_VOLUME.sfx);

const YONE_R_CLIP_NAMES = ['charge', 'charge-alt', 'dash', 'hit', 'gust'] as const;
type YoneRClipName = (typeof YONE_R_CLIP_NAMES)[number];

export class SoundFXEngine {
  private yoneRClips: Partial<Record<YoneRClipName, HTMLAudioElement>> = {};
  private yoneRVoices: Partial<Record<YoneRVoiceLine, HTMLAudioElement>> = {};
  private lastYoneRVoice?: YoneRVoiceLine;
  private yoneEVoices: Partial<Record<YoneEVoiceLine, HTMLAudioElement>> = {};
  private activeChampionVoice?: HTMLAudioElement;
  private championGameClips = new Map<string, { audio: HTMLAudioElement; channel: AudioChannel }>();
  private yasuoWindLoop?: HTMLAudioElement;
  private wantsYasuoWind = false;
  private windPlaybackRequested = false;
  private ctx: AudioContext | null = null;
  private muted = false;
  private gameVolume = loadGameVolume();
  private channelVolume = { sfx: loadChannelVolume('sfx'), voice: loadChannelVolume('voice') };
  private master: GainNode | null = null;
  private buses: Partial<Record<AudioChannel, GainNode>> = {};
  private routedClips = new WeakSet<HTMLAudioElement>();
  private preloadedChampions = new Set<'yone' | 'yasuo'>();

  /** Call directly from the first real user gesture so iOS Safari can start Web Audio. */
  public unlockFromUserGesture(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {});
    this.preloadYoneR();
    this.preloadChampionGameAudio('yasuo');
  }

  /** Warm the short gameplay effects before combat begins; do not wait for the first hit. */
  public preloadChampionGameAudio(champion: ChampionKind): void {
    if (champion !== 'yasuo' && champion !== 'yone') return;
    if (this.preloadedChampions.has(champion) || typeof Audio === 'undefined') return;
    this.preloadedChampions.add(champion);
    const cues = champion === 'yasuo'
      ? ['basicCast', 'basicFlesh', 'basicStone', 'basicMetal', 'critHit', 'qCast', 'qHit', 'q3Cast', 'q3Hit', 'eqCast', 'eqHit', 'wCast', 'wBlock', 'eCast', 'eHit', 'rCast', 'rHit', 'rLand', 'shieldOn', 'shieldOff', 'death', 'respawn'] as const
      : ['basicCast', 'basicSpiritCast', 'basicHit', 'basicWood', 'basicMetal', 'basicStone', 'basicFlesh', 'qCast', 'qHit', 'q3Cast', 'q3Hit', 'wCast', 'wHit', 'wShield', 'wShieldEnd', 'eCast', 'eActivate', 'eWarn', 'eSheath', 'eReturn', 'eEnd', 'eMark', 'ePop', 'death', 'respawn'] as const;
    const table = champion === 'yasuo' ? YASUO_GAME_AUDIO : YONE_GAME_AUDIO;
    for (const cue of cues) {
      const count = table[cue as keyof typeof table];
      for (let i = 0; i < count; i++) {
        const key = `${champion}:sfx:${cue}-${i}`;
        if (this.championGameClips.has(key)) continue;
        const audio = new Audio(`/assets/${champion}/game-audio/${cue}-${i}.ogg`);
        if (!audio.canPlayType('audio/ogg; codecs="vorbis"')) continue;
        audio.preload = 'auto';
        this.routeClip(audio, 'sfx');
        this.championGameClips.set(key, { audio, channel: 'sfx' });
        audio.load?.();
      }
    }
  }

  public getVolume(): number { return this.gameVolume; }

  public setVolume(value: number): void {
    this.gameVolume = normalizeGameVolume(value);
    this.syncVolume();
  }

  public getChannelVolume(channel: AudioChannel): number { return this.channelVolume[channel]; }

  public setChannelVolume(channel: AudioChannel, value: number): void {
    this.channelVolume[channel] = normalizeGameVolume(value, DEFAULT_CHANNEL_VOLUME[channel]);
    this.syncVolume();
  }

  private effectiveVolume(channel: AudioChannel): number {
    return (this.muted ? 0 : this.gameVolume) * this.channelVolume[channel];
  }

  private syncClipVolume(audio: HTMLAudioElement, channel: AudioChannel, trim = 1): void {
    audio.volume = trim * (this.routedClips.has(audio) ? 1 : this.effectiveVolume(channel));
  }

  private syncVolume(): void {
    if (this.master) this.master.gain.value = this.muted ? 0 : this.gameVolume;
    for (const channel of ['sfx', 'voice'] as const) {
      const bus = this.buses[channel];
      if (bus) bus.gain.value = this.channelVolume[channel];
    }
    for (const audio of Object.values(this.yoneRClips)) {
      if (audio) this.syncClipVolume(audio, 'sfx', YONE_R_SFX_TRIM);
    }
    for (const { audio, channel } of this.championGameClips.values()) this.syncClipVolume(audio, channel);
    if (this.yasuoWindLoop) this.syncClipVolume(this.yasuoWindLoop, 'sfx', .68);
    for (const clip of [...Object.values(this.yoneRVoices), ...Object.values(this.yoneEVoices)]) {
      if (clip) this.syncClipVolume(clip, 'voice');
    }
    this.syncYasuoWindPlayback();
  }

  private routeClip(audio: HTMLAudioElement, channel: AudioChannel, trim = 1): void {
    const bus = this.buses[channel];
    if (this.ctx && bus && !this.routedClips.has(audio)) {
      try {
        this.ctx.createMediaElementSource(audio).connect(bus);
        this.routedClips.add(audio);
      } catch { /* Fall back to the element's own volume on older browsers. */ }
    }
    this.syncClipVolume(audio, channel, trim);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.syncVolume();
    if (mute) {
      for (const audio of Object.values(this.yoneRClips)) audio?.pause();
      this.activeChampionVoice?.pause();
      for (const { audio } of this.championGameClips.values()) audio.pause();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || this.gameVolume === 0) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        for (const channel of ['sfx', 'voice'] as const) {
          const bus = this.ctx.createGain();
          bus.connect(this.master);
          this.buses[channel] = bus;
        }
        for (const { audio, channel } of this.championGameClips.values()) this.routeClip(audio, channel);
        if (this.yasuoWindLoop) this.routeClip(this.yasuoWindLoop, 'sfx', .68);
        this.preloadYoneR();
        this.syncVolume();
      }
    }
    if (this.ctx && this.ctx.state !== 'running') {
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
    if (this.effectiveVolume('sfx') === 0) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.buses.sfx) return;

    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume / SYNTH_SFX_REFERENCE, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.buses.sfx);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume: number, delay = 0): void {
    if (this.effectiveVolume('sfx') === 0) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.buses.sfx) return;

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
    gain.gain.setValueAtTime(volume / SYNTH_SFX_REFERENCE, ctx.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.buses.sfx);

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

  public preloadYoneR(): void {
    if (typeof Audio === 'undefined') return;
    for (const part of YONE_R_CLIP_NAMES) {
      const existing = this.yoneRClips[part];
      if (existing) { this.routeClip(existing, 'sfx', YONE_R_SFX_TRIM); continue; }
      const audio = new Audio(`/assets/yone/r-audio/${part}.ogg`);
      if (!audio.canPlayType('audio/ogg; codecs=vorbis')) continue;
      audio.preload = 'auto';
      this.yoneRClips[part] = audio;
      this.routeClip(audio, 'sfx', YONE_R_SFX_TRIM);
      audio.load?.();
    }
    for (const line of YONE_R_VOICE_LINES) {
      const existing = this.yoneRVoices[line];
      if (existing) { this.routeClip(existing, 'voice'); continue; }
      const voice = new Audio(`/assets/yone/r-voice/${line}.ogg`);
      if (!voice.canPlayType('audio/ogg; codecs=vorbis')) continue;
      voice.preload = 'auto';
      this.yoneRVoices[line] = voice;
      this.routeClip(voice, 'voice');
      voice.load?.();
    }
    for (const line of [...YONE_E_LINES.cast, ...YONE_E_LINES.recall]) {
      const existing = this.yoneEVoices[line];
      if (existing) { this.routeClip(existing, 'voice'); continue; }
      const voice = new Audio(`/assets/yone/e-voice/${line}.ogg`);
      if (!voice.canPlayType('audio/ogg; codecs=vorbis')) continue;
      voice.preload = 'auto';
      this.yoneEVoices[line] = voice;
      this.routeClip(voice, 'voice');
      voice.load?.();
    }
    this.syncVolume();
  }

  private getChampionGameClip(champion: 'yone' | 'yasuo', cue: string, count: number, channel: AudioChannel): HTMLAudioElement | undefined {
    if (count <= 0 || this.effectiveVolume(channel) === 0 || typeof Audio === 'undefined') return;
    this.ensureContext();
    const asset = `${cue}-${Math.floor(Math.random() * count)}`;
    const key = `${champion}:${channel}:${asset}`;
    const cached = this.championGameClips.get(key);
    if (cached && !cached.audio.error) return cached.audio;
    const audio = new Audio(`/assets/${champion}/game-audio/${asset}.ogg`);
    if (!audio.canPlayType('audio/ogg; codecs=vorbis')) return;
    audio.preload = 'auto';
    this.routeClip(audio, channel);
    this.championGameClips.set(key, { audio, channel });
    audio.load?.();
    return audio;
  }

  public playYoneGameSfx(cue: YoneGameCue): boolean {
    const clip = this.getChampionGameClip('yone', cue, YONE_GAME_AUDIO[cue], 'sfx');
    if (!clip || clip.readyState < 3) { this.fallbackYoneSfx(cue); return true; }
    try { clip.currentTime = 0; void clip.play().catch(() => this.fallbackYoneSfx(cue)); return true; }
    catch { this.fallbackYoneSfx(cue); return true; }
  }

  private fallbackYoneSfx(cue: YoneGameCue): void {
    if (cue === 'q3Cast') this.playTornado();
    else if (cue === 'q3Ready' || cue === 'eWarn') this.playTone(540, 920, 0.12, 'sine', 0.08);
    else if (cue === 'qCast' || cue === 'basicCast' || cue === 'basicSpiritCast') this.playSlash(cue === 'basicSpiritCast');
    else if (cue === 'qHit' || cue === 'q3Hit' || cue.startsWith('basic')) this.playHit(cue === 'q3Hit');
    else if (cue === 'wCast' || cue === 'wShield') this.playWindWall();
    else if (cue === 'wHit' || cue === 'wShieldEnd' || cue === 'eMark' || cue === 'ePop' || cue === 'eSheath') this.playBlockProjectile();
    else if (cue === 'eCast' || cue === 'eReturn' || cue === 'eActivate' || cue === 'eEnd') this.playDash();
    else if (cue === 'death') this.playHurt();
    else if (cue === 'respawn') this.playPotion();
  }

  public playYoneGameVoice(cue: YoneGameCue, priority = false): boolean {
    if (this.effectiveVolume('voice') === 0 || typeof Audio === 'undefined') return false;
    if (!priority && this.activeChampionVoice && !this.activeChampionVoice.paused && !this.activeChampionVoice.ended) return false;
    if (Math.random() >= yoneVoiceChance(cue)) return false;
    const clip = this.getChampionGameClip('yone', cue, YONE_GAME_AUDIO[cue], 'voice');
    if (!clip || clip.readyState < 3) return false;
    this.playChampionVoiceClip(clip);
    return true;
  }

  public playYasuoSfx(cue: YasuoGameCue): boolean {
    const clip = this.getChampionGameClip('yasuo', cue, YASUO_GAME_AUDIO[cue], 'sfx');
    if (!clip || clip.readyState < 3) { this.fallbackYasuoSfx(cue); return true; }
    try { clip.currentTime = 0; void clip.play().catch(() => this.fallbackYasuoSfx(cue)); return true; }
    catch { this.fallbackYasuoSfx(cue); return true; }
  }

  private fallbackYasuoSfx(cue: YasuoGameCue): void {
    if (cue === 'q3Cast') this.playTornado();
    else if (cue === 'qCast' || cue === 'eqCast' || cue === 'basicCast') this.playSlash(cue === 'eqCast');
    else if (cue.endsWith('Hit') || cue.startsWith('basic') || cue === 'rLand' || cue === 'critHit') this.playHit(cue === 'critHit' || cue === 'rLand');
    else if (cue === 'wCast' || cue === 'wLoop') this.playWindWall();
    else if (cue === 'wBlock' || cue === 'shieldOn' || cue === 'shieldOff' || cue === 'qReady') this.playBlockProjectile();
    else if (cue === 'eCast') this.playDash();
    else if (cue === 'rCast') this.playLastBreath();
    else if (cue === 'death') this.playHurt();
    else if (cue === 'respawn') this.playPotion();
  }

  public setYasuoWindWallActive(active: boolean): void {
    if (active === this.wantsYasuoWind) return;
    this.wantsYasuoWind = active;
    this.syncYasuoWindPlayback();
  }

  private syncYasuoWindPlayback(): void {
    if (!this.wantsYasuoWind || this.effectiveVolume('sfx') === 0) {
      if (this.windPlaybackRequested) {
        this.windPlaybackRequested = false;
        this.yasuoWindLoop?.pause();
        if (this.yasuoWindLoop && !this.wantsYasuoWind) this.yasuoWindLoop.currentTime = 0;
      }
      return;
    }
    if (this.windPlaybackRequested || typeof Audio === 'undefined') return;
    this.windPlaybackRequested = true;
    if (!this.yasuoWindLoop) {
      const clip = new Audio('/assets/yasuo/game-audio/wLoop-0.ogg');
      if (!clip.canPlayType('audio/ogg; codecs=vorbis')) return;
      clip.loop = true;
      clip.preload = 'auto';
      this.yasuoWindLoop = clip;
    }
    const clip = this.yasuoWindLoop;
    this.routeClip(clip, 'sfx', .68);
    try { void clip.play().catch(() => {}); } catch { /* Browser audio is optional. */ }
  }

  public playYasuoVoice(cue: YasuoGameCue, priority = false): boolean {
    if (this.effectiveVolume('voice') === 0 || typeof Audio === 'undefined') return false;
    if (!priority && this.activeChampionVoice && !this.activeChampionVoice.paused && !this.activeChampionVoice.ended) return false;
    if (Math.random() >= yasuoVoiceChance(cue)) return false;
    const clip = this.getChampionGameClip('yasuo', cue, YASUO_GAME_AUDIO[cue], 'voice');
    if (!clip || clip.readyState < 3) return false;
    this.playChampionVoiceClip(clip);
    return true;
  }

  public playYoneEVoice(phase: YoneEVoicePhase): void {
    if (this.effectiveVolume('voice') === 0 || typeof Audio === 'undefined') return;
    const line = chooseYoneEVoice(phase);
    if (!line) return;
    if (!this.ensureContext()) this.preloadYoneR();
    const voice = this.yoneEVoices[line];
    if (voice && !voice.error) this.playChampionVoiceClip(voice);
  }

  public playYoneRVoice(): void {
    if (this.effectiveVolume('voice') === 0) return;
    if (!this.ensureContext()) this.preloadYoneR();
    const line = chooseYoneRVoice(this.lastYoneRVoice);
    const voice = this.yoneRVoices[line];
    if (!voice || voice.error) return;
    this.lastYoneRVoice = line;
    this.playChampionVoiceClip(voice);
  }

  private playChampionVoiceClip(voice: HTMLAudioElement): void {
    // Drop a voice cue if it is not buffered yet. Playing it later is worse
    // than skipping it because it would no longer match the animation.
    if (voice.readyState < 3) return;
    this.activeChampionVoice?.pause();
    this.activeChampionVoice = voice;
    try {
      voice.currentTime = 0;
      void voice.play().catch(() => {});
    } catch { /* Voice is optional; never replace or change R sound effects. */ }
  }

  public playYoneR(part: YoneRPart | 'gust'): void {
    if (this.effectiveVolume('sfx') === 0) return;
    if (!this.ensureContext()) this.preloadYoneR();
    const alt = this.yoneRClips['charge-alt'];
    const audio = part === 'charge' && alt && !alt.error && Math.random() < .5 ? alt : this.yoneRClips[part];
    const fallback = () => {
      if (part === 'charge') this.playLastBreath();
      else if (part === 'dash') this.playSlash(true);
    };
    if (!audio || audio.error || audio.readyState < 3) { fallback(); return; }
    try {
      audio.currentTime = 0;
      void audio.play().catch(fallback);
    } catch {
      fallback();
    }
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
