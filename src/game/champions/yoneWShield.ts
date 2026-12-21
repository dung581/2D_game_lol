import { YONE_ASSETS } from '../yone';

export const YONE_W_SHIELD_SRC = `${YONE_ASSETS}/w-shield.webp`;
const CELL = 400;
const COLUMNS = 3;
export const YONE_W_SHIELD_DURATION = 2;
const ROTATION_SPEED = Math.PI * .95;

export function sampleYoneWShield(shield: number, remaining: number) {
  if (!(shield > 0 && remaining > 0 && remaining <= YONE_W_SHIELD_DURATION + 1e-6)) return null;
  const elapsed = Math.max(0, YONE_W_SHIELD_DURATION - remaining);
  const rotation = elapsed * ROTATION_SPEED;
  if (elapsed < .075) return { frame: 0, alpha: .76, scale: .92, rotation };
  if (elapsed < .15) return { frame: 1, alpha: .84, scale: .98, rotation };
  if (elapsed < .22) return { frame: 2, alpha: .87, scale: 1, rotation };
  if (elapsed < .31) return { frame: 3, alpha: .88, scale: 1, rotation };
  if (remaining <= .18) return { frame: 5, alpha: .84 * remaining / .18, scale: 1, rotation };
  return { frame: 4, alpha: .84 + Math.sin(elapsed * 6) * .045, scale: 1, rotation };
}

export function drawYoneWShield(
  ctx: CanvasRenderingContext2D, sheet: CanvasImageSource, shield: number, remaining: number,
  x: number, foot: number,
): boolean {
  const sample = sampleYoneWShield(shield, remaining);
  if (!sample) return false;
  const size = 126 * sample.scale;
  ctx.save();
  ctx.globalAlpha *= sample.alpha;
  ctx.translate(x, foot - 44);
  ctx.rotate(sample.rotation);
  ctx.drawImage(sheet, (sample.frame % COLUMNS) * CELL, Math.floor(sample.frame / COLUMNS) * CELL,
    CELL, CELL, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}
