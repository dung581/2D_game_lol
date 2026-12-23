import { getCachedImage } from './imageCache';
import type { EnemyEntity } from '../types';

export const TARGET_RETICLE_SRC = '/assets/effects/target-reticle.webp';
const CELL = 400;
const INTRO = [0, 1, 2, 3] as const;
const HELD_FRAME = 5;
const INTRO_STEP = .06;
const TURN_SECONDS = 4.8;

export function targetReticleFrame(age: number): number {
  const t = Math.max(0, age);
  if (t < INTRO.length * INTRO_STEP) return INTRO[Math.floor(t / INTRO_STEP)];
  return HELD_FRAME;
}

/** Keep the four corners on one rotating layer after the lock flash. */
export function targetReticleAngle(age: number): number {
  const spinAge = Math.max(0, age - INTRO.length * INTRO_STEP);
  return (spinAge % TURN_SECONDS) / TURN_SECONDS * Math.PI * 2;
}

type Target = Pick<EnemyEntity, 'uid' | 'x' | 'y' | 'w' | 'h' | 'dead'>;
export function targetReticleSize(target: Pick<Target, 'w' | 'h'>): number {
  return Math.max(67, Math.min(128, Math.max(target.w, target.h) * 1.30));
}

const previousByCanvas = new WeakMap<CanvasRenderingContext2D, { uid: number; locked: boolean; since: number; last: number }>();

export function eraseTargetReticleHistory(ctx: CanvasRenderingContext2D): void {
  previousByCanvas.delete(ctx);
}

export function drawTargetReticle(ctx: CanvasRenderingContext2D, target: Target, time: number, locked: boolean): boolean {
  if (target.dead) { eraseTargetReticleHistory(ctx); return false; }
  const sheet = getCachedImage(TARGET_RETICLE_SRC);
  if (!sheet) return false;
  let previous = previousByCanvas.get(ctx);
  if (!previous || previous.uid !== target.uid || previous.locked !== locked || time < previous.last || time - previous.last > .55) {
    previous = { uid: target.uid, locked, since: time, last: time };
    previousByCanvas.set(ctx, previous);
  }
  previous.last = time;
  const age = time - previous.since;
  const frame = targetReticleFrame(age);
  const size = targetReticleSize(target) * (locked ? 1 : .92);
  const x = target.x + target.w / 2;
  const y = target.y + target.h * .46;
  ctx.save();
  ctx.globalAlpha *= locked ? .88 : .54;
  ctx.translate(x, y);
  ctx.rotate(targetReticleAngle(age));
  ctx.drawImage(sheet, frame % 3 * CELL, Math.floor(frame / 3) * CELL, CELL, CELL,
    -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}
