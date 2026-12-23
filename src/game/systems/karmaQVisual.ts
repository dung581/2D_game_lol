import { getCachedImage } from './imageCache';

export const KARMA_Q_FIREBALL_SRC = '/assets/karma/effects/q-fireballs.webp';
type FireballForm = 'normal' | 'mantra';
type FireballVisual = FireballForm | 'basic';

const REGION = {
  normal: { sx: 176, sy: 274, sw: 397, sh: 186, coreX: 499, coreY: 370, leadingRadius: 68 },
  mantra: { sx: 856, sy: 96, sw: 1011, sh: 486, coreX: 1703, coreY: 368, leadingRadius: 158 },
} as const;

export function prewarmKarmaQFireballs(): void {
  if (typeof Image !== 'undefined') getCachedImage(KARMA_Q_FIREBALL_SRC);
}

export function sampleKarmaQFireball(form: FireballForm, radius: number, vx: number, vy: number) {
  const crop = REGION[form];
  const facing = vx < 0 ? -1 : 1;
  const tilt = Math.atan2(vy, Math.abs(vx)) * facing;
  return { crop, facing, tilt, scale: radius / crop.leadingRadius };
}

export function sampleKarmaQTailWave(form: FireballForm, along: number, time: number, radius: number): number {
  const weight = (1 - Math.max(0, Math.min(1, along))) ** 1.6;
  const phase = time * (form === 'mantra' ? 15 : 19) + along * 5.6;
  return Math.sin(phase) * weight * radius * (form === 'mantra' ? .36 : .30);
}

function drawKarmaQEmbers(ctx: CanvasRenderingContext2D, radius: number, scale: number,
  form: FireballForm, tail: number, time: number) {
  const mantra = form === 'mantra';
  const count = mantra ? 8 : 4;
  const opacity = ctx.globalAlpha;
  for (let i = 0; i < count; i++) {
    const phase = (time * (mantra ? 2.15 : 2.75) + i / count) % 1;
    const x = -radius * .85 - (tail - radius * .4) * phase;
    const spread = (i % 2 ? 1 : -1) * radius * (.24 + .66 * phase);
    const y = spread + sampleKarmaQTailWave(form, 1 - phase, time, radius) + Math.sin(i * 2.4 + time * 7) * radius * .11;
    const width = (mantra ? 2.9 : 2.25) * scale * 5 * (1 - .54 * phase);
    ctx.globalAlpha = opacity * Math.sin(phase * Math.PI) ** 1.25 * (mantra ? .68 : .55);
    ctx.fillStyle = i % 3 === 0 ? '#defde2' : '#73e3a6';
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(.8, width), Math.max(.6, width * .30), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = opacity;
}

function drawKarmaQCoreLight(ctx: CanvasRenderingContext2D, radius: number, form: FireballForm, time: number) {
  const mantra = form === 'mantra';
  const pulse = .5 + .5 * Math.sin(time * (mantra ? 12 : 16));
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * (mantra ? 1.31 : 1.08));
  glow.addColorStop(0, `rgba(239, 255, 226, ${.13 + pulse * (mantra ? .18 : .12)})`);
  glow.addColorStop(.55, `rgba(144, 242, 175, ${.08 + pulse * .08})`);
  glow.addColorStop(1, 'rgba(118, 233, 173, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius * (mantra ? 1.31 : 1.08), 0, Math.PI * 2);
  ctx.fill();
}

function drawKarmaQWarpedArt(ctx: CanvasRenderingContext2D, image: HTMLImageElement,
  crop: typeof REGION[FireballForm], form: FireballForm, radius: number, scale: number, time: number) {
  const start = crop.sx - crop.coreX;
  const top = (crop.sy - crop.coreY) * scale;
  const tailWidth = Math.round(crop.coreX - crop.sx - crop.leadingRadius * 1.03);
  const pieces = form === 'mantra' ? 12 : 9;
  for (let i = 0; i < pieces; i++) {
    const left = Math.round(tailWidth * i / pieces);
    const right = Math.round(tailWidth * (i + 1) / pieces);
    const w = right - left;
    const tailY = sampleKarmaQTailWave(form, (i + .5) / pieces, time, radius);
    ctx.drawImage(image, crop.sx + left, crop.sy, w, crop.sh,
      (start + left) * scale, top + tailY, w * scale, crop.sh * scale);
  }

  // The core and leading rim never move relative to the actual projectile.
  ctx.drawImage(image, crop.sx + tailWidth, crop.sy, crop.sw - tailWidth, crop.sh,
    (start + tailWidth) * scale, top, (crop.sw - tailWidth) * scale, crop.sh * scale);
}

/** Small swept air strokes sit just ahead of the flame, separate from the hitbox. */
function drawKarmaQAirBreak(ctx: CanvasRenderingContext2D, radius: number, form: FireballForm, time: number) {
  const mantra = form === 'mantra';
  const r = radius;
  const flicker = .72 + .28 * Math.sin(time * (mantra ? 17 : 22));
  const air = ctx.createLinearGradient(r * .3, 0, r * 1.65, 0);
  air.addColorStop(0, 'rgba(151, 240, 198, 0)');
  air.addColorStop(.43, `rgba(181, 250, 217, ${(mantra ? .58 : .42) * flicker})`);
  air.addColorStop(.77, `rgba(238, 255, 235, ${(mantra ? .92 : .76) * flicker})`);
  air.addColorStop(1, 'rgba(223, 255, 239, 0)');
  ctx.lineCap = 'round';
  ctx.lineWidth = mantra ? 1.4 : .95;
  ctx.strokeStyle = air;
  for (const side of [-1, 1] as const) {
    const bend = side * r;
    ctx.beginPath();
    ctx.moveTo(r * (mantra ? 1.68 : 1.60), bend * .13);
    ctx.bezierCurveTo(r * 1.39, bend * .23, r * 1.29, bend * .81, r * .38, bend * 1.26);
    ctx.stroke();
  }
}

/** A compact upright ember with a flame that flickers independently of the flight angle. */
function drawKarmaBasicOrb(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, time: number) {
  const r = radius * .79;
  const sway = Math.sin(time * 23 + x * .04) * r * .24;
  const peak = -(1.89 + Math.sin(time * 29) * .17) * r;
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, r * .3, 0, 0, r * 1.55);
  glow.addColorStop(0, '#71edab84');
  glow.addColorStop(1, '#71edab00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  const flame = ctx.createLinearGradient(0, peak, 0, 0);
  flame.addColorStop(0, '#2aaf75');
  flame.addColorStop(.52, '#86efac');
  flame.addColorStop(1, '#dcffe2');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-r * .64, -r * .48);
  ctx.bezierCurveTo(-r, -r * 1.07, sway + r * .38, -r * 1.18, sway, peak);
  ctx.bezierCurveTo(sway + r * .76, peak + r * .18, r * .19, -r * 1.07, r * .47, -r * 1.20);
  ctx.bezierCurveTo(r * .77, -r * .94, r * .77, -r * .58, r * .51, -r * .42);
  ctx.closePath();
  ctx.fill();

  const core = ctx.createRadialGradient(-r * .2, -r * .24, 0, 0, 0, r);
  core.addColorStop(0, '#f0ffdf');
  core.addColorStop(.48, '#bcfbd2');
  core.addColorStop(.77, '#69e399');
  core.addColorStop(1, '#168357');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawKarmaQFireball(
  ctx: CanvasRenderingContext2D,
  p: {x:number;y:number;vx:number;vy:number;radius:number;karmaQVisual?:FireballVisual},
  time = 0,
): boolean {
  if (!p.karmaQVisual) return false;
  if (p.karmaQVisual === 'basic') {
    drawKarmaBasicOrb(ctx, p.x, p.y, p.radius, time);
    return true;
  }
  if (typeof Image === 'undefined') return false;
  const image = getCachedImage(KARMA_Q_FIREBALL_SRC);
  if (!image || image.naturalWidth !== 2048 || image.naturalHeight !== 682) return false;
  const { crop, facing, tilt, scale } = sampleKarmaQFireball(p.karmaQVisual, p.radius, p.vx, p.vy);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(tilt);
  ctx.scale(facing, 1);
  ctx.imageSmoothingEnabled = true;
  drawKarmaQEmbers(ctx, p.radius, scale, p.karmaQVisual, (crop.coreX - crop.sx) * scale, time);
  drawKarmaQWarpedArt(ctx, image, crop, p.karmaQVisual, p.radius, scale, time);
  drawKarmaQCoreLight(ctx, p.radius, p.karmaQVisual, time);
  drawKarmaQAirBreak(ctx, p.radius, p.karmaQVisual, time);
  ctx.restore();
  return true;
}
