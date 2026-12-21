type SpriteRect = { sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number };
const frames = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();

export function sharpenIreliaPixels(pixels: Uint8ClampedArray, w: number, h: number): void {
  const luma = new Float32Array(w * h);
  for (let k = 0, i = 0; k < luma.length; k++, i += 4)
    luma[k] = pixels[i] * .2126 + pixels[i + 1] * .7152 + pixels[i + 2] * .0722;
  const radius = 2;
  const near = [-1, 1, -w, w];
  const far = [-2, 2, -w * 2, w * 2, -w - 1, -w + 1, w - 1, w + 1];
  for (let y = radius; y < h - radius; y++) {
    for (let x = radius; x < w - radius; x++) {
      const p = y * w + x, i = p * 4;
      if (pixels[i + 3] < 228) continue;
      let sum = 0, weight = 0;
      for (const d of near) if (pixels[(p + d) * 4 + 3] >= 228) { sum += luma[p + d] * 2; weight += 2; }
      for (const d of far) if (pixels[(p + d) * 4 + 3] >= 228) { sum += luma[p + d]; weight++; }
      if (weight < 8) continue;
      // Use the same RGB delta to keep purple hair and red fabric from shifting hue.
      const delta = Math.min(26, Math.max(-26, (luma[p] - sum / weight) * 1.08));
      for (let c = 0; c < 3; c++) pixels[i + c] += delta;
    }
  }
}

export function ireliaPixelPlacement(r: SpriteRect, t: Pick<DOMMatrix, 'a' | 'b' | 'c' | 'd' | 'e' | 'f'>, width: number, height: number) {
  // Q can skew the body, so only snap unskewed, ground-relative sprite draws.
  if (t.b !== 0 || t.c !== 0 || !t.a || !t.d) return [r.dx, r.dy, r.dw, r.dh] as const;
  return [
    (Math.round(r.dx * t.a + t.e) - t.e) / t.a,
    (Math.round(r.dy * t.d + t.f) - t.f) / t.d,
    width / Math.abs(t.a), height / Math.abs(t.d),
  ] as const;
}

export function drawClearIreliaFrame(ctx: CanvasRenderingContext2D, image: HTMLImageElement, r: SpriteRect): void {
  const original = () => ctx.drawImage(image, r.sx, r.sy, r.sw, r.sh, r.dx, r.dy, r.dw, r.dh);
  if (typeof document === 'undefined' || typeof ctx.getTransform !== 'function') { original(); return; }
  const t = ctx.getTransform();
  const width = Math.max(1, Math.round(r.dw * Math.hypot(t.a, t.b)));
  const height = Math.max(1, Math.round(r.dh * Math.hypot(t.c, t.d)));
  if (width > 448 || height > 448) { original(); return; }
  let cache = frames.get(image);
  if (!cache) { cache = new Map(); frames.set(image, cache); }
  const key = [r.sx, r.sy, r.sw, r.sh, width, height].join(':');
  let frame = cache.get(key);
  if (!frame) {
    frame = document.createElement('canvas');
    frame.width = width;
    frame.height = height;
    const scratch = frame.getContext('2d', { willReadFrequently: true });
    if (!scratch) { original(); return; }
    scratch.imageSmoothingQuality = 'high';
    scratch.drawImage(image, r.sx, r.sy, r.sw, r.sh, 0, 0, width, height);
    const data = scratch.getImageData(0, 0, width, height);
    sharpenIreliaPixels(data.data, width, height);
    scratch.putImageData(data, 0, 0);
    if (cache.size >= 48) cache.delete(cache.keys().next().value!);
    cache.set(key, frame);
  }
  ctx.drawImage(frame, ...ireliaPixelPlacement(r, t, width, height));
}
