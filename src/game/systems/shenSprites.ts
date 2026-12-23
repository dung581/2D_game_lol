export type ShenAnimation = 'idle' | 'move' | 'jump' | 'attack' | 'skill' | 'hit';
export type ShenPose = { kind: ShenAnimation; frame?: number; progress?: number; speed?: number };

export const SHEN_HURT_DURATION = 0.36;
export const SHEN_LANDING_DURATION = 0.09;
export const SHEN_RUN_CYCLE_DISTANCE = 98;

export function advanceShenRunDistance(distance: number, travelled: number): number {
  return (distance + Math.abs(travelled)) % SHEN_RUN_CYCLE_DISTANCE;
}

const ROOT = '/assets/ionia-allies/shen';
export const SHEN_RUN_LEGS_SRC = `${ROOT}/run-legs.png`;
const SHEN_RUN_LEGS_COUNT = 6;
const SHEN_AIRBORNE_HIP_Y = [315, 282, 189, 156, 260, 319] as const;
function sheet(name: string, height: number, bodyHeight: number, fps: number, footY: readonly number[], anchorX: readonly number[]) {
  return { src: `${ROOT}/${name}`, height, bodyHeight, fps, footY, anchorX };
}

export const SHEN_SHEETS: Record<ShenAnimation, ReturnType<typeof sheet>> = {
  idle: sheet('idle.webp', 310, 288, 7, [301, 301, 301, 301, 301, 301], [199, 199, 199, 199, 199, 199]),
  // Push/contact, passing pose, opposite-foot contact, opposite passing pose.
  move: sheet('run.webp', 535, 494, 11, [520, 520, 520, 520], [254, 256, 255, 256]),
  jump: sheet('jump.webp', 438, 290, 12, [427, 424, 351, 266, 421, 429], [189, 186, 185, 187, 186, 188]),
  attack: sheet('attack.png', 326, 271, 15, [317, 317, 317, 317, 316, 316], [195, 195, 195, 175, 177, 195]),
  skill: sheet('skill.png', 273, 253, 14, [264, 263, 264, 264, 263, 264], [193, 192, 193, 192, 193, 193]),
  hit: sheet('hit.webp', 313, 289, 17, [304, 304, 304, 304, 304, 304], [189, 190, 186, 192, 192, 192]),
};

export function getShenFrame(pose: ShenPose, time: number, width = 2048) {
  const spec = SHEN_SHEETS[pose.kind];
  const count = spec.footY.length;
  const current = pose.frame ?? (pose.progress !== undefined
    ? Math.floor(pose.progress * count)
    : Math.floor(Math.max(0, time) * spec.fps) % count);
  const index = Math.max(0, Math.min(count - 1, current));
  const sx = Math.round(index * width / count);
  const sw = Math.round((index + 1) * width / count) - sx;
  return { index, sx, sw, anchorX: spec.anchorX[index], footY: spec.footY[index] };
}

// Keep the hand seal, mask and trailing arm identical for both strides.
export function getShenRunLayers(pose: ShenPose, time: number, torsoWidth = 2048, legsWidth?: number) {
  const torso = getShenFrame({ kind: 'move', frame: 2 }, 0, torsoWidth);
  if (!legsWidth) return { torso, legs: getShenFrame(pose, time, torsoWidth) };
  const n = SHEN_RUN_LEGS_COUNT;
  const current = pose.frame ?? (pose.progress === undefined
    ? Math.floor(Math.max(0, time) * 14) % n
    : Math.floor(pose.progress * n));
  const index = Math.max(0, Math.min(n - 1, current));
  const sx = Math.round(index * legsWidth / n);
  const sw = Math.round((index + 1) * legsWidth / n) - sx;
  return { torso, legs: { index, sx, sw, footY: 520 } };
}

export function getShenAirborneAnchor(
  frame: ReturnType<typeof getShenFrame>, scale: number, clearance: number,
): number {
  // Use the belt as the stable reference; the game supplies the real jump arc.
  const hipY = SHEN_AIRBORNE_HIP_Y[frame.index];
  const pelvisAnchor = hipY + 110;
  const toeLimit = frame.footY - Math.max(0, clearance) / scale;
  return Math.max(pelvisAnchor, toeLimit);
}

export function selectShenPose(
  p: { onGround: boolean; vx: number; vy: number; hitFlashTimer: number },
  state?: { actionTimer: number; actionDuration: number; actionKind: string; hurtAnimTimer: number; shenLandingTimer?: number; shenRunDistance?: number },
): ShenPose {
  if (state && state.hurtAnimTimer > 0) return { kind: 'hit', progress: 1 - state.hurtAnimTimer / SHEN_HURT_DURATION };
  if (!state && p.hitFlashTimer > 0) return { kind: 'hit', progress: 1 - p.hitFlashTimer / 0.2 };
  if (state && state.actionTimer > 0 && state.actionKind !== 'none') {
    return { kind: state.actionKind === 'basic' ? 'attack' : 'skill',
      progress: 1 - state.actionTimer / Math.max(0.01, state.actionDuration) };
  }
  if (!p.onGround) return { kind: 'jump', frame: p.vy < -510 ? 0 : p.vy < -280 ? 1 : p.vy < -70 ? 2 : p.vy < 135 ? 3 : 4 };
  if ((state?.shenLandingTimer ?? 0) > 0) return { kind: 'jump', frame: 5 };
  if (Math.abs(p.vx) <= 15) return { kind: 'idle' };
  return state?.shenRunDistance === undefined ? { kind: 'move', speed: Math.abs(p.vx) }
    : { kind: 'move', speed: Math.abs(p.vx), progress: state.shenRunDistance / SHEN_RUN_CYCLE_DISTANCE };
}
