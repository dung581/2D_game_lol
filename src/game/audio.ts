import { championClipUrl, detectGameAudioSupport, gameAudioTransportUrl, supportsGameAudioCodec, yoneREffectUrl, yoneVoiceUrl, type GameAudioCodec } from './audioAssets';
import { ionianLocalClip, ionianLocalPreload, ionianVoiceCue, isIonianAudioChampion, type IonianAudioCue, type IonianImpactCue, type IonianAudioChampion } from './ionianGameAudio';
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

type AudioChampion = 'yasuo' | 'yone';
type VoiceOwner = 'player' | 'bot';
const STARTUP_CUES = {
  yasuo: ['basicCast', 'qCast', 'wCast', 'eCast', 'wLoop', 'move', 'q1Voice', 'q2Voice', 'q3Voice', 'wVoice', 'eVoice', 'rVoice'],
  yone: ['basicCast', 'qCast', 'wCast', 'eCast', 'firstMove', 'move', 'qVoice', 'q3Voice', 'wVoice'],
} as const;
const DECODE_TIMEOUT_MS = 3_500;
const MAX_DECODED_BYTES = 24 * 1024 * 1024;
const MAX_PENDING_DECODES = 16;

export class SoundFXEngine {
  private yoneRClips: Partial<Record<YoneRClipName, HTMLAudioElement>> = {};
  private yoneRVoices: Partial<Record<YoneRVoiceLine, HTMLAudioElement>> = {};
  private lastYoneRVoice?: YoneRVoiceLine;
  private yoneEVoices: Partial<Record<YoneEVoiceLine, HTMLAudioElement>> = {};
  private activeVoiceOwner?: VoiceOwner;
  private voicePlaybackAttempt = 0;
  private activeChampionVoice?: HTMLAudioElement;
  private activeBufferedVoice?: AudioBufferSourceNode;
  private activeWindBuffer?: AudioBufferSourceNode;
  private decodedClips = new Map<string, AudioBuffer>();
  private pendingDecodes = new Map<string, Promise<void>>();
  private failedDecodes = new Map<string, number>();
  private decodedBytes = 0;
  private audioSupport?: ReturnType<typeof detectGameAudioSupport>;
  private preferAacAfterDecodeFailure = false;
  private championGameClips = new Map<string, { clips: HTMLAudioElement[]; channel: AudioChannel }>();
  private yasuoWindLoop?: HTMLAudioElement;
  private wantsYasuoWind = false;
  private windPlaybackRequested = false;
  private windPlaybackAttempt = 0;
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
    this.ensureContext();
  }

  /** Decode a small, selected-champion pack. Missing audio must not block entry. */
  public async prepareChampionAudio(champion: AudioChampion): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const urls = STARTUP_CUES[champion].map(cue => championClipUrl(champion, cue));
    if (champion === 'yone') urls.push(yoneREffectUrl('charge'), yoneREffectUrl('dash'), yoneREffectUrl('hit'),
      yoneVoiceUrl('r', YONE_R_VOICE_LINES[0]), yoneVoiceUrl('e', YONE_E_LINES.cast[0]), yoneVoiceUrl('e', YONE_E_LINES.recall[0]));
    await Promise.all(urls.map(url => this.warmClip(ctx, url)));
  }

  private audioTransportCodec(): GameAudioCodec {
    const support = this.audioSupport ??= detectGameAudioSupport();
    return this.preferAacAfterDecodeFailure || (support?.aac && !support.ogg) ? 'aac' : 'ogg';
  }

  private makeMediaClip(url: string): HTMLAudioElement | undefined {
    if (typeof Audio === 'undefined') return;
    const codec = this.audioTransportCodec();
    const audio = new Audio(gameAudioTransportUrl(url, codec));
    if (!supportsGameAudioCodec(audio, codec)) return;
    return audio;
  }

  private isCurrentMediaClip(clip: HTMLAudioElement, url: string): boolean {
    // Browser media src is usually absolute; canonical cue keys are root-relative.
    return clip.src.endsWith(gameAudioTransportUrl(url, this.audioTransportCodec()));
  }

  private decodeClip(ctx: AudioContext, bytes: ArrayBuffer): Promise<AudioBuffer> {
    // Older WebKit provides the callback form instead of a promise.
    return new Promise<AudioBuffer>((resolve, reject) => {
      const decoded = ctx.decodeAudioData(bytes, resolve, reject);
      if (decoded && typeof decoded.then === 'function') decoded.then(resolve, reject);
    });
  }

  private warmClip(ctx: AudioContext, url: string): Promise<void> {
    const pending = this.pendingDecodes.get(url);
    if (pending) return pending;
    if (this.decodedClips.has(url) || (this.failedDecodes.get(url) ?? 0) > Date.now() ||
        this.pendingDecodes.size >= MAX_PENDING_DECODES || typeof fetch === 'undefined' ||
        typeof ctx.decodeAudioData !== 'function') return Promise.resolve();

    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const fetchBytes = async (codec: GameAudioCodec) => {
      const response = await fetch(gameAudioTransportUrl(url, codec), { signal: controller.signal });
      if (!response.ok) throw new Error('Audio unavailable');
      return response.arrayBuffer();
    };
    const load = async () => {
      const codec = this.audioTransportCodec();
      const bytes = await fetchBytes(codec);
      try {
        return await this.decodeClip(ctx, bytes);
      } catch (error) {
        // A few browsers report Vorbis media support but reject it in Web Audio.
        // Retry only after an actual decoder error (never a fetch failure/timeout).
        if (codec !== 'ogg' || !this.audioSupport?.aac || controller.signal.aborted) throw error;
        const buffer = await this.decodeClip(ctx, await fetchBytes('aac'));
        this.preferAacAfterDecodeFailure = true;
        return buffer;
      }
    };
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Audio decode timed out'));
      }, DECODE_TIMEOUT_MS);
    });
    const job = Promise.race([load(), deadline]).then(buffer => {
      this.failedDecodes.delete(url);
      const bytes = buffer.length * buffer.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
      if (bytes > MAX_DECODED_BYTES) return;
      while (this.decodedBytes + bytes > MAX_DECODED_BYTES) {
        const oldest = this.decodedClips.entries().next().value;
        if (!oldest) break;
        const [key, value] = oldest;
        this.decodedClips.delete(key);
        this.decodedBytes -= value.length * value.numberOfChannels * Float32Array.BYTES_PER_ELEMENT;
      }
      this.decodedClips.set(url, buffer);
      this.decodedBytes += bytes;
    }).catch(() => {
      this.failedDecodes.set(url, Date.now() + 15_000);
    }).finally(() => {
      clearTimeout(timer);
      this.pendingDecodes.delete(url);
    });
    this.pendingDecodes.set(url, job);
    return job;
  }

  private getBuffer(ctx: AudioContext, url: string, alternate?: string): AudioBuffer | undefined {
    const selected = this.decodedClips.get(url);
    if (selected) {
      // Keep frequently used clips in the small decoded-audio cache.
      this.decodedClips.delete(url);
      this.decodedClips.set(url, selected);
      return selected;
    }
    void this.warmClip(ctx, url);
    if (!alternate) return;
    const buffer = this.decodedClips.get(alternate);
    if (buffer) {
      this.decodedClips.delete(alternate);
      this.decodedClips.set(alternate, buffer);
    }
    return buffer;
  }

  private playBuffer(ctx: AudioContext, buffer: AudioBuffer, channel: AudioChannel,
    trim = 1, loop = false): AudioBufferSourceNode | undefined {
    const bus = this.buses[channel];
    if (!bus || ctx.state !== 'running' || this.effectiveVolume(channel) === 0) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    if (trim === 1) source.connect(bus);
    else {
      const gain = ctx.createGain();
      gain.gain.value = trim;
      source.connect(gain);
      gain.connect(bus);
      source.addEventListener('ended', () => gain.disconnect(), { once: true });
    }
    source.addEventListener('ended', () => source.disconnect(), { once: true });
    source.start();
    return source;
  }

  private voiceIsPlaying(): boolean {
    return Boolean(this.activeBufferedVoice ||
      (this.activeChampionVoice && !this.activeChampionVoice.paused && !this.activeChampionVoice.ended));
  }

  private allowsVoice(owner: VoiceOwner, priority: boolean): boolean {
    if (owner === 'bot' && (Date.now() < this.ionianPriorityUntil.player ||
        (this.activeVoiceOwner === 'player' && this.voiceIsPlaying()))) return false;
    return priority || !this.voiceIsPlaying() || (owner === 'player' && this.activeVoiceOwner === 'bot');
  }

  private stopVoice(): void {
    this.voicePlaybackAttempt++;
    this.activeVoiceOwner = undefined;
    this.activeChampionVoice?.pause();
    this.activeChampionVoice = undefined;
    if (this.activeBufferedVoice) {
      const voice = this.activeBufferedVoice;
      this.activeBufferedVoice = undefined;
      voice.stop();
    }
  }

  private playBufferedVoice(ctx: AudioContext, buffer: AudioBuffer, owner: VoiceOwner, trim = 1): boolean {
    this.stopVoice();
    const voice = this.playBuffer(ctx, buffer, 'voice', trim);
    if (!voice) return false;
    this.activeVoiceOwner = owner;
    this.activeBufferedVoice = voice;
    voice.addEventListener('ended', () => {
      if (this.activeBufferedVoice === voice) this.activeBufferedVoice = undefined;
    }, { once: true });
    return true;
  }

  // Live for both Story and Dev; separate request tokens stop a bot's queued
  // audio from cancelling a player's line while its buffer is still loading.
  private ionianVoiceRequest = { player: 0, bot: 0 };
  private ionianPriorityUntil = { player: 0, bot: 0 };
  private localIonianChampion?: IonianAudioChampion;

  private playIonianSfxMedia(url: string, fallback: () => void): boolean {
    const clip = this.getChampionGameClip(url, 'sfx');
    if (!clip || clip.readyState < 2) return false;
    try {
      clip.currentTime = 0;
      void clip.play().catch(fallback);
      return true;
    } catch {
      return false;
    }
  }

  /** Play the buffered clip first, then fall back to media or a synthesized cue. */
  public playIonianCue(champion: IonianAudioChampion, cue: IonianAudioCue, fallback: () => void = () => {}, owner: VoiceOwner = 'player'): void {
    const ctx = this.ensureContext();
    if (this.effectiveVolume('sfx') > 0) {
      const url = ionianLocalClip(champion, cue, 'sfx');
      const buffer = ctx && url ? this.getBuffer(ctx, url) : undefined;
      const buffered = ctx && buffer && this.playBuffer(ctx, buffer, 'sfx', .84);
      if (!buffered && !(url && (!ctx || !this.pendingDecodes.has(url)) && this.playIonianSfxMedia(url, fallback))) fallback();
    }

    const basic = cue === 'basic' || cue === 'empoweredBasic';
    if (basic && Math.random() >= .28) return;
    const priority = (cue === 'r' || (champion === 'irelia' && (cue === 'wcharge' || cue === 'w'))) &&
      (!this.localIonianChampion || this.localIonianChampion === champion);
    const clip = ionianVoiceCue(champion, cue) ??
      (!basic && (cue === 'q' || cue === 'w' || cue === 'e' || cue === 'r')
        ? ionianVoiceCue(champion, 'basic') : undefined);
    if (clip) void this.playLocalIonianVoice(champion, clip, priority, owner);
  }

  private async playLocalIonianVoice(champion: IonianAudioChampion, cue: string, priority: boolean, owner: VoiceOwner): Promise<void> {
    if (this.effectiveVolume('voice') === 0) return;
    const now = Date.now();
    if (!this.allowsVoice(owner, priority) || (!priority && now < this.ionianPriorityUntil[owner])) return;
    const request = ++this.ionianVoiceRequest[owner];
    const deadline = now + 950;
    if (priority) this.ionianPriorityUntil[owner] = deadline;
    try {
      while (request === this.ionianVoiceRequest[owner] && Date.now() < deadline && this.effectiveVolume('voice') > 0) {
        if (!this.allowsVoice(owner, priority)) return;
        if (this.playChampionCue(champion, cue, 1, 'voice', undefined, owner)) return;
        await new Promise<void>(resolve => setTimeout(resolve, 55));
      }
    } finally {
      if (priority && request === this.ionianVoiceRequest[owner]) this.ionianPriorityUntil[owner] = 0;
    }
  }

  private recentIonianImpacts = new Map<string, number>();

  /** Replaces the generic impact only when a local original is ready. */
  public playIonianImpact(champion: IonianAudioChampion, cue: IonianImpactCue): boolean {
    const url = ionianLocalClip(champion, cue, 'sfx') ??
      (cue === 'empoweredBasicHit' ? ionianLocalClip(champion, 'basicHit', 'sfx') : undefined);
    if (!url) return false;
    if (this.effectiveVolume('sfx') === 0) return true;
    const ctx = this.ensureContext();
    const now = Date.now();
    if (now - (this.recentIonianImpacts.get(url) ?? -Infinity) < 75) return true;
    const buffer = ctx && this.getBuffer(ctx, url);
    if (!(ctx && buffer && this.playBuffer(ctx, buffer, 'sfx', .84)) &&
        !((!ctx || !this.pendingDecodes.has(url)) && this.playIonianSfxMedia(url, () => this.playHit(cue === 'wHit')))) return false;
    this.recentIonianImpacts.set(url, now);
    return true;
  }

  /** Warm the short gameplay effects before combat begins; do not wait for the first hit. */
  public preloadChampionGameAudio(champion: ChampionKind): void {
    this.ionianVoiceRequest.player++;
    this.ionianVoiceRequest.bot++;
    this.ionianPriorityUntil = { player: 0, bot: 0 };
    this.localIonianChampion = isIonianAudioChampion(champion) ? champion : undefined;
    if (this.localIonianChampion) {
      if (this.muted || this.gameVolume === 0) return;
      const ctx = this.ensureContext();
      const priority = championClipUrl(this.localIonianChampion, 'rVoice');
      const clips = ionianLocalPreload(this.localIonianChampion);
      const readySfx = this.localIonianChampion === 'irelia'
        ? (['wcharge', 'w', 'wHit', 'eplace', 'e', 'eHit'] as const).map(cue => ionianLocalClip('irelia', cue, 'sfx')!) : [];
      for (const url of new Set([...readySfx, priority, ...clips])) {
        if (ctx) void this.warmClip(ctx, url);
        else this.getChampionGameClip(url, url.includes('Voice-') ? 'voice' : 'sfx');
      }
      return;
    }
    if (champion !== 'yasuo' && champion !== 'yone') return;
    if (this.preloadedChampions.has(champion) || this.muted || this.gameVolume === 0) return;
    this.preloadedChampions.add(champion);
    void this.prepareChampionAudio(champion);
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
    for (const { clips, channel } of this.championGameClips.values()) for (const audio of clips) this.syncClipVolume(audio, channel);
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
      this.stopVoice();
      for (const { clips } of this.championGameClips.values()) for (const audio of clips) audio.pause();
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
        for (const { clips, channel } of this.championGameClips.values()) for (const audio of clips) this.routeClip(audio, channel);
        if (this.yasuoWindLoop) this.routeClip(this.yasuoWindLoop, 'sfx', .68);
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

  public playAtakhanCollapseRoar(): void {
    this.playTone(92,43,.61,'sawtooth',.13);
    this.playTone(136,57,.55,'triangle',.12,.035);
    this.playNoiseBurst(.62,680,.18,.045);
    this.playNoiseBurst(.28,1510,.11,.12);
  }

  public playTempleBell(note:number, correct:boolean):void {
    const base=correct ? note : note*.67;
    this.playTone(base,base*.99,.57,'sine',.095);
    this.playTone(base*2.76,base*2.71,.32,'sine',.035);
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

  /** Charge has its own short blade cue plus voice, at any passive stack count. */
  public playIreliaWCharge(): void {
    this.playIonianCue('irelia', 'wcharge', () => {
      this.playNoiseBurst(0.25, 2250, .095);
      this.playTone(315, 565, .25, 'triangle', .08);
      this.playTone(710, 1060, .21, 'sine', .06, .045);
    });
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
      const url = yoneREffectUrl(part);
      if (existing && !existing.error && this.isCurrentMediaClip(existing, url)) { this.routeClip(existing, 'sfx', YONE_R_SFX_TRIM); continue; }
      const audio = this.makeMediaClip(url);
      if (!audio) continue;
      audio.preload = 'auto';
      this.yoneRClips[part] = audio;
      this.routeClip(audio, 'sfx', YONE_R_SFX_TRIM);
      audio.load?.();
    }
    for (const line of YONE_R_VOICE_LINES) {
      const existing = this.yoneRVoices[line];
      const url = yoneVoiceUrl('r',line);
      if (existing && !existing.error && this.isCurrentMediaClip(existing, url)) { this.routeClip(existing, 'voice'); continue; }
      const voice = this.makeMediaClip(url);
      if (!voice) continue;
      voice.preload = 'auto';
      this.yoneRVoices[line] = voice;
      this.routeClip(voice, 'voice');
      voice.load?.();
    }
    for (const line of [...YONE_E_LINES.cast, ...YONE_E_LINES.recall]) {
      const existing = this.yoneEVoices[line];
      const url = yoneVoiceUrl('e',line);
      if (existing && !existing.error && this.isCurrentMediaClip(existing, url)) { this.routeClip(existing, 'voice'); continue; }
      const voice = this.makeMediaClip(url);
      if (!voice) continue;
      voice.preload = 'auto';
      this.yoneEVoices[line] = voice;
      this.routeClip(voice, 'voice');
      voice.load?.();
    }
    this.syncVolume();
  }

  private getChampionGameClip(url: string, channel: AudioChannel): HTMLAudioElement | undefined {
    if (typeof Audio === 'undefined') return;
    const cached = this.championGameClips.get(url);
    const clips = cached?.clips.filter(clip => !clip.error && this.isCurrentMediaClip(clip, url)) ?? [];
    // Only effects need overlap. Keep the media fallback bounded per variant.
    const available = channel === 'voice' ? clips[0] : clips.find(clip => clip.paused || clip.ended);
    if (available) return available;
    if (clips.length >= 2) return;
    const audio = this.makeMediaClip(url);
    if (!audio) return;
    audio.preload = 'auto';
    this.routeClip(audio, channel);
    this.championGameClips.set(url, { clips: [...clips, audio], channel });
    audio.load?.();
    return audio;
  }

  private playChampionCue(champion: AudioChampion | IonianAudioChampion, cue: string, count: number, channel: AudioChannel,
    fallback: () => void = () => {}, owner: VoiceOwner = 'player'): boolean {
    if (count <= 0 || this.effectiveVolume(channel) === 0) return false;
    const url = championClipUrl(champion, cue, Math.floor(Math.random() * count));
    const ctx = this.ensureContext();
    if (ctx) {
      const buffer = this.getBuffer(ctx, url, championClipUrl(champion, cue));
      if (buffer && ctx.state === 'running') {
        if (channel === 'voice') return this.playBufferedVoice(ctx, buffer, owner);
        return Boolean(this.playBuffer(ctx, buffer, channel));
      }
      // Do not start a gesture-gated media player for every uncached variant on Safari.
      // If buffer decoding fails entirely, retain media support as a compatibility fallback.
      if (this.pendingDecodes.has(url)) { fallback(); return false; }
    }
    const clip = this.getChampionGameClip(url, channel);
    if (!clip || clip.readyState < 3) { fallback(); return false; }
    if (channel === 'voice') { this.playChampionVoiceClip(clip, owner); return true; }
    try { clip.currentTime = 0; void clip.play().catch(fallback); return true; }
    catch { fallback(); return false; }
  }

  public playYoneGameSfx(cue: YoneGameCue): boolean {
    this.playChampionCue('yone', cue, YONE_GAME_AUDIO[cue], 'sfx', () => this.fallbackYoneSfx(cue));
    return true;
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

  public playYoneGameVoice(cue: YoneGameCue, priority = false, owner: VoiceOwner = 'player'): boolean {
    if (!this.allowsVoice(owner, priority) || Math.random() >= yoneVoiceChance(cue)) return false;
    return this.playChampionCue('yone', cue, YONE_GAME_AUDIO[cue], 'voice', undefined, owner);
  }

  public playYasuoSfx(cue: YasuoGameCue): boolean {
    this.playChampionCue('yasuo', cue, YASUO_GAME_AUDIO[cue], 'sfx', () => this.fallbackYasuoSfx(cue));
    return true;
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
        this.windPlaybackAttempt++;
        this.activeWindBuffer?.stop();
        this.activeWindBuffer = undefined;
        this.yasuoWindLoop?.pause();
        if (this.yasuoWindLoop && !this.wantsYasuoWind) this.yasuoWindLoop.currentTime = 0;
      }
      return;
    }
    if (this.windPlaybackRequested) return;
    const attempt = ++this.windPlaybackAttempt;
    const url = championClipUrl('yasuo', 'wLoop');
    const ctx = this.ensureContext();
    const buffer = ctx && this.getBuffer(ctx, url);
    if (ctx && buffer) {
      this.activeWindBuffer = this.playBuffer(ctx, buffer, 'sfx', .68, true);
      if (this.activeWindBuffer) { this.windPlaybackRequested = true; return; }
    }
    if (ctx && this.pendingDecodes.has(url)) {
      this.windPlaybackRequested = true;
      // A looping wall can start late, but only if the wall is still out.
      void this.pendingDecodes.get(url)?.then(() => {
        if (attempt !== this.windPlaybackAttempt || !this.windPlaybackRequested || this.activeWindBuffer) return;
        this.windPlaybackRequested = false;
        this.syncYasuoWindPlayback();
      });
      return;
    }
    if (typeof Audio === 'undefined') return;
    if (!this.yasuoWindLoop || this.yasuoWindLoop.error || !this.isCurrentMediaClip(this.yasuoWindLoop, url)) {
      this.yasuoWindLoop?.pause();
      const clip = this.makeMediaClip(url);
      if (!clip) return;
      clip.loop = true;
      clip.preload = 'auto';
      this.yasuoWindLoop = clip;
    }
    const clip = this.yasuoWindLoop;
    this.routeClip(clip, 'sfx', .68);
    this.windPlaybackRequested = true;
    const fail = () => {
      if (attempt === this.windPlaybackAttempt) this.windPlaybackRequested = false;
    };
    try { void clip.play().catch(fail); } catch { fail(); }
  }

  public playYasuoVoice(cue: YasuoGameCue, priority = false, owner: VoiceOwner = 'player'): boolean {
    if (!this.allowsVoice(owner, priority) || Math.random() >= yasuoVoiceChance(cue)) return false;
    return this.playChampionCue('yasuo', cue, YASUO_GAME_AUDIO[cue], 'voice', undefined, owner);
  }

  private playNamedVoice(url: string, alternate: string, media: () => HTMLAudioElement | undefined, owner: VoiceOwner): boolean {
    const ctx = this.ensureContext();
    const buffer = ctx && this.getBuffer(ctx, url, alternate);
    if (ctx && buffer && ctx.state === 'running') return this.playBufferedVoice(ctx, buffer, owner);
    if (ctx && this.pendingDecodes.has(url)) return false;
    this.preloadYoneR();
    const voice = media();
    if (!voice || voice.error || voice.readyState < 3) return false;
    this.playChampionVoiceClip(voice, owner);
    return true;
  }

  public playYoneEVoice(phase: YoneEVoicePhase, owner: VoiceOwner = 'player'): void {
    if (this.effectiveVolume('voice') === 0 || !this.allowsVoice(owner, true)) return;
    const line = chooseYoneEVoice(phase);
    if (line) this.playNamedVoice(yoneVoiceUrl('e', line), yoneVoiceUrl('e', YONE_E_LINES[phase][0]), () => this.yoneEVoices[line], owner);
  }

  public playYoneRVoice(owner: VoiceOwner = 'player'): void {
    if (this.effectiveVolume('voice') === 0 || !this.allowsVoice(owner, true)) return;
    const line = chooseYoneRVoice(this.lastYoneRVoice);
    const alternate = YONE_R_VOICE_LINES.find(candidate => candidate !== this.lastYoneRVoice &&
      this.decodedClips.has(yoneVoiceUrl('r', candidate))) ?? line;
    if (this.playNamedVoice(yoneVoiceUrl('r', line), yoneVoiceUrl('r', alternate), () => this.yoneRVoices[line], owner)) {
      this.lastYoneRVoice = this.decodedClips.has(yoneVoiceUrl('r', line)) ? line : alternate;
    }
  }

  private playChampionVoiceClip(voice: HTMLAudioElement, owner: VoiceOwner): void {
    // Drop a voice cue if it is not buffered yet. Playing it later is worse
    // than skipping it because it would no longer match the animation.
    if (voice.readyState < 3) return;
    this.stopVoice();
    this.activeVoiceOwner = owner;
    this.activeChampionVoice = voice;
    const attempt = this.voicePlaybackAttempt;
    try {
      voice.currentTime = 0;
      void voice.play().catch(() => {
        if (attempt === this.voicePlaybackAttempt) this.activeChampionVoice = undefined;
      });
    } catch {
      if (attempt === this.voicePlaybackAttempt) this.activeChampionVoice = undefined;
    }
  }

  public playYoneR(part: YoneRPart | 'gust'): void {
    if (this.effectiveVolume('sfx') === 0) return;
    const ctx = this.ensureContext();
    const desired = part === 'charge' && Math.random() < .5 ? 'charge-alt' : part;
    const url = yoneREffectUrl(desired);
    const buffer = ctx && this.getBuffer(ctx, url, yoneREffectUrl(part));
    if (ctx && buffer && this.playBuffer(ctx, buffer, 'sfx', YONE_R_SFX_TRIM)) return;
    const fallback = () => {
      if (part === 'charge') this.playLastBreath();
      else if (part === 'dash') this.playSlash(true);
      else if (part === 'hit') this.playHit(true);
    };
    if (ctx && this.pendingDecodes.has(url)) { fallback(); return; }
    this.preloadYoneR();
    const alt = this.yoneRClips[desired];
    const audio = alt && !alt.error ? alt : this.yoneRClips[part];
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
