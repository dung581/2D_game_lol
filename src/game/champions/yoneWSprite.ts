import { YONE_ASSETS, YONE_MOVES } from '../yone';

export const YONE_W_SPRITE_SRC = `${YONE_ASSETS}/w-diagonal.webp`;
export const YONE_W_CELL = { width: 512, height: 512, columns: 3 } as const;
// Per-cell outline registration: midpoint of the contacted feet and the last
// opaque sole row. Keep the source pixels intact; scale only when rendering.
const YONE_W_FOOT_PIVOTS = [[247, 462], [238, 462], [231, 462], [208, 456], [205, 455], [262, 456]] as const;
// Match the idle/run head size, not the longest sword/tip bounding box.
// The shared scale keeps the lower wind-up poses lower; the existing pivots
// keep the soles registered without per-frame zoom or stretching.
export const YONE_W_DISPLAY_SCALE = .57 * .42;
export const YONE_W_FRAME_COUNT = 6;

/**
 * The player and bot both map their W pose onto the original W duration.
 * Frame 3 starts at the existing combat strike; this changes no gameplay.
 */
export function getYoneWFrameIndex(elapsed: number, duration: number): number {
  const progress = duration > 0 && Number.isFinite(elapsed) ? Math.max(0, elapsed / duration) : 0;
  const strike = YONE_MOVES.w.strike.at / YONE_MOVES.w.duration;
  if (progress < strike) return progress < strike * .32 ? 0 : progress < strike * .79 ? 1 : 2;
  const followThrough = (progress - strike) / (1 - strike);
  return followThrough < .23 ? 3 : followThrough < .56 ? 4 : 5;
}

export function drawYoneWSprite(
  ctx: CanvasRenderingContext2D,
  sheet: CanvasImageSource,
  frame: number,
  x: number,
  foot: number,
  facing: 1 | -1,
): void {
  const { width, height, columns } = YONE_W_CELL;
  const [pivotX, pivotY] = YONE_W_FOOT_PIVOTS[frame];
  const sx = frame % columns * width;
  const sy = Math.floor(frame / columns) * height;
  ctx.save();
  ctx.translate(x, foot + 3);
  ctx.scale(facing * YONE_W_DISPLAY_SCALE, YONE_W_DISPLAY_SCALE);
  ctx.drawImage(sheet, sx, sy, width, height, -pivotX, -pivotY, width, height);
  ctx.restore();
}
