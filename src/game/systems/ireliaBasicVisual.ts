import { IRELIA_BLADE_AXES, type ireliaBladePoses } from './ireliaBlades';

export type IreliaBasicSwing = 'down' | 'up';
type Aim = { x: number; y: number };
export interface IreliaBasicVisual {
  startedAt: number;
  swing: IreliaBasicSwing;
  facing: 1 | -1;
  aim: Aim;
  hit: boolean;
}

export const IRELIA_BASIC_VISUAL_DURATION = .30;
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function recordIreliaBasicVisual(
  state: { ireliaNextBasic?: IreliaBasicSwing; ireliaBasicVisual?: IreliaBasicVisual },
  startedAt: number, facing: 1 | -1, aim: Aim, hit: boolean,
) {
  const swing = state.ireliaNextBasic ?? 'down';
  state.ireliaBasicVisual = { startedAt, swing, facing, aim, hit };
  state.ireliaNextBasic = swing === 'down' ? 'up' : 'down';
}

export function sampleIreliaBasicVisual(attack: IreliaBasicVisual, time: number) {
  const p = (time - attack.startedAt) / IRELIA_BASIC_VISUAL_DURATION;
  if (p < 0 || p >= 1) return undefined;
  const horizontal = attack.swing === 'down';
  const direction = attack.swing === 'down' ? 1 : -1;
  const start = attack.swing === 'down' ? -1.06 : .98;
  const end = attack.swing === 'down' ? .84 : -.88;
  const sweep = ease(clamp((p - .26) / .40));
  const release = ease(clamp((p - .66) / .34));
  const ready = ease(clamp(p / .26));
  const arm = p < .26 ? start * ready : mix(start, end, sweep) * (1 - release);
  return {
    p, arm, direction, horizontal, facing: attack.facing, sweep,
    spread: ready * (1 - release),
    trail: ease(clamp((p - .26) / .18)) * (1 - ease(clamp((p - .62) / .32))),
    hitFlash: attack.hit ? ease(clamp((p - .46) / .09)) * (1 - ease(clamp((p - .56) / .34))) : 0,
  };
}

export type IreliaBasicPose = NonNullable<ReturnType<typeof sampleIreliaBasicVisual>>;

export function ireliaBasicBladeFormation(
  normal: ReturnType<typeof ireliaBladePoses>, pose: IreliaBasicPose, aimX: number, aimY: number,
) {
  return normal.map((blade, i) => {
    const cursor = ease(clamp((pose.p - .25 - i * .025) / .36));
    const theta = mix(-.91, .98, cursor);
    const row = (i - 1.5) * .126;
    const x = aimX + (pose.horizontal ? mix(-.4, .43, cursor) : .24 * Math.cos(theta)) + row;
    const y = aimY + pose.direction * ((pose.horizontal ? .18 : .55) * Math.sin(theta) + row * .52);
    const target = pose.direction * ((i - 1.5) * .11 + mix(.72, 1.18, cursor)) - IRELIA_BLADE_AXES[i];
    const delta = Math.atan2(Math.sin(target - blade.turn), Math.cos(target - blade.turn));
    return {
      ...blade,
      x: mix(blade.x, x, pose.spread), y: mix(blade.y, y, pose.spread),
      scale: mix(blade.scale, .98, pose.spread),
      turn: blade.turn + delta * pose.spread,
      front: pose.spread > .32 ? i !== 0 : blade.front,
    };
  });
}

export function drawIreliaBasicArc(
  ctx: CanvasRenderingContext2D, pose: IreliaBasicPose, x: number, y: number, size: number,
) {
  if (pose.trail < .025) return;
  const d = pose.direction;
  const w = size * .38, h = size * .53;
  const end = mix(-h, h, pose.sweep);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pose.facing, d);
  if (pose.horizontal) { ctx.rotate(-Math.PI / 2); ctx.scale(.37, 1); }
  ctx.globalAlpha *= pose.trail;
  const edge = ctx.createLinearGradient(0, -h, 0, h);
  edge.addColorStop(0, 'rgba(239,102,153,0)');
  edge.addColorStop(.43, 'rgba(245,133,163,.45)');
  edge.addColorStop(.82, 'rgba(255,216,221,.82)');
  edge.addColorStop(1, '#fff9e9');
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(-w * .38, Math.max(-h, end - h * .8));
  ctx.quadraticCurveTo(w * .72, end - h * .36, w * .17, end); ctx.stroke();
  ctx.globalAlpha *= .58;
  ctx.lineWidth = 1.15;
  ctx.beginPath(); ctx.moveTo(-w * .61, Math.max(-h, end - h * .58));
  ctx.quadraticCurveTo(w * .43, end - h * .2, -w * .05, end + h * .10); ctx.stroke();
  ctx.restore();

  if (pose.hitFlash > .025) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pose.facing, d);
    ctx.globalAlpha *= pose.hitFlash;
    ctx.strokeStyle = '#fff5e4';
    ctx.lineWidth = 1.5;
    for (const [dx, dy] of [[11, 12], [15, 3], [4, -8], [-9, 9]]) {
      ctx.beginPath(); ctx.moveTo(dx * .22, dy * .22); ctx.lineTo(dx, dy); ctx.stroke();
    }
    ctx.restore();
  }
}
