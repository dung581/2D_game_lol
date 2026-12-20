import { YONE_FRAMES } from '../yoneFrames';

const FRAME_COUNT = 14;
const LOOP = .98;
const PAD = 9;
const SCALE = .57;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const band = (x: number, a: number, b: number, c: number, d: number) =>
  smooth(a, b, x) * (1 - smooth(c, d, x));

/** Coordinates inside the existing red spirit cell; only its loose fabric/hair moves. */
export function yoneSpiritWindOffset(x: number, y: number, phase: number): readonly [number, number] {
  const hairLimit = Math.min(48, 16 + Math.max(0, y - 34) * .73);
  const hair = band(y, 35, 43, 87, 97) * (1 - smooth(11, hairLimit, x));
  const rearHem = band(y, 94, 109, 125, 135) * (1 - smooth(29, 56, x));
  const frontHem = band(y, 105, 115, 126, 135) * smooth(86, 103, x);
  const wave = Math.sin(phase - x * .14 - y * .043);
  const flutter = Math.sin(2 * phase - x * .16 + y * .036);
  return [
    hair * (-3.1 - 2.8 * wave) + rearHem * (-1.6 - 1.8 * flutter) + frontHem * (1.2 * wave),
    hair * (4.6 * wave + 1.2 * flutter) + rearHem * (2.8 * flutter) + frontHem * (2.1 * wave),
  ];
}

const idleCache = new WeakMap<HTMLImageElement, HTMLCanvasElement[]>();

function makeFrames(atlas: HTMLImageElement): HTMLCanvasElement[] {
  if (typeof document === 'undefined') return [];
  const [sx, sy, w, h] = YONE_FRAMES.spirit[0];
  const source = document.createElement('canvas');
  source.width = w + PAD * 2;
  source.height = h;
  const sourceCtx = source.getContext('2d', { willReadFrequently: true });
  if (!sourceCtx) return [];
  sourceCtx.drawImage(atlas, sx, sy, w, h, PAD, 0, w, h);
  const width = source.width;
  const original = sourceCtx.getImageData(0, 0, width, h).data;

  const weights = [0, 0, 0, 0];
  const indexes = [0, 0, 0, 0];
  const frames: HTMLCanvasElement[] = [];
  for (let frame = 0; frame < FRAME_COUNT; frame++) {
    const phase = frame / FRAME_COUNT * Math.PI * 2;
    const layer = document.createElement('canvas');
    layer.width = width;
    layer.height = h;
    const ctx = layer.getContext('2d');
    if (!ctx) return [];
    const image = ctx.createImageData(width, h);
    image.data.set(original);
    // Sample premultiplied so translucent hair does not pick up a dark fringe.
    for (let y = 35; y < 135; y++) {
      for (let x = 0; x < width; x++) {
        const [dx, dy] = yoneSpiritWindOffset(x - PAD, y, phase);
        if (!dx && !dy) continue;
        const u = Math.max(0, Math.min(width - 1.001, x - dx));
        const v = Math.max(0, Math.min(h - 1.001, y - dy));
        const ix = Math.floor(u), iy = Math.floor(v), a = u - ix, b = v - iy;
        const index = (iy * width + ix) * 4;
        indexes[0] = index; indexes[1] = index + 4;
        indexes[2] = index + width * 4; indexes[3] = index + width * 4 + 4;
        weights[0] = (1 - a) * (1 - b); weights[1] = a * (1 - b);
        weights[2] = (1 - a) * b; weights[3] = a * b;
        let alpha = 0, r = 0, g = 0, blue = 0;
        for (let i = 0; i < 4; i++) {
          const q = indexes[i], opacity = weights[i] * original[q + 3];
          alpha += opacity; r += original[q] * opacity; g += original[q + 1] * opacity; blue += original[q + 2] * opacity;
        }
        const out = (y * width + x) * 4;
        image.data[out] = alpha ? r / alpha : 0;
        image.data[out + 1] = alpha ? g / alpha : 0;
        image.data[out + 2] = alpha ? blue / alpha : 0;
        image.data[out + 3] = alpha;
      }
    }
    ctx.putImageData(image, 0, 0);
    frames.push(layer);
  }
  return frames;
}

export function drawYoneSpiritIdle(
  ctx: CanvasRenderingContext2D, atlas: HTMLImageElement, x: number, foot: number, facing: 1 | -1, time: number,
): boolean {
  let frames = idleCache.get(atlas);
  if (!frames) {
    try { frames = makeFrames(atlas); } catch { frames = []; }
    idleCache.set(atlas, frames);
  }
  if (frames.length === 0) return false;
  const [, , , h, center] = YONE_FRAMES.spirit[0];
  const frame = frames[Math.floor(Math.max(0, time) / LOOP * frames.length) % frames.length];
  ctx.save();
  ctx.translate(x, foot + 3);
  ctx.scale(facing * SCALE, SCALE);
  ctx.drawImage(frame, -center - PAD, -h);
  ctx.restore();
  return true;
}
