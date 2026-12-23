import { getCachedImage } from './imageCache';

export const SHEN_SPIRIT_BLADE_SRC = '/assets/ionia-allies/shen/spirit-blade.svg';

export interface ShenBladePose { x: number; y: number; angle: number; charged: boolean }

export function sampleShenSpiritBlade(
  x: number, floor: number, size: number, facing: 1 | -1, time: number, stacks: number, recall = 0, anchor?: {x:number;y:number},
): ShenBladePose {
  const pull = Math.min(1, Math.max(0, recall));
  return {
    x: anchor?.x ?? x - facing * size * (.49 - .15 * pull),
    y: (anchor?.y ?? floor - size * .58) + Math.sin(time * 3.8) * size * .036,
    angle: facing * (-.17 + .32 * pull + Math.sin(time * 3) * .055),
    charged: stacks > 0,
  };
}

export function drawShenSpiritBlade(ctx: CanvasRenderingContext2D, pose: ShenBladePose, size: number): void {
  if (typeof Image === 'undefined') return;
  const blade = getCachedImage(SHEN_SPIRIT_BLADE_SRC);
  if (!blade) return;
  const height = size * .62;
  const width = height * 96 / 224;
  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.rotate(pose.angle);
  if (pose.charged) { ctx.shadowColor = '#8ab6ff'; ctx.shadowBlur = size * .085; }
  ctx.drawImage(blade, -width / 2, -height / 2, width, height);
  ctx.restore();
}
