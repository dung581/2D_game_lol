import { getCachedImage } from './imageCache';
import type { IreliaECut } from './ireliaE';

export const IRELIA_E_SLASH_SRC = '/assets/irelia/model/irelia-e-sakura-slash.webp';
// The supplied sheet has eight equal columns, with the light line on the
// same source row in every frame. Keep that anchor when just petals remain.
const CELL_WIDTH = 256;
const BAND_TOP = 288;
const BAND_HEIGHT = 224;
const AXIS_Y = 340;
const FULL_START_X = 24;
const FULL_END_X = 236;
// Give the fully formed slash time to read before it breaks into petals.
const START = [0,.07,.17,.29,.52,.66,.80,.92] as const;

export const IRELIA_E_TRACE_TRAVEL_SECONDS = .16;
const IRELIA_E_TRACE_FADE_SECONDS = .19;

/** Reveal each trace from its own blade; the damage event is independent. */
export function sampleIreliaETrace(elapsed: number) {
  if (!(elapsed >= 0 && elapsed < IRELIA_E_TRACE_TRAVEL_SECONDS + IRELIA_E_TRACE_FADE_SECONDS)) return undefined;
  const travel = Math.min(1, elapsed / IRELIA_E_TRACE_TRAVEL_SECONDS);
  const fraction = .035 + .965 * travel ** 1.8;
  const fade = Math.max(0, (elapsed - IRELIA_E_TRACE_TRAVEL_SECONDS) / IRELIA_E_TRACE_FADE_SECONDS);
  const spriteProgress = travel < 1 ? .32 * Math.min(1, elapsed / .075) : .52 + .48 * fade;
  return { fraction, spriteProgress, fade };
}

export function ireliaECutVisualPose(cut: IreliaECut, progress: number, size: number) {
  if (!(progress >= 0 && progress < 1)) return undefined;
  let index = START.length - 1;
  while (index > 0 && progress < START[index]) index--;
  const frame = [index * CELL_WIDTH, BAND_TOP, CELL_WIDTH, BAND_HEIGHT] as const;
  const dx = cut.x2 - cut.x1, dy = cut.y2 - cut.y1;
  const length = Math.hypot(dx, dy);
  const scaleX = Math.max(size * .12, length) / (FULL_END_X - FULL_START_X);
  const scaleY = Math.min(scaleX, size * .8 / 136);
  // The intact frame spans A→B. Keep the early flashes at A as their
  // drawn length grows, then preserve the falling petals' local anchors.
  const sourceStartX = index === 0 ? 33 : index === 1 ? 26 : FULL_START_X;
  return {
    index, frame, angle: Math.atan2(dy,dx),
    width: CELL_WIDTH * scaleX, height: BAND_HEIGHT * scaleY,
    x: -sourceStartX * scaleX, y: (BAND_TOP - AXIS_Y) * scaleY,
    alpha: progress < .76 ? 1 : (1 - progress) / .24,
  };
}

export function getIreliaECutImage() {
  return typeof Image === 'undefined' ? null : getCachedImage(IRELIA_E_SLASH_SRC);
}

export function drawIreliaECutSprite(ctx: CanvasRenderingContext2D, image: HTMLImageElement, cut: IreliaECut, progress: number, size: number, keepPetalsDown = false, travelFraction = 1) {
  const pose = ireliaECutVisualPose(cut, progress, size);
  if (!pose) return;
  ctx.save();
  ctx.translate(cut.x1,cut.y1);
  ctx.rotate(pose.angle);
  const flip = keepPetalsDown && cut.x2 < cut.x1 ? -1 : 1;
  if (travelFraction !== 1 || flip !== 1) ctx.scale(travelFraction, flip);
  ctx.globalAlpha *= pose.alpha;
  ctx.drawImage(image, ...pose.frame, pose.x, pose.y, pose.width, pose.height);
  ctx.restore();
}
