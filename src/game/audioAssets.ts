import type { ChampionKind } from './types';

/** Public media URLs stay external to JS; Web Audio and media fallback share this resolver. */
export const GAME_AUDIO_ROOT = '/assets/audio';
type AudioGroup = 'game-audio' | 'sfx' | 'e-voice' | 'r-voice' | 'r-audio';

export function gameAudioUrl(champion: ChampionKind, group: AudioGroup, clip: string): string {
  return `${GAME_AUDIO_ROOT}/${champion}/${group}/${clip}.ogg`;
}

export function championClipUrl(champion: ChampionKind, cue: string, index = 0): string {
  // Identical recording: preserve the old three-slot random weighting with two files.
  const sourceIndex = champion === 'yasuo' && cue === 'basicFlesh' && index === 2 ? 0 : index;
  return gameAudioUrl(champion, 'game-audio', `${cue}-${sourceIndex}`);
}

export const yoneVoiceUrl = (action: 'e' | 'r', line: string) =>
  gameAudioUrl('yone', action === 'e' ? 'e-voice' : 'r-voice', line);
export const yoneREffectUrl = (part: string) => gameAudioUrl('yone', 'r-audio', part);

/** Canonical cue/cache keys remain Ogg; this selects only one transport URL
 * before any network request. Older Safari supports AAC-LC but not Vorbis. */
export type GameAudioCodec = 'ogg' | 'aac';

export function gameAudioTransportUrl(canonicalUrl: string, codec: GameAudioCodec): string {
  return codec === 'aac' ? canonicalUrl.replace(/\.ogg$/i, '.m4a') : canonicalUrl;
}

export function supportsGameAudioCodec(audio: Pick<HTMLMediaElement, 'canPlayType'>, codec: GameAudioCodec): boolean {
  return codec === 'ogg'
    ? Boolean(audio.canPlayType('audio/ogg; codecs=vorbis'))
    : Boolean(audio.canPlayType('audio/mp4; codecs="mp4a.40.2"') || audio.canPlayType('audio/mp4'));
}

export function detectGameAudioSupport(): { ogg: boolean; aac: boolean } | undefined {
  if (typeof document === 'undefined') return;
  try {
    // No src: a capability check never starts a download.
    const audio = document.createElement('audio');
    return { ogg: supportsGameAudioCodec(audio, 'ogg'), aac: supportsGameAudioCodec(audio, 'aac') };
  } catch { return undefined; }
}
