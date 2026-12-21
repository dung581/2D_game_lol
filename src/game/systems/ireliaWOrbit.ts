import { IRELIA_BLADE_AXES, type ireliaBladePoses } from './ireliaBlades';

const TURN = 2 * Math.PI;
const STEP = Math.PI / 2;
export const IRELIA_W_ORBIT_RADIUS = .56;
export const IRELIA_W_ORBIT_DEPTH = .16;
export const IRELIA_W_ORBIT_SECONDS = .5;
export const IRELIA_W_BLADE_LENGTH = 1.15;
export const IRELIA_W_AFTERIMAGE_ALPHA = .26;
const AFTERIMAGE_LAG = 1 / 18; // 20° behind the main blades.
export const IRELIA_W_ORBIT_CENTER_Y = -.48;

export function ireliaWOrbitProgress(actionKind: string, timer: number, duration: number, defeated: boolean, holdElapsed?: number, released = false): number | undefined {
  if (defeated || released) return undefined;
  if (holdElapsed !== undefined) return holdElapsed / IRELIA_W_ORBIT_SECONDS;
  return actionKind === 'w' && timer > 0 && duration > 0
    ? Math.max(0, duration - timer) / IRELIA_W_ORBIT_SECONDS : undefined;
}

export function ireliaWBladeOrbit(progress: number): ReturnType<typeof ireliaBladePoses> {
  return IRELIA_BLADE_AXES.map((axis, id) => {
    const angle = -Math.PI / 4 + id * STEP + TURN * progress;
    return {
      id, x: IRELIA_W_ORBIT_RADIUS * Math.cos(angle),
      y: IRELIA_W_ORBIT_CENTER_Y + IRELIA_W_ORBIT_DEPTH * Math.sin(angle),
      turn: -STEP - axis, scale: .82, front: Math.sin(angle) >= 0, heading: angle + STEP,
    };
  });
}

export function ireliaWBladeAfterimage(progress: number): ReturnType<typeof ireliaBladePoses> {
  return ireliaWBladeOrbit(progress - AFTERIMAGE_LAG);
}


// Short tapered sections preserve the front/back split at the torso even
// when a blade has already crossed to the other side.
export function ireliaWShadowSegments(progress: number) {
  const count = 9;
  const lag = .135;
  const poses = Array.from({ length: count + 1 }, (_, i) => ireliaWBladeOrbit(progress - i * lag / count));
  return poses.slice(0, -1).flatMap((blades, i) => blades.map((head, id) => {
    const tail = poses[i + 1][id];
    const strength = (1 - (i + .5) / count) ** 1.35;
    return { head, tail, front: Math.sin((head.heading + tail.heading) / 2 - STEP) >= 0, strength };
  }));
}

export function drawIreliaWShadow(ctx: CanvasRenderingContext2D, trail: ReturnType<typeof ireliaWShadowSegments>, size: number, front: boolean): void {
  ctx.save();
  const alpha = ctx.globalAlpha;
  ctx.strokeStyle = '#08060e';
  for (const blur of [true, false]) {
    ctx.lineCap = blur ? 'round' : 'butt';
    for (const {head, tail, front: inFront, strength} of trail) {
      if (inFront !== front) continue;
      ctx.globalAlpha = alpha * strength * (blur ? .095 : .30) * (front ? 1 : .7);
      ctx.lineWidth = size * (blur ? .12 : .075) * (.25 + .75 * strength);
      ctx.beginPath();
      ctx.moveTo(tail.x * size, tail.y * size);
      ctx.lineTo(head.x * size, head.y * size);
      ctx.stroke();
    }
  }
  ctx.restore();
}
