import { getCachedImage } from './imageCache';
import type { IreliaECut } from './ireliaE';

export const IRELIA_E_SLASH_SRC = '/assets/irelia/model/irelia-e-sakura-slash.webp';
const FRAMES = [
  [4,4,89,64], [326,4,164,91], [648,4,241,132], [970,4,277,186],
  [4,284,213,168], [326,284,185,177], [648,284,197,167], [970,284,172,67],
] as const;
// Give the fully formed slash time to read before it breaks into petals.
const START = [0,.07,.17,.29,.52,.66,.80,.92] as const;

export function ireliaECutVisualPose(cut: IreliaECut, progress: number, size: number) {
  if (!(progress >= 0 && progress < 1)) return undefined;
  const index = START.findLastIndex(start => progress >= start);
  const frame = FRAMES[index];
  const dx = cut.x2 - cut.x1, dy = cut.y2 - cut.y1;
  const length = Math.hypot(dx, dy);
  const width = Math.max(size * .12, length) * frame[2] / FRAMES[3][2];
  const height = Math.min(size * .46, Math.max(size * .12, length * .31)) * frame[3] / FRAMES[3][3];
  return {
    index, frame, angle: Math.atan2(dy,dx), width, height,
    x: index < 4 ? 0 : (length - width) / 2,
    alpha: progress < .76 ? 1 : (1 - progress) / .24,
  };
}

export function getIreliaECutImage() {
  return typeof Image === 'undefined' ? null : getCachedImage(IRELIA_E_SLASH_SRC);
}

export function drawIreliaECutSprite(ctx: CanvasRenderingContext2D, image: HTMLImageElement, cut: IreliaECut, progress: number, size: number) {
  const pose = ireliaECutVisualPose(cut, progress, size);
  if (!pose) return;
  ctx.save();
  ctx.translate(cut.x1,cut.y1);
  ctx.rotate(pose.angle);
  ctx.globalAlpha *= pose.alpha;
  ctx.drawImage(image, ...pose.frame, pose.x, -pose.height / 2, pose.width, pose.height);
  ctx.restore();
}
