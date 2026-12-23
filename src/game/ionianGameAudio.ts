import { championClipUrl, gameAudioUrl } from './audioAssets';
import type { ChampionKind } from './types';

export type IonianAudioChampion = Extract<ChampionKind, 'karma' | 'shen' | 'irelia'>;
export type IonianImpactCue = 'basicHit' | 'empoweredBasicHit' | 'qHit' | 'mantraQHit' | 'wHit' | 'eHit' | 'rHit';
export type IonianAudioCue = IonianImpactCue | 'mantraQ' | 'mantraE' | 'move' | 'basic' | 'empoweredBasic' | 'q' | 'w' | 'wcharge' | 'eplace' | 'e' | 'r';
type LocalChannel = 'sfx' | 'voice';
const mapVoice = (cue: IonianAudioCue): IonianAudioCue =>
  cue === 'empoweredBasic' ? 'basic' : cue === 'mantraQ' ? 'q' : cue === 'mantraE' ? 'e' : cue;

const packs = {
  karma: { sfx: ['basic', 'basicHit', 'q', 'w', 'e', 'r', 'qHit', 'wHit', 'mantraQ', 'mantraQHit', 'mantraE'], voice: ['move', 'basic', 'q', 'w', 'e', 'r'] },
  shen: { sfx: ['basic', 'basicHit', 'empoweredBasic', 'empoweredBasicHit', 'q', 'w', 'wHit', 'e', 'r'], voice: ['move', 'basic', 'w', 'e', 'r'] },
  irelia: { sfx: ['basic', 'basicHit', 'q', 'qHit', 'wcharge', 'w', 'wHit', 'eplace', 'e', 'eHit', 'r', 'rHit'], voice: ['move', 'basic', 'q', 'wcharge', 'w', 'e', 'r'] },
} as const satisfies Record<IonianAudioChampion, Record<LocalChannel, readonly IonianAudioCue[]>>;

export function isIonianAudioChampion(champion: ChampionKind): champion is IonianAudioChampion {
  return champion === 'karma' || champion === 'shen' || champion === 'irelia';
}

export function ionianLocalClip(champion: IonianAudioChampion, cue: IonianAudioCue, channel: LocalChannel): string | undefined {
  if (channel === 'voice') {
    const name = ionianVoiceCue(champion, cue);
    return name ? championClipUrl(champion, name) : undefined;
  }
  const available: readonly IonianAudioCue[] = packs[champion].sfx;
  return available.includes(cue) ? gameAudioUrl(champion, 'sfx', cue + '-sfx') : undefined;
}

export function ionianVoiceCue(champion: IonianAudioChampion, cue: IonianAudioCue): string | undefined {
  const available: readonly IonianAudioCue[] = packs[champion].voice;
  const mapped = mapVoice(cue);
  return available.includes(mapped) ? mapped + 'Voice' : undefined;
}

export function ionianLocalPreload(champion: IonianAudioChampion): string[] {
  return (['voice', 'sfx'] as const).flatMap(channel =>
    packs[champion][channel].map(cue => ionianLocalClip(champion, cue, channel)!));
}

/** Convert combat source labels to local impact clips, not cast or voice cues. */
export function ionianImpactCue(label: string, basic: boolean): IonianImpactCue | undefined {
  if (basic) return label.startsWith('Q Kiếm Hồn') ? 'empoweredBasicHit' : 'basicHit';
  if (label.startsWith('Q Nội Hỏa (Mantra)') || label.includes(' · Q (Mantra)')) return 'mantraQHit';
  const move = label.match(/^([QWER])(?: |$)/)?.[1] ?? label.match(/ · ([QWER])$/)?.[1];
  switch (move) {
    case 'Q': return 'qHit';
    case 'W': return 'wHit';
    case 'E': return 'eHit';
    case 'R': return 'rHit';
  }
}

export function createIonianMoveAudio() {
  return { moving: 0, next: 0 };
}

export function advanceIonianMoveAudio(state: ReturnType<typeof createIonianMoveAudio>, dt: number, moving: boolean, fighting: boolean): boolean {
  state.next = Math.max(0, state.next - dt);
  state.moving = moving && !fighting ? state.moving + dt : 0;
  if (state.moving < .35 || state.next > 0) return false;
  state.next = 12;
  return true;
}
