type Strip = { from: number; to: number; top: number; bottom: number; band: 'scarf' | 'sash'; anchor: number };
const strips: Strip[] = [];
// Source coordinates on the approved, pinned 512 px torso. Do not include
// the helmet, hand seal, trailing fingers, sword hilt or forward leg.
for (let x = 24; x < 320; x += 8) {
  // The shorter lower ribbon passes behind the sword: leave that attachment alone.
  const bottom = x < 181 ? 87 : x < 204 ? 91 : x < 238 ? 98 : x < 260 ? 115 : 142;
  strips.push({ from: x, to: x + 8, top: 2, bottom, band: 'scarf', anchor: 320 });
}
for (let x = 24; x < 176; x += 8) {
  strips.push({ from: x, to: x + 8, top: 286, bottom: x < 138 ? 371 : 350, band: 'sash', anchor: 176 });
}

export function shenFabricOffset(x: number, anchor: number, speed: number, time: number, band: 'scarf' | 'sash') {
  const force = Math.max(0, Math.min(1, speed / 320));
  const u = Math.max(0, Math.min(1, (anchor - x) / (band === 'scarf' ? 195 : 95)));
  const wave = Math.sin(time * (band === 'scarf' ? 18 : 21) - u * 4.6);
  const secondary = Math.sin(time * 26 - u * 5.8 + 1.7);
  return {
    x: -force * u ** 1.4 * ((band === 'scarf' ? 36 : 20) + wave * 6),
    y: force * u ** 1.3 * ((band === 'scarf' ? -8 : -4) + (band === 'scarf' ? 16 : 8) * wave + 3 * secondary),
  };
}

export function drawShenRunFabric(
  ctx: CanvasRenderingContext2D, body: HTMLCanvasElement, x: number, y: number, scale: number, time: number, speed: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Draw cloth first, beneath the intact armor and hands. With the source
  // pose always right-facing, the caller's flip handles the other direction.
  for (const strip of strips) {
    const { from, to, top, bottom, band, anchor } = strip;
    const a = shenFabricOffset(from, anchor, speed, time, band);
    const b = shenFabricOffset(to, anchor, speed, time, band);
    const w = to - from;
    ctx.save();
    ctx.transform((w + b.x - a.x) / w, (b.y - a.y) / w, 0, 1, from + a.x, top + a.y);
    const bleed = .62; // Prevent antialiasing seams between transformed strips.
    ctx.drawImage(body, from - bleed, top, w + 2 * bleed, bottom - top, -bleed, 0, w + 2 * bleed, bottom - top);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.rect(0, 0, body.width, body.height);
  for (const { from, to, top, bottom } of strips) ctx.rect(from, top, to - from, bottom - top);
  ctx.clip('evenodd');
  ctx.drawImage(body, 0, 0);
  ctx.restore();
}
