import type { EnemyEntity } from '../types';
import { getCachedImage } from './imageCache';
import { enemyControlLabelLayout, enemyControlStatus } from './stunBirds';
import { enemySkillChannel, skillChannelAnchor } from './skillChannel';
import { targetReticleSize } from './targetReticle';

export const IRELIA_MARK_ICON = '/assets/irelia/icons/mark.webp';
export const IRELIA_MARK_ICON_SIZE = 26;

export function ireliaMarkAnchor(enemy: EnemyEntity, bob = 0) {
  const x = enemy.x + enemy.w / 2;
  const tops = [
    enemy.y + bob - 55, // name, HP and the aggro glyph / head line
    enemy.y + enemy.h * .46 - targetReticleSize(enemy) * Math.SQRT1_2,
  ];
  const control = enemyControlStatus(enemy);
  if (control) {
    const layout = enemyControlLabelLayout(enemy);
    tops.push(layout.labelY - layout.iconSize / 2 - 2);
  }
  if (enemy.bot && (enemy.airborneTimer > 0 || enemy.stunnedUntilLanding)) tops.push(enemy.y - 69);
  if (enemySkillChannel(enemy)) tops.push(skillChannelAnchor(enemy).y - 8);
  const y = Math.min(...tops) - 5 - IRELIA_MARK_ICON_SIZE / 2;
  return { x, y };
}

export function drawIreliaMark(
  ctx: CanvasRenderingContext2D, enemy: EnemyEntity, bob = 0,
  image: CanvasImageSource | null = (enemy.ireliaMarkTimer ?? 0) > 0 ? getCachedImage(IRELIA_MARK_ICON) : null,
): void {
  if (enemy.dead || !(image && (enemy.ireliaMarkTimer ?? 0) > 0)) return;
  const { x, y } = ireliaMarkAnchor(enemy, bob);
  const size = IRELIA_MARK_ICON_SIZE;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
  ctx.restore();
}


export function drawIreliaMarkOnPlayer(
  ctx: CanvasRenderingContext2D, player: {x: number; y: number; w: number; h: number; hp: number},
  enemies: readonly EnemyEntity[], surfaceOffset = 0,
): void {
  if (player.hp <= 0 || !enemies.some(e => !e.dead && e.hp > 0 && e.bot?.champion === 'irelia' && (e.bot.ionian?.marked ?? 0) > 0)) return;
  const icon = getCachedImage(IRELIA_MARK_ICON);
  if (!icon) return;
  const size = IRELIA_MARK_ICON_SIZE;
  const anchor = skillChannelAnchor(player, surfaceOffset);
  // Reserve the layer above an active channel and the Yone spirit marker.
  const y = Math.min(anchor.y - 17 - size, player.y + surfaceOffset - 64 - size);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(icon, anchor.x - size / 2, y, size, size);
  ctx.restore();
}
