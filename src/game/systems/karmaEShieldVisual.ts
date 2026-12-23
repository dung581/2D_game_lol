import type { KarmaEShieldVisual } from '../champions/karmaShield';
import { getCachedImage } from './imageCache';

export const KARMA_E_SHIELD_SRC = '/assets/karma/effects/e-shield.png';
const FRAME_W = 256;
const SOURCE_Y = 190;
const SOURCE_H = 287;
const APPEAR_FRAME = .056;
const FADE_FRAME = .075;
const earlyBreaks = new WeakMap<KarmaEShieldVisual, number>();

export function sampleKarmaEShield(age: number, fadeAge: number | undefined): { frame: number; alpha: number } | undefined {
  if (age < 0) return;
  if (fadeAge !== undefined) {
    if (fadeAge >= 3 * FADE_FRAME) return;
    return { frame: 5 + Math.min(2, Math.floor(Math.max(0, fadeAge) / FADE_FRAME)), alpha: 1 - .55 * fadeAge / (3 * FADE_FRAME) };
  }
  const introFrame = Math.floor(age / APPEAR_FRAME);
  if (introFrame < 3) return { frame: introFrame, alpha: 1 };
  return { frame: 3 + Math.floor((age - 3 * APPEAR_FRAME) / .15) % 2, alpha: 1 };
}

function shieldImage(): HTMLImageElement | null {
  return typeof Image === 'undefined' ? null : getCachedImage(KARMA_E_SHIELD_SRC);
}

export function prewarmKarmaEShield(): void { shieldImage(); }
export function isKarmaEShieldReady(): boolean { return !!shieldImage(); }

export function drawKarmaEShield(
  ctx: CanvasRenderingContext2D, visual: KarmaEShieldVisual | undefined, shield: number, time: number,
  cx: number, floor: number, bodySize: number,
): boolean {
  if (!visual) return false;
  let fadeAt = earlyBreaks.get(visual);
  if (fadeAt === undefined) {
    if (time >= visual.expiresAt) fadeAt = visual.expiresAt;
    else if (shield <= 0) {
      fadeAt = time;
      earlyBreaks.set(visual, fadeAt);
    }
  }
  const pose = sampleKarmaEShield(time - visual.appliedAt, fadeAt === undefined ? undefined : time - fadeAt);
  const image = pose && shieldImage();
  if (!pose || !image) return false;
  const h = bodySize * 1.20;
  const w = h * (FRAME_W / SOURCE_H);
  ctx.save();
  ctx.globalAlpha *= pose.alpha;
  ctx.drawImage(image, pose.frame * FRAME_W, SOURCE_Y, FRAME_W, SOURCE_H, cx - w / 2, floor - h + 4, w, h);
  ctx.restore();
  return true;
}
