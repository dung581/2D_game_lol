export const YASUO_GAME_AUDIO = {
  move: 12,
  attackVoice: 11,
  attackGrunt: 4,
  q1Voice: 4,
  q2Voice: 2,
  q3Voice: 2,
  wVoice: 3,
  eVoice: 4,
  rVoice: 3,
  deathVoice: 4,
  basicCast: 8,
  basicFlesh: 3,
  basicStone: 1,
  basicMetal: 1,
  critHit: 1,
  idle: 1,
  qCast: 2,
  qHit: 2,
  qReady: 1,
  q3Cast: 1,
  q3Hit: 2,
  eqCast: 3,
  eqHit: 4,
  wCast: 4,
  wBlock: 4,
  eCast: 4,
  eHit: 3,
  rCast: 1,
  rHit: 2,
  rLand: 2,
  shieldOn: 1,
  shieldOff: 1,
  death: 1,
  wLoop: 1,
  respawn: 1,
} as const;

export type YasuoGameCue = keyof typeof YASUO_GAME_AUDIO;
const voiceChances: Partial<Record<YasuoGameCue, number>> = {
  attackVoice: .12, attackGrunt: .5, q1Voice: .5, wVoice: .75, eVoice: .5,
};
export const yasuoVoiceChance = (cue: YasuoGameCue) => voiceChances[cue] ?? 1;

export function yasuoImpactCue(
  label: string, hitType: 'basic' | 'skill' | 'echo', crit: boolean, material: 'flesh' | 'stone' | 'metal',
): YasuoGameCue | undefined {
  if (hitType === 'basic') return crit ? 'critHit' : material === 'flesh' ? 'basicFlesh' : material === 'metal' ? 'basicMetal' : 'basicStone';
  if (label.startsWith('EQ')) return 'eqHit';
  if (label.startsWith('Q3')) return 'q3Hit';
  if (label === 'E Lướt') return 'eHit';
  if (label.startsWith('Q')) return 'qHit';
}

export function createYasuoMoveAudio() {
  return { next: 1.1, moving: 0, idle: 0, hasMoved: false, hasIdled: false };
}

export function advanceYasuoMoveAudio(state: ReturnType<typeof createYasuoMoveAudio>, dt: number,
  moving: boolean, busy: boolean): 'move' | 'idle' | undefined {
  state.next = Math.max(0, state.next - dt);
  if (busy) {
    state.moving = state.idle = 0;
    return;
  }
  if (moving) {
    state.moving += dt;
    state.idle = 0;
    state.hasMoved = true;
    state.hasIdled = false;
    if (state.next <= 0 && state.moving >= .65) { state.next = 15; return 'move'; }
  } else {
    state.moving = 0;
    state.idle += dt;
    if (state.hasMoved && !state.hasIdled && state.idle >= 6) { state.hasIdled = true; return 'idle'; }
  }
}
