import { drawIreliaGlowingBlade } from './ireliaBlades';
import type { Projectile, SlashArcEffect } from '../types';

export const IRELIA_R_WALL_SECONDS = 2;
const HIT_SLOW_SECONDS = .5;
const HIT_MOVE_SCALE = .10;
const WALL_MOVE_SCALE = .50;
const WALL_TIP_X = 145;
const WALL_FRONT_START_X = -132;
const WALL_BACK_START_X = -107;
const WALL_OPEN_X = (WALL_FRONT_START_X + WALL_BACK_START_X) / 2;
const WALL_FOOT_TOLERANCE = 24;
export const IRELIA_R_BLADE_LAYOUT = [
  { id: 0, x: -3, y: -18 }, { id: 1, x: 4, y: -6 },
  { id: 2, x: 4, y: 6 }, { id: 3, x: -3, y: 18 },
] as const;
const WALL_VOLLEY_TRAVEL_PX = 414.4;
export const IRELIA_R_FLIGHT_SPEED = 720;
export const IRELIA_R_FLIGHT_SECONDS = WALL_VOLLEY_TRAVEL_PX / IRELIA_R_FLIGHT_SPEED;
export const IRELIA_R_PLAYER_WINDUP = .12;

export interface IreliaRVolleyVisual {
  facing: 1 | -1;
  wallPlaced: boolean;
}

export function newIreliaRVolleyVisual(facing: 1 | -1): IreliaRVolleyVisual {
  return { facing, wallPlaced: false };
}

export function placeIreliaRVisual(
  effects: SlashArcEffect[], volley: IreliaRVolleyVisual | undefined,
  target: { x: number; y: number; w: number; h: number }, contact?: { x: number; y: number },
  hostile = false, hitTarget: object = target,
) {
  if (!volley || volley.wallPlaced) return;
  volley.wallPlaced = true;
  const x = contact ? Math.max(target.x, Math.min(target.x + target.w, contact.x)) : target.x + target.w / 2;
  const y = target.y + target.h;
  const impactY = contact ? Math.max(target.y, Math.min(y, contact.y)) : target.y + target.h / 2;
  effects.push({
    kind: 'irelia_r_wall', x, y, ireliaRImpactY: impactY,
    ireliaRSlow: { hostile, hitTarget },
    life: IRELIA_R_WALL_SECONDS, maxLife: IRELIA_R_WALL_SECONDS, facing: volley.facing, color: '#96afff', radius: 150, angle: 0,
  });
}

/** The virtual depth of the U is art: gameplay uses its projection along the 2D lane. */
export function getIreliaRMoveScale(
  effects: readonly SlashArcEffect[], unit: object, centerX: number, footY: number, hostile: boolean,
): number {
  let scale = 1;
  for (const wall of effects) {
    const slow = wall.ireliaRSlow;
    if (wall.kind !== 'irelia_r_wall' || !slow || slow.hostile !== hostile || wall.life <= 0) continue;
    // Direct-hit slow survives leaving the zone; use the strongest slow, never multiply.
    if (slow.hitTarget === unit && wall.maxLife - wall.life < HIT_SLOW_SECONDS - 1e-8) return HIT_MOVE_SCALE;
    const x = (centerX - wall.x) * wall.facing;
    if (x >= WALL_OPEN_X && x <= WALL_TIP_X && Math.abs(footY - wall.y) <= WALL_FOOT_TOLERANCE) {
      scale = WALL_MOVE_SCALE;
    }
  }
  return scale;
}

/** U-shape projected onto the floor: open toward the caster, tip away. */
export function sampleIreliaRWall(layer: 'back' | 'front') {
  const front = layer === 'front';
  const count = front ? 12 : 11;
  const points = Array.from({length: count}, (_, i) => {
    const t = i / 11;
    const bend = t ** 6;
    const startX = front ? WALL_FRONT_START_X : WALL_BACK_START_X;
    const x = startX + (WALL_TIP_X - startX) * t;
    const y = front ? 15 - bend * 26 : -28 + bend * 17;
    return { x, y, height: (front ? 34 : 20) - bend * 3, t };
  });
  // Back beam closes at the tip, but the front row owns the blade there.
  const tip = { x:WALL_TIP_X, y:-11, height:31, t:1 };
  return { points, path: front ? points : [...points, tip] };
}

export function drawIreliaRProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.vy, p.vx));
  const trail = ctx.createLinearGradient(-61, 0, 13, 0);
  trail.addColorStop(0, 'rgba(115,110,255,0)');
  trail.addColorStop(.66, 'rgba(143,162,255,.65)');
  trail.addColorStop(1, '#f1f5ff');
  ctx.fillStyle = trail;
  ctx.beginPath(); ctx.moveTo(-61, 0); ctx.quadraticCurveTo(-16, -5, 11, -1);
  ctx.lineTo(18, 0); ctx.quadraticCurveTo(-8, 4, -61, 0); ctx.fill();
  drawIreliaGlowingBlade(ctx, p.ireliaRBladeId ?? 3, 0, 0, 31, 0);
  ctx.restore();
}

export function drawIreliaRWall(ctx: CanvasRenderingContext2D, wall: SlashArcEffect, layer: 'back' | 'front', offset = 0) {
  const age = wall.maxLife - wall.life;
  const fade = Math.min(1, Math.max(0, wall.life / .32));
  const front = layer === 'front';
  const { points, path } = sampleIreliaRWall(layer);
  const pulse = .94 + .06 * Math.cos(age * 13);
  const impact = (wall.ireliaRImpactY ?? wall.y - 26) - wall.y;
  const spread = Math.min(1, Math.max(0, age / .24));
  const grow = 1 - (1 - spread) ** 2;
  const fanPoint = (x: number, y: number, t: number) => {
    const local = Math.max(0, Math.min(1, (age - (1 - t) * .033) / .208));
    const p = 1 - (1 - local) ** 2;
    return { x:x*p, y:impact+(y-impact)*p + Math.sin(Math.PI*p)*-20, p };
  };
  ctx.save();
  ctx.translate(wall.x, wall.y + offset);
  ctx.scale(wall.facing, 1);
  ctx.globalAlpha *= fade * (front ? 1 : .70) * pulse;
  // The thin light ridge lies in the ground plane, below each standing blade.
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (front && age < .19) {
    const flash = 1 - age / .19;
    ctx.save();
    ctx.globalAlpha *= flash;
    const bloom = ctx.createRadialGradient(0, impact, 1, 0, impact, 19 + age * 153);
    bloom.addColorStop(0, '#f8fbff');
    bloom.addColorStop(.26,'rgba(198,180,255,.68)');
    bloom.addColorStop(1,'rgba(136,127,252,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(-52,impact-52,104,104);
    ctx.strokeStyle = '#d2d5ff';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI * .2 + .13, length = 8 + age * (90 + (i % 3) * 23);
      ctx.beginPath(); ctx.moveTo(Math.cos(angle)*4, impact+Math.sin(angle)*4);
      ctx.lineTo(Math.cos(angle)*length, impact+Math.sin(angle)*length); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.strokeStyle = front ? '#c7d6ff' : '#a7aeff';
  ctx.shadowColor = '#8194ff';
  ctx.shadowBlur = front ? 10 : 6;
  ctx.lineWidth = front ? 1.6 : 1.0;
  ctx.save();
  ctx.globalAlpha *= grow ** 1.4;
  ctx.beginPath();
  path.forEach((point, i) => {
    const f = fanPoint(point.x,point.y,point.t);
    if (i === 0) ctx.moveTo(f.x, f.y);
    else ctx.lineTo(f.x, f.y);
  });
  ctx.stroke();
  ctx.restore();
  ctx.shadowBlur = 0;
  for (const { x:destX, y:destY, height, t } of points) {
    const { x, y, p } = fanPoint(destX, destY, t);
    const pop = Math.min(1, p * 1.75);
    if (pop === 0) continue;
    const reach = height * (.48 + .52 * pop);
    ctx.save();
    ctx.globalAlpha *= pop;
    const base = ctx.createRadialGradient(x, y, 0, x, y, front ? 11 : 7);
    base.addColorStop(0,'rgba(203,235,255,.86)');
    base.addColorStop(1,'rgba(117,126,255,0)');
    ctx.fillStyle = base;
    ctx.fillRect(x-12,y-4,24,8);
    drawIreliaGlowingBlade(ctx, 3, x + reach * .15, y - reach * .48, reach, -1.31);
    ctx.restore();
  }
  ctx.restore();
}
