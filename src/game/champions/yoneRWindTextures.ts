import { getCachedImage } from '../systems/imageCache';
import { YONE_ASSETS } from '../yone';

const texturePaths = ['wisps', 'streaks', 'wake'].map(key => `${YONE_ASSETS}/r-wind/${key}.png`);
type Textures = readonly (CanvasImageSource | null)[];
export const loadYoneRWindTextures = (): Textures =>
  typeof Image === 'undefined' ? [] : texturePaths.map(getCachedImage);

export function drawYoneRWindTextures(
  ctx: CanvasRenderingContext2D, startX: number, length: number, facing: 1 | -1,
  surfaceAt: (x: number) => number, charge: number, textures: Textures,
): void {
  const [wisps, streaks, wake] = textures;
  const surge = charge ** 2.45;
  const local = (d: number) => startX + facing * d;
  // In the reference the two thin magenta edges frame a translucent lane,
  // rather than a solid plume. Fade them into the moving tip and the origin.
  if (length > 8) {
    const rail = ctx.createLinearGradient(startX, 0, local(length), 0);
    rail.addColorStop(0, 'rgba(202, 28, 79, 0)');
    rail.addColorStop(.30, 'rgba(158, 20, 60, .24)');
    rail.addColorStop(.77, 'rgba(255, 78, 123, .84)');
    rail.addColorStop(1, 'rgba(255, 118, 160, 0)');
    ctx.save();
    ctx.globalAlpha = .26 + surge * .74;
    ctx.strokeStyle = rail;
    ctx.lineWidth = 1 + surge * 1.35;
    ctx.beginPath();
    for (const depth of [-15, -3]) {
      ctx.moveTo(startX, surfaceAt(startX) + depth * .42);
      for (let sample = 1; sample <= 12; sample++) {
        const u = sample / 12;
        const x = local(length * u);
        ctx.lineTo(x, surfaceAt(x) + depth * (.42 + .58 * Math.sin(u * Math.PI / 2)));
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const draw = (source: CanvasImageSource | null, d: number, width: number, height: number, lift: number, opacity: number, red: boolean) => {
    const left = Math.max(0, d - width);
    const right = Math.min(length, d);
    if (!source || right - left < 2) return;
    ctx.save();
    ctx.globalAlpha = opacity;
    if (red) ctx.filter = 'sepia(1) saturate(5) hue-rotate(305deg) brightness(.86)';
    ctx.translate(local(left), surfaceAt(local((left + right) / 2)) - lift);
    ctx.scale(facing, 1);
    ctx.drawImage(source, 0, -height, right - left, height);
    ctx.restore();
  };
  // Broad moving vapor underneath finer streaks; amounts build toward the cut.
  for (let i = 0; i < 5; i++) {
    const revealAt = .22 + i * .085;
    if (charge <= revealAt) continue;
    const p = (charge - revealAt) / (1 - revealAt);
    const offset = length * (.12 + (.84 - i % 3 * .10) * p ** 1.55);
    const intensity = Math.min(1, (charge - revealAt) * 11) * (.27 + surge * .47);
    draw(wisps, offset, 91 + i % 4 * 22 + surge * 66, 10 + i % 4 * 2 + surge * 10,
      1 + i % 3 * 3, intensity * .18, i % 4 === 2);
    if (i % 2 === 0) draw(streaks, offset + 9, 53 + i % 3 * 15 + surge * 76, 6 + surge * 8,
      4 + i % 3 * 4, intensity * .20, i % 4 === 2);
  }
  // Keep the advancing front distinctly readable without a contour or arrow.
  draw(wisps, length, 58 + surge * 137, 8 + surge * 16, 2, .10 + surge * .18, false);
  draw(wake, length, 62 + surge * 175, 8 + surge * 11, 0, .18 + surge * .30, true);
  draw(streaks, length, 47 + surge * 122, 5 + surge * 10, 4, .07 + surge * .19, false);
  ctx.restore();
}
