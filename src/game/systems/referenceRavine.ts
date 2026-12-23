import type { Platform } from '../types';
import { getCachedImage } from './imageCache';

const base = '/assets/terrain/reference/';
const image = (name: string) => getCachedImage(base + name + '.webp');

// Anchor heights from the approved plates (the feet/collision line sits on the
// front half of each top face). Preserve each ledge silhouette; only extend the summit interior.
const ROCKS = [
  {depth:35, ratio:.66}, {depth:22, ratio:.62}, {depth:24,ratio:.41},
  {depth:27,ratio:.43}, {depth:25,ratio:.49}, {depth:27,ratio:.53},
  {depth:27,ratio:.44},
];
export const REFERENCE_RAVINE_ASSETS = ROCKS.map((_, index) => base + 'rock-' + index + '.webp');

export function drawReferenceRavineRock(ctx: CanvasRenderingContext2D, plat: Platform, index: number): boolean {
  const shape = ROCKS[index];
  if (!shape) return false;
  const rock = image('rock-' + index);
  if (!rock) return false;
  if (index === 6 && plat.w > 560) {
    // Keep the painted ledge at the lip. Continue with broad interior
    // texture panels, mirrored at shared edges instead of stretching one seam.
    const firstWidth = 570;
    const top = plat.y - shape.depth;
    const height = Math.min(plat.h, 238) + shape.depth;
    ctx.drawImage(rock, plat.x, top, firstWidth, height);
    const sourceWidth = Math.floor(rock.naturalWidth * .44);
    const sourceX = rock.naturalWidth - sourceWidth;
    const panelWidth = (plat.w - firstWidth) / Math.max(1, Math.round((plat.w - firstWidth) / 285));
    for (let offset = firstWidth, i = 0; offset < plat.w - 0.01; offset += panelWidth, i++) {
      const panel = Math.min(panelWidth, plat.w - offset);
      const flip = i % 2 === 0;
      ctx.save();
      ctx.translate(plat.x + offset + (flip ? panel : 0), top);
      ctx.scale(flip ? -1 : 1, 1);
      ctx.drawImage(rock, sourceX, 0, sourceWidth, rock.naturalHeight, 0, 0, panel, height);
      ctx.restore();
    }
    return true;
  }
  const height = Math.min(plat.h + 16, Math.max(64, plat.w * shape.ratio));
  ctx.drawImage(rock, plat.x, plat.y - shape.depth, plat.w, height + shape.depth);
  return true;
}
