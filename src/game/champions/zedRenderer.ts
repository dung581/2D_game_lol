import { getCachedImage } from '../systems/imageCache';
import { ZED_SPRITE_SHEET_PACKED } from './zedAssets';
import type { ZedShadow, ZedState } from './zedCombat';

export interface ZedRenderPlayer {
  x: number;
  y: number;
  w: number;
  h: number;
  facing: 1 | -1;
  invulnTimer: number;
  vx?: number;
  vy?: number;
  onGround?: boolean;
  attackAnimTimer?: number;
  attackAnimKind?: string;
}

export type ZedAnimName = 'idle' | 'run' | 'jump' | 'basic';

let zedAnimState: { anim: ZedAnimName; startedAt: number } = { anim: 'idle', startedAt: 0 };

export function selectZedAnimFrame(
  p: ZedRenderPlayer,
  time: number,
): { anim: ZedAnimName; row: number; frameIndex: number } {
  const attacking = (p.attackAnimTimer ?? 0) > 0 &&
    ['basic', 'q1', 'e', 'w', 'r'].includes(p.attackAnimKind ?? '');

  if (attacking) {
    const animKind = p.attackAnimKind ?? '';
    const duration = animKind === 'basic' ? 0.26 : 0.24;
    const progress = 1 - Math.min(1, Math.max(0, (p.attackAnimTimer ?? 0) / duration));
    if (zedAnimState.anim !== 'basic') zedAnimState = { anim: 'basic', startedAt: time };
    if (animKind === 'basic') return { anim: 'basic', row: 2, frameIndex: Math.min(5, Math.floor(progress * 6)) };
    if (animKind === 'q1') return { anim: 'basic', row: 3, frameIndex: Math.min(5, Math.floor(progress * 6)) };
    return { anim: 'basic', row: 4, frameIndex: Math.min(5, Math.floor(progress * 6)) };
  }

  if (p.onGround === false) {
    if (zedAnimState.anim !== 'jump') zedAnimState = { anim: 'jump', startedAt: time };
    return { anim: 'jump', row: 1, frameIndex: 0 };
  }

  if (Math.abs(p.vx ?? 0) > 25) {
    if (zedAnimState.anim !== 'run') zedAnimState = { anim: 'run', startedAt: time };
    return { anim: 'run', row: 1, frameIndex: Math.floor((time - zedAnimState.startedAt) * 10) % 6 };
  }

  if (zedAnimState.anim !== 'idle') zedAnimState = { anim: 'idle', startedAt: time };
  if (zedAnimState.anim === 'idle') {
    return { anim: 'idle', row: 0, frameIndex: Math.floor((time - zedAnimState.startedAt) * 6) % 6 };
  }
  return { anim: 'idle', row: 0, frameIndex: 0 };
}

function drawZedBody(
  ctx: CanvasRenderingContext2D,
  p: ZedRenderPlayer,
  x: number,
  y: number,
  alpha: number,
  red: boolean,
  time: number,
  shadow: boolean,
): void {
  const sheet = getCachedImage(ZED_SPRITE_SHEET_PACKED);
  const { row, frameIndex } = selectZedAnimFrame(p, time);
  const frameCount = 6;
  const frameWidth = 180;
  const frameHeight = 180;
  const frame = Math.min(frameCount - 1, frameIndex);
  ctx.save();
  ctx.globalAlpha = alpha;
  const cx = x + p.w / 2;
  const footY = y + p.h;
  ctx.translate(cx, footY);
  ctx.scale(p.facing, 1);

  if (shadow) {
    ctx.save();
    ctx.globalAlpha *= 0.32;
    ctx.translate(p.facing * 8, 7);
    ctx.scale(1.12, 0.18);
    ctx.fillStyle = red ? '#fb334e' : '#7c3aed';
    ctx.beginPath();
    ctx.ellipse(0, 0, p.w * 0.82, p.h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (sheet) {
    // 180px source cells share one 50% scale for every Zed animation.
    const scale = 0.5;
    const drawH = frameHeight * scale;
    const drawW = frameWidth * scale;
    ctx.shadowColor = red ? '#fb334e' : '#7c3aed';
    ctx.shadowBlur = red ? 22 : 14;
    ctx.drawImage(
      sheet,
      frame * frameWidth,
      row * frameHeight,
      frameWidth,
      frameHeight,
      -drawW / 2,
      -drawH,
      drawW,
      drawH,
    );
  } else {
    ctx.fillStyle = red ? '#991b1b' : '#273244';
    ctx.beginPath();
    ctx.moveTo(-15, -5);
    ctx.lineTo(-12, -32);
    ctx.lineTo(-18, -59);
    ctx.lineTo(-12, -67);
    ctx.lineTo(0, -61);
    ctx.lineTo(12, -67);
    ctx.lineTo(18, -56);
    ctx.lineTo(13, -31);
    ctx.lineTo(17, -5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawZedShadow(
  ctx: CanvasRenderingContext2D,
  p: ZedRenderPlayer,
  shadow: ZedShadow,
  time: number,
): void {
  const alpha = Math.max(.18, .48 * shadow.life / shadow.maxLife);
  ctx.save();
  ctx.strokeStyle = shadow.kind === 'r' ? '#fb334e' : '#8b5cf6';
  ctx.lineWidth = 2;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(shadow.x, shadow.y + p.h * .4, 20 + Math.sin(time * 5) * 2, 0, Math.PI * 2);
  ctx.stroke();
  if (shadow.kind === 'r') {
    ctx.fillStyle = '#fb334e';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('R', shadow.x - 4, shadow.y - 29);
  }
  ctx.restore();
  drawZedBody(ctx, p, shadow.x - p.w / 2, shadow.y - p.h / 2, alpha, shadow.kind === 'r', time, false);
}

export function drawZed(
  ctx: CanvasRenderingContext2D,
  p: ZedRenderPlayer,
  zed: ZedState,
  time: number,
): void {
  for (const shadow of zed.shadows) drawZedShadow(ctx, p, shadow, time);
  if (!(p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0)) {
    drawZedBody(ctx, p, p.x, p.y, 1, false, time, true);
  }
}
