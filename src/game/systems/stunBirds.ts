import type { EnemyEntity } from '../types';

export const STUN_BIRDS_SRC = '/assets/effects/stun-birds.webp';
const CELL = 256;
const COLUMNS = 4;
const FRAME_COUNT = 8;
export const STUN_ICON = '/assets/icons/lol-stun.png';
export const AIRBORNE_ICON = '/assets/icons/lol-airborne.png';

type ControlledEnemy = Pick<EnemyEntity, 'dead' | 'stunTimer' | 'stunnedUntilLanding' | 'airborneTimer'>;
export function enemyControlStatus(enemy: ControlledEnemy): 'stun' | 'airborne' | undefined {
  if (enemy.dead) return;
  if ((enemy.stunTimer ?? 0) > 0 || enemy.stunnedUntilLanding) return 'stun';
  if (enemy.airborneTimer > 0) return 'airborne';
}


export function stunBirdFrame(time: number): number {
  return Math.floor(Math.max(0, time) * 10) % FRAME_COUNT;
}

export function enemyControlLabelLayout(enemy: Pick<EnemyEntity, 'y' | 'w' | 'h'>) {
  const size = Math.max(42, Math.min(78, enemy.w * .90));
  const head = enemy.y + enemy.h - Math.max(enemy.h, 72);
  const birdTop = head - size - 3;
  const textSize = Math.max(11, Math.min(15, Math.round(size * .25)));
  return { size, birdTop, textSize, iconSize: textSize + 5, labelY: birdTop - 3 };
}

export function drawEnemyControl(
  ctx: CanvasRenderingContext2D, enemy: ControlledEnemy & Pick<EnemyEntity, 'x' | 'y' | 'w' | 'h'>, time: number,
  images: { birds?: CanvasImageSource | null; stun?: CanvasImageSource | null; airborne?: CanvasImageSource | null },
): void {
  const status = enemyControlStatus(enemy);
  if (!status) return;

  const i = stunBirdFrame(time);
  const { size, birdTop, textSize, iconSize, labelY: y } = enemyControlLabelLayout(enemy);
  const x = enemy.x + enemy.w / 2;
  if (images.birds) ctx.drawImage(images.birds, i % COLUMNS * CELL, Math.floor(i / COLUMNS) * CELL,
    CELL, CELL, x - size / 2, birdTop, size, size);

  const label = status === 'stun' ? 'CHOÁNG' : 'HẤT TUNG';
  const icon = images[status];
  const gap = 4;
  ctx.save();
  ctx.font = `700 ${textSize}px "Beaufort for LoL", Georgia, serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#211409';
  ctx.fillStyle = status === 'stun' ? '#fde68a' : '#99f6e4';
  const xLeft = x - (ctx.measureText(label).width + (icon ? iconSize + gap : 0)) / 2;
  const textX = icon ? xLeft + iconSize + gap : xLeft;
  if (icon) ctx.drawImage(icon, xLeft, y - iconSize / 2, iconSize, iconSize);
  ctx.strokeText(label, textX, y);
  ctx.fillText(label, textX, y);
  ctx.restore();
}
