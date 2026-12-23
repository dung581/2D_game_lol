import type { EnemyEntity } from '../types';
import { SWEEPING_BLADE } from '../worldData';
import { getCachedImage } from './imageCache';
import { ireliaMarkAnchor, IRELIA_MARK_ICON_SIZE } from './ireliaMarkVisual';

export const YASUO_E_MARK_ICON = '/assets/aistudio/image_a2c359c0.png';
export const YASUO_E_MARK_SIZE = 18;

export function yasuoEMarkAnchor(enemy: EnemyEntity, bob = 0) {
  const head = ireliaMarkAnchor(enemy, bob);
  const both = (enemy.ireliaMarkTimer ?? 0) > 0;
  return { x: head.x + (both ? (IRELIA_MARK_ICON_SIZE + YASUO_E_MARK_SIZE) / 2 + 4 : 0), y: head.y };
}

// Clock starts at 12 o'clock and sweeps clockwise across the icon as the mark expires.
export function drawYasuoEMark(
  ctx: CanvasRenderingContext2D, enemy: EnemyEntity, bob = 0,
  image: CanvasImageSource | null = enemy.markedByETimer > 0 ? getCachedImage(YASUO_E_MARK_ICON) : null,
): void {
  if (enemy.dead || !(image && enemy.markedByETimer > 0)) return;
  const { x, y } = yasuoEMarkAnchor(enemy, bob);
  const radius = YASUO_E_MARK_SIZE / 2;
  const elapsed = 1 - Math.min(1, Math.max(0, enemy.markedByETimer / SWEEPING_BLADE.markDuration));
  const start = -Math.PI / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, x-radius, y-radius, radius*2, radius*2);
  if (elapsed > 0) {
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.arc(x,y,radius,start,start+elapsed*2*Math.PI);
    ctx.closePath();
    ctx.fillStyle = 'rgba(4, 9, 18, .76)';
    ctx.fill();
  }
  ctx.restore();
}
