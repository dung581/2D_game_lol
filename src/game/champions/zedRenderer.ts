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

export const ZED_SHEET_FRAME_SIZE = 180;
export const ZED_SHADOW_ALPHA = 0.5;
export const ZED_SPRITE_UNIFORM_SCALE = 84 / 108;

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
    return { anim: 'idle', row: 0, frameIndex: Math.floor((time - zedAnimState.startedAt) * 8) % 6 };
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
  const frameWidth = ZED_SHEET_FRAME_SIZE;
  const frameHeight = ZED_SHEET_FRAME_SIZE;
  const frame = Math.min(frameCount - 1, frameIndex);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = false;
  const cx = x + p.w / 2;
  const footY = y + p.h;
  ctx.translate(cx, footY);
  ctx.scale(p.facing, 1);

  if (shadow) {
    ctx.save();
    ctx.globalAlpha *= ZED_SHADOW_ALPHA;
    ctx.translate(0, 1);
    ctx.fillStyle = '#4b5563';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (sheet) {
    // Run pose is the visual reference; every pose uses the same scale and foot pivot.
    const scale = ZED_SPRITE_UNIFORM_SCALE;
    const drawH = frameHeight * scale;
    const drawW = frameWidth * scale;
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
  const alpha = ZED_SHADOW_ALPHA;
  ctx.save();
  ctx.strokeStyle = '#374151';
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
