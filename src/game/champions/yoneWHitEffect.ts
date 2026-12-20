import type { SlashArcEffect } from '../types';
import { getCachedImage } from '../systems/imageCache';

export const YONE_W_HIT_SRC = '/assets/yone/w-hit.png';
export const YONE_W_HIT_LIFETIME = .30;
const FRAME_COUNT = 6;
const SHEET_WIDTH = 2048;
const SHEET_HEIGHT = 344;
type Body = NonNullable<SlashArcEffect['target']>;

export function preloadYoneWHitEffect() {
  if (typeof Image !== 'undefined') getCachedImage(YONE_W_HIT_SRC);
}

export function addYoneWHitEffect(effects: SlashArcEffect[], target: Body, facing: 1 | -1) {
  effects.push({
    x: target.x + target.w / 2, y: target.y + target.h / 2,
    facing, angle: 0, color: '', radius: 0,
    life: YONE_W_HIT_LIFETIME, maxLife: YONE_W_HIT_LIFETIME,
    kind: 'yone_w_hit', target,
  });
}

export function getYoneWHitFrame(life: number, maxLife = YONE_W_HIT_LIFETIME) {
  const n = Math.max(0, Math.min(FRAME_COUNT - 1, Math.floor((1 - life / maxLife) * FRAME_COUNT)));
  const sx = Math.floor(n * SHEET_WIDTH / FRAME_COUNT);
  return { sx, sy: 0, w: Math.floor((n + 1) * SHEET_WIDTH / FRAME_COUNT) - sx, h: SHEET_HEIGHT };
}

export function drawYoneWHitEffect(ctx: CanvasRenderingContext2D, effect: SlashArcEffect) {
  if (effect.life <= 0 || !effect.target) return;
  const sheet = getCachedImage(YONE_W_HIT_SRC);
  if (!sheet) return;
  const frame = getYoneWHitFrame(effect.life, effect.maxLife);
  const { x, y, w, h } = effect.target;
  const height = Math.max(76, Math.min(146, h * 1.15));
  const width = height * frame.w / frame.h;
  ctx.save();
  ctx.translate(x + w / 2, y + h * .46);
  ctx.scale(effect.facing, 1);
  ctx.drawImage(sheet, frame.sx, frame.sy, frame.w, frame.h, -width / 2, -height / 2, width, height);
  ctx.restore();
}
