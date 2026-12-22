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
