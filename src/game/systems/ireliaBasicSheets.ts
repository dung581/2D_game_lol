import { getCachedImage } from './imageCache';
import type { IreliaBasicSwing } from './ireliaBasicVisual';
import { drawClearIreliaFrame } from './ireliaSpriteClarity';
import { ATTACK_BODY_HEIGHT, ATTACK_FRAMES, IRELIA_BASIC_BODY_SRC } from './ireliaBasicSheetFrames';

export { IRELIA_BASIC_BODY_SRC };

export function prewarmIreliaBasicBody(): void {
  getCachedImage(IRELIA_BASIC_BODY_SRC.down);
  getCachedImage(IRELIA_BASIC_BODY_SRC.up);
}

export function ireliaBasicBodyIndex(progress: number): 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  if (progress < .12) return 0;
  if (progress < .24) return 1;
  if (progress < .35) return 2;
  if (progress < .45) return 3;
  if (progress < .53) return 4;
  if (progress < .65) return 5;
  if (progress < .80) return 6;
  return 7;
}

export type IreliaBodyFrameIndex = ReturnType<typeof ireliaBasicBodyIndex>;

function ireliaBodyFrameRect(swing: IreliaBasicSwing, index: IreliaBodyFrameIndex, size: number) {
  const [sx, sy, sw, sh, ax, ay] = ATTACK_FRAMES[swing][index];
  const k = size / ATTACK_BODY_HEIGHT[swing];
  // Each authored pose retains its shape. One model scale and a measured ground
  // pivot across both strips, rather than scaling the frame to its alpha bounds.
  return { sx, sy, sw, sh, dx: -ax * k, dy: -ay * k, dw: sw * k, dh: sh * k };
}

export function ireliaBasicBodyFrame(swing: IreliaBasicSwing, progress: number, size: number) {
  return ireliaBodyFrameRect(swing, ireliaBasicBodyIndex(progress), size);
}

export function drawIreliaBasicBody(ctx: CanvasRenderingContext2D, size: number, swing: IreliaBasicSwing, progress: number): boolean {
  return drawIreliaBodyFrame(ctx,size,swing,ireliaBasicBodyIndex(progress));
}

export function drawIreliaBodyFrame(ctx: CanvasRenderingContext2D, size: number, swing: IreliaBasicSwing, index: IreliaBodyFrameIndex): boolean {
  const sheet = getCachedImage(IRELIA_BASIC_BODY_SRC[swing]);
  if (!sheet) return false;
  const f = ireliaBodyFrameRect(swing, index, size);
  drawClearIreliaFrame(ctx, sheet, f);
  return true;
}
