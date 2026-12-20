export const YONE_GAME_AUDIO = {
  firstMove: 5,
  move: 26,
  longMove: 11,
  attackVoice: 28,
  attackGrunt: 6,
  kill: 4,
  qVoice: 3,
  q3Voice: 3,
  wVoice: 4,
  deathVoice: 5,
  respawnVoice: 6,
  basicCast: 4,
  basicSpiritCast: 4,
  basicHit: 4,
  basicWood: 4,
  basicMetal: 4,
  basicStone: 4,
  basicFlesh: 4,
  qCast: 2,
  qHit: 2,
  q3Ready: 1,
  q3Cast: 4,
  q3Hit: 1,
  wCast: 1,
  wHit: 1,
  wShield: 1,
  wShieldEnd: 1,
  eCast: 1,
  eActivate: 1,
  eWarn: 1,
  eSheath: 4,
  eReturn: 1,
  eEnd: 1,
  eMark: 1,
  ePop: 1,
  death: 1,
  respawn: 1,
  idle: 1,
} as const;

export type YoneGameCue = keyof typeof YONE_GAME_AUDIO;
const voiceChances: Partial<Record<YoneGameCue, number>> = {
  attackVoice: .16, attackGrunt: .28, qVoice: .30, q3Voice: .62, wVoice: .45, kill: .32,
};
export const yoneVoiceChance = (cue: YoneGameCue) => voiceChances[cue] ?? 1;

export function createYoneMoveAudioState() {
  return { first: true, moving: 0, idle: 0, next: 1.1, idlePlayed: false };
}

export function advanceYoneMoveAudio(
  state: ReturnType<typeof createYoneMoveAudioState>, dt: number, moving: boolean, fighting: boolean,
): YoneGameCue | undefined {
  state.next = Math.max(0, state.next - dt);
  if (fighting) { state.moving = state.idle = 0; return; }
  if (moving) {
    state.moving += dt; state.idle = 0; state.idlePlayed = false;
    if (state.next <= 0 && state.moving >= .65) {
      const cue = state.first ? 'firstMove' : state.moving >= 12 ? 'longMove' : 'move';
      state.first = false;
      state.next = cue === 'longMove' ? 19 : 12;
      return cue;
    }
  } else {
    state.moving = 0; state.idle += dt;
    if (!state.first && state.idle >= 6 && !state.idlePlayed) { state.idlePlayed = true; return 'idle'; }
  }
}
