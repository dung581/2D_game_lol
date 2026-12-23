import { getCachedImage } from './imageCache';
import { drawClearIreliaFrame } from './ireliaSpriteClarity';

export const IRELIA_MODEL_SRC = '/assets/irelia/model/irelia-model.webp';
export const IRELIA_DEFEAT_SECONDS = 0.72;
const STANDING_HEIGHT = 272;
type IreliaSheet = 'idle' | 'run' | 'jump' | 'die';
type IreliaPose = IreliaSheet | 'hit' | 'cast';
// sx, sy, sw, sh, ground-relative horizontal anchor, reference foot row.
// Use one standing scale for all sheets. The game already moves the airborne body.
type Frame = readonly [number, number, number, number, number, number];

const FRAMES: Record<IreliaSheet, readonly Frame[]> = {
  idle: [
    [0, 233, 271, 288, 151, 280],
    [271, 233, 272, 287, 152, 279],
    [543, 229, 271, 291, 151, 283],
    [814, 229, 272, 291, 151, 283],
    [1086, 233, 271, 288, 151, 280],
    [1357, 234, 272, 286, 152, 278],
    [1629, 235, 271, 285, 151, 277],
    [1900, 235, 272, 285, 151, 277],
  ],
  run: [
    [0, 231, 271, 281, 151, 273],
    [271, 227, 272, 282, 152, 277],
    [543, 217, 271, 262, 151, 287],
    [814, 233, 272, 279, 151, 271],
    [1086, 233, 271, 278, 151, 271],
    [1357, 221, 272, 261, 152, 283],
    [1629, 234, 271, 278, 151, 270],
    [1900, 233, 272, 279, 151, 271],
  ],
  jump: [
    [0, 317, 271, 260, 151, 252],
    [271, 268, 272, 308, 152, 300],
    [543, 212, 271, 327, 151, 319],
    [814, 186, 272, 298, 151, 290],
    [1086, 145, 271, 267, 151, 259],
    [1357, 186, 272, 298, 152, 290],
    [1629, 274, 271, 303, 151, 295],
    [1900, 320, 272, 257, 151, 249],
  ],
  die: [
    [0, 233, 271, 278, 151, 270],
    [271, 249, 272, 262, 152, 254],
    [543, 282, 270, 228, 151, 221],
    [813, 306, 265, 202, 152, 197],
    [1078, 342, 267, 167, 159, 161],
    [1345, 371, 281, 138, 164, 132],
    [1626, 387, 274, 118, 154, 116],
    [1900, 391, 272, 114, 151, 112],
  ],
};

export function selectIreliaPose(input: {
  defeatAge?: number; hit?: boolean; active?: boolean; holdingW?:boolean; onGround?: boolean; running?: boolean;
}): IreliaPose {
  if (input.defeatAge !== undefined) return 'die';
  if (input.holdingW) return 'cast';
  if (input.hit) return 'hit';
  if (input.active) return 'cast';
  if (input.onGround === false) return 'jump';
  return input.running ? 'run' : 'idle';
}

export function ireliaFrameIndex(kind: IreliaSheet, time: number, vy = 0, defeatAge = 0): number {
  if (kind === 'die') return Math.min(7, Math.floor(Math.max(0, defeatAge) * 8 / IRELIA_DEFEAT_SECONDS));
  if (kind === 'jump') {
    // Match the supplied anticipation, ascent, apex and descent poses to the physics arc.
    if (vy < -590) return 0;
    if (vy < -520) return 1;
    if (vy < -360) return 2;
    if (vy < -145) return 3;
    if (vy < 145) return 4;
    if (vy < 330) return 5;
    return vy < 490 ? 6 : 7;
  }
  return Math.floor(Math.max(0, time) * (kind === 'run' ? 12 : 7)) % 8;
}

export function ireliaFrameRect(kind: IreliaSheet, index: number, size: number) {
  const [sx, sy, sw, sh, ax, ay] = FRAMES[kind][index];
  const scale = size / STANDING_HEIGHT;
  return { sx, sy, sw, sh, dx: -ax * scale, dy: -ay * scale, dw: sw * scale, dh: sh * scale };
}

const sheetSrc = (kind: IreliaSheet) => `/assets/irelia/model/irelia-${kind}.webp`;
let warmed = false;

export function drawIreliaSprite(
  ctx: CanvasRenderingContext2D, pose: IreliaPose, size: number, time: number, vy = 0, defeatAge = 0, wHoldElapsed?: number,
): boolean {
  if (!warmed) {
    for (const kind of ['idle', 'run', 'jump', 'die'] as const) getCachedImage(sheetSrc(kind));
    getCachedImage(IRELIA_MODEL_SRC);
    warmed = true;
  }
  // The supplied archive contains no dedicated hit/cast sheet. Never fall back to legacy art.
  if (pose !== 'hit' && pose !== 'cast') {
    const sprite = getCachedImage(sheetSrc(pose));
    if (sprite) {
      const r = ireliaFrameRect(pose, ireliaFrameIndex(pose, time, vy, defeatAge), size);
      drawClearIreliaFrame(ctx, sprite, r);
      return true;
    }
  }
  const model = getCachedImage(IRELIA_MODEL_SRC);
  if (!model) return false;
  const scale = size / 1098;
  drawClearIreliaFrame(ctx, model, { sx: 0, sy: 0, sw: model.naturalWidth, sh: model.naturalHeight,
    dx: -651 * scale + (pose === 'hit' ? -2 : pose === 'cast' ? 2 : 0),
    dy: -1279 * scale, dw: model.naturalWidth * scale, dh: model.naturalHeight * scale }, pose === 'cast' ? wHoldElapsed : undefined);
  return true;
}

const defeatedSince = new WeakMap<object, number>();
/** Renderer-only timing: no simulation changes or persistent corpse state. */
export function ireliaDefeatAge(entity: object, defeated: boolean, time: number): number | undefined {
  if (!defeated) { defeatedSince.delete(entity); return undefined; }
  let start = defeatedSince.get(entity);
  if (start === undefined || time < start) {
    start = time;
    defeatedSince.set(entity, start);
  }
  return time - start;
}
