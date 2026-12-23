import { drawIreliaECutSprite, getIreliaECutImage, sampleIreliaETrace } from './ireliaECutVisual';
import { drawIreliaBlades, ireliaBladeVerticalSpan } from './ireliaBlades';
import {
  drawIreliaWShadow, IRELIA_W_AFTERIMAGE_ALPHA, IRELIA_W_BLADE_LENGTH, IRELIA_W_ORBIT_CENTER_Y, IRELIA_W_ORBIT_SECONDS,
  ireliaWBladeAfterimage, ireliaWBladeOrbit, ireliaWShadowSegments,
} from './ireliaWOrbit';

export const IRELIA_E_RECAST_SECONDS = 2;
export const IRELIA_E_HALF_RANGE = 200;
export const IRELIA_E_SECOND_RANGE = 170;
export const IRELIA_E_HALF_WIDTH = 16;
export const IRELIA_E_STUN_SECONDS = 1;
export const IRELIA_E_CUT_DELAY_SECONDS = .10;
const IRELIA_E_CENTER_SPIN_SECONDS = .8;
const IRELIA_E_CENTER_BLADE_ID = 3;
const IRELIA_E_CENTER_BLADE_SCALE = 1.35;

export function ireliaEParallelTraces(cut: IreliaECut, size: number): readonly [IreliaECut, IreliaECut] {
  const turn = ireliaWBladeOrbit(0)[IRELIA_E_CENTER_BLADE_ID].turn;
  const { top, bottom } = ireliaBladeVerticalSpan(IRELIA_E_CENTER_BLADE_ID, size, IRELIA_E_CENTER_BLADE_SCALE, turn, IRELIA_W_BLADE_LENGTH);
  const dx = cut.x2 - cut.x1, dy = cut.y2 - cut.y1;
  const length = Math.hypot(dx, dy);
  // Orient the normal towards the upper side for either travel direction.
  // A nearly vertical segment still shows two separate lines instead of overlap.
  const side = dx < 0 || (dx === 0 && dy > 0) ? -1 : 1;
  const nx = length ? -dy / length * side : 0;
  const ny = length ? dx / length * side : 1;
  return [
    { ...cut, x1: cut.x1 + nx * top, y1: cut.y1 + ny * top, x2: cut.x2 + nx * top, y2: cut.y2 + ny * top },
    { x1: cut.x2 + nx * bottom, y1: cut.y2 + ny * bottom,
      x2: cut.x1 + nx * bottom, y2: cut.y1 + ny * bottom, at: cut.at },
  ];
}
const IRELIA_E_OUTER_ORBIT_SCALE = .49;

export type IreliaEPlacement = { x1: number; y1: number; remaining: number };
export type IreliaECut = { x1: number; y1: number; x2: number; y2: number; at: number };

export function placeIreliaE(x: number, y: number, facing: 1 | -1): IreliaEPlacement {
  return { x1: x + facing * IRELIA_E_HALF_RANGE, y1: y, remaining: IRELIA_E_RECAST_SECONDS };
}
export function endIreliaE(first: IreliaEPlacement, x: number, y: number, facing: 1 | -1, at: number): IreliaECut {
  return { x1: first.x1, y1: first.y1, x2: x + facing * IRELIA_E_SECOND_RANGE, y2: y, at };
}
export function ireliaELineBounds({x1,x2,y1,y2}: IreliaECut) {
  const pad = IRELIA_E_HALF_WIDTH;
  return {left: Math.min(x1,x2)-pad, right: Math.max(x1,x2)+pad, top: Math.min(y1,y2)-pad, bottom: Math.max(y1,y2)+pad};
}

/** Clip the finite cut segment against the target's hitbox expanded by the blade width. */
export function ireliaECutHits(cut: IreliaECut, target: { x: number; y: number; w: number; h: number }): boolean {
  let near = 0, far = 1;
  const pad = IRELIA_E_HALF_WIDTH;
  for (const [start, end, min, max] of [
    [cut.x1, cut.x2, target.x - pad, target.x + target.w + pad],
    [cut.y1, cut.y2, target.y - pad, target.y + target.h + pad],
  ]) {
    if (start === end) {
      if (start < min || start > max) return false;
      continue;
    }
    const a = (min - start) / (end - start), b = (max - start) / (end - start);
    near = Math.max(near, Math.min(a,b));
    far = Math.min(far, Math.max(a,b));
    if (near > far) return false;
  }
  return true;
}

function tightenEOrbit<T extends { x: number; y: number }>(pose: T): T {
  return { ...pose, x: pose.x * IRELIA_E_OUTER_ORBIT_SCALE,
    y: IRELIA_W_ORBIT_CENTER_Y + (pose.y - IRELIA_W_ORBIT_CENTER_Y) * IRELIA_E_OUTER_ORBIT_SCALE };
}

/** Rendering poses only; the E endpoints and cut hitbox remain unchanged. */
export function ireliaEBladeOrbit(time: number) {
  const progress = (time % IRELIA_W_ORBIT_SECONDS) / IRELIA_W_ORBIT_SECONDS;
  const phase = (time % IRELIA_E_CENTER_SPIN_SECONDS) / IRELIA_E_CENTER_SPIN_SECONDS * 2 * Math.PI;
  // Keep the inner blade upright just like the W blades. Its own vertical axis stays at E's endpoint.
  const small = ireliaWBladeOrbit(progress).map(tightenEOrbit);
  const center = {
    id: IRELIA_E_CENTER_BLADE_ID, x: 0, y: IRELIA_W_ORBIT_CENTER_Y, front: true,
    scale: IRELIA_E_CENTER_BLADE_SCALE, heading: phase, turn: small[IRELIA_E_CENTER_BLADE_ID].turn,
    yawProfileX: Math.cos(phase),
  };
  return { small, center, progress };
}

export function drawIreliaE(ctx: CanvasRenderingContext2D, time: number, size: number, placement?: IreliaEPlacement, cut?: IreliaECut, pending = false): void {
  const slashImage = getIreliaECutImage();
  if (!placement && !cut) return;
  const { small, center, progress: orbitProgress } = ireliaEBladeOrbit(time);
  const afterimage = ireliaWBladeAfterimage(orbitProgress).map(tightenEOrbit);
  const trail = ireliaWShadowSegments(orbitProgress).map(segment => ({
    ...segment, head: tightenEOrbit(segment.head), tail: tightenEOrbit(segment.tail),
  }));
  function bladeGroup(x: number, y: number, alpha: number) {
    ctx.save();
    // E's endpoint is the waist of the W orbit, not the character's feet.
    ctx.translate(x, y - IRELIA_W_ORBIT_CENTER_Y * size);
    ctx.globalAlpha *= alpha;
    const drawLayer = (front: boolean) => {
      drawIreliaWShadow(ctx, trail, size, front);
      ctx.save();
      ctx.globalAlpha *= IRELIA_W_AFTERIMAGE_ALPHA;
      drawIreliaBlades(ctx, afterimage, size, front, IRELIA_W_BLADE_LENGTH);
      ctx.restore();
      drawIreliaBlades(ctx, small, size, front, IRELIA_W_BLADE_LENGTH);
    };
    drawLayer(false);
    ctx.save();
    ctx.translate(center.x * size, center.y * size);
    // Rotate around the blade's own vertical axis, not in the plane of the screen.
    ctx.scale(center.yawProfileX, 1);
    drawIreliaBlades(ctx, [{ ...center, x: 0, y: 0 }], size, true, IRELIA_W_BLADE_LENGTH);
    ctx.restore();
    drawLayer(true);
    ctx.restore();
  }

  if (placement?.remaining && placement.remaining > 0) {
    bladeGroup(placement.x1,placement.y1,Math.min(1,placement.remaining / .14));
  }
  if (!cut) return;
  const elapsed = time - cut.at;
  if (pending || elapsed < 0) {
    bladeGroup(cut.x1,cut.y1,1);
    bladeGroup(cut.x2,cut.y2,1);
    return;
  }
  const tracePhase = sampleIreliaETrace(elapsed);
  if (!tracePhase) return;
  const alpha = (1 - tracePhase.fade) ** 1.5;
  // Decorative opposite-moving edges. Damage still uses the original center segment.
  for (const trace of ireliaEParallelTraces(cut, size)) {
    if (slashImage) {
      drawIreliaECutSprite(ctx, slashImage, trace, tracePhase.spriteProgress, size, true, tracePhase.fraction);
    } else {
      // Keep both moving traces visible while the sprite sheet decodes.
      const advance = tracePhase.fraction;
      const edgeX = trace.x1 + (trace.x2 - trace.x1) * advance;
      const edgeY = trace.y1 + (trace.y2 - trace.y1) * advance;
      ctx.save();
      ctx.globalAlpha *= alpha;
      ctx.lineCap = 'round';
      for (const [width,color] of [[9,'#705c99'],[4,'#bfddff'],[1.4,'#fff0fc']] as const) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.beginPath();ctx.moveTo(trace.x1,trace.y1);ctx.lineTo(edgeX,edgeY);ctx.stroke();
      }
      ctx.restore();
    }
  }
  bladeGroup(cut.x1,cut.y1,alpha);
  bladeGroup(cut.x2,cut.y2,alpha);
}
