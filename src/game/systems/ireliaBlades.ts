import { getCachedImage } from './imageCache';

export const IRELIA_BLADES_SRC = '/assets/irelia/model/irelia-blades.webp';
export const IRELIA_BLADE_CYCLE = 4.6;
export const IRELIA_BLADE_FLIGHT_START = .5;
export const IRELIA_BLADE_FLIGHT_SECONDS = 2.55;

type Mask = readonly [number, number, number, number, readonly (readonly [number, number])[]];
// Four isolated masks from the first formation of the supplied art.
// Masks exclude parts of adjacent blades, even where their rectangular crops overlap.
const SOURCE: readonly Mask[] = [
  [15,285,149,88,[[0,0],[1,0],[108,37],[147,73],[148,74],[148,75],[91,86],[74,87],[64,85],[57,83],[46,78],[31,68],[22,59],[15,49],[8,36],[4,25],[1,11],[0,4]]],
  [49,189,121,118,[[0,17],[3,7],[4,4],[6,1],[7,0],[89,69],[91,71],[120,116],[120,117],[115,117],[100,116],[68,111],[55,107],[39,101],[34,99],[17,81],[13,76],[8,68],[4,59],[2,53],[0,33]]],
  [109,104,85,157,[[0,66],[1,43],[6,26],[8,20],[13,12],[17,6],[23,0],[74,97],[84,153],[84,156],[82,155],[30,124],[22,116],[15,106],[6,85],[2,74]]],
  [218,31,78,183,[[0,100],[1,93],[6,69],[8,63],[28,35],[31,31],[49,14],[58,8],[66,4],[76,0],[77,1],[58,127],[32,181],[31,182],[29,180],[27,177],[24,172],[0,127]]],
];
const FAN = [
  [-.186, .070], [-.067, .011], [.059, -.045], [.184, -.092],
] as const;
const TAU = Math.PI * 2;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smoother = (x: number) => x * x * x * (10 + x * (6 * x - 15));

type Cubic = readonly [number, number, number, number];
const OUT_X: Cubic = [-.65, -.74, .91, .73];
const OUT_Y: Cubic = [-1.015, -.29, .12, -.49];
const BACK_X: Cubic = [.73, .55, -.52, -.65];
const BACK_Y: Cubic = [-.49, -1.10, -1.21, -1.015];
// Art-space axis from the hilt towards the tip of each supplied blade.
export const IRELIA_BLADE_AXES = [-2.66, -2.36, -1.92, -1.31] as const;
const TRAIL_OFFSETS = [.198, .066, -.066, -.198] as const;
const curve = ([a, b, c, d]: Cubic, t: number) => {
  const u = 1 - t;
  return u ** 3 * a + 3 * u ** 2 * t * b + 3 * u * t ** 2 * c + t ** 3 * d;
};
const deriv = ([a, b, c, d]: Cubic, t: number) => {
  const u = 1 - t;
  return 3 * u ** 2 * (b - a) + 6 * u * t * (c - b) + 3 * t ** 2 * (d - c);
};
const lerp = (a: number, b: number, mix: number) => a + (b - a) * mix;

function pathPoint(phase: number) {
  const back = phase >= .5;
  const u = back ? 2 * phase - 1 : 2 * phase;
  const cx = back ? BACK_X : OUT_X, cy = back ? BACK_Y : OUT_Y;
  const tangent = Math.atan2(deriv(cy, u), deriv(cx, u));
  // Unwrap past the left-facing return so a sword never flips by 180°.
  const heading = back && tangent > 0 ? tangent - TAU : tangent;
  return { x: curve(cx, u), y: curve(cy, u), heading, front: phase > 0 && !back };
}

// Distance rather than frame offsets keeps the four visible even during the
// tight front hook; sampling each position independently gives its own tilt.
const STEPS = 96;
const arcLength = [0];
for (let i = 1; i <= STEPS; i++) {
  const a = pathPoint((i - 1) / STEPS), b = pathPoint(i / STEPS);
  arcLength.push(arcLength[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
}
const totalArc = arcLength[STEPS];

function distanceAt(phase: number) {
  const f = clamp(phase) * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(f));
  return lerp(arcLength[i], arcLength[i + 1], f - i);
}

function phaseAtDistance(distance: number) {
  const d = Math.min(totalArc, Math.max(0, distance));
  let lo = 0, hi = STEPS;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (arcLength[mid] < d) lo = mid;
    else hi = mid;
  }
  return (lo + (d - arcLength[lo]) / (arcLength[hi] - arcLength[lo])) / STEPS;
}

export function ireliaBladePoses(age: number) {
  const loop = ((age % IRELIA_BLADE_CYCLE) + IRELIA_BLADE_CYCLE) % IRELIA_BLADE_CYCLE;
  const t = clamp((loop - IRELIA_BLADE_FLIGHT_START) / IRELIA_BLADE_FLIGHT_SECONDS);
  const phase = smoother(t);
  const center = pathPoint(phase);
  const bob = .006 * Math.sin(TAU * loop / IRELIA_BLADE_CYCLE);
  const reach = (1 - Math.cos(TAU * phase)) / 2;
  const bank = .18 * Math.sin(TAU * phase) - .12 * reach;
  const zoom = .95 + .10 * reach;
  const c = Math.cos(bank), s = Math.sin(bank);
  const deployed = smoother(clamp(phase / .17)) * smoother(clamp((1 - phase) / .17));
  const dock = 1 - deployed;
  const distance = distanceAt(phase);
  const samples = TRAIL_OFFSETS.map(offset => pathPoint(phaseAtDistance(distance + offset * deployed)));
  const meanX = samples.reduce((total, p) => total + p.x, 0) / samples.length;
  const meanY = samples.reduce((total, p) => total + p.y, 0) / samples.length;
  return FAN.map(([dx, dy], id) => {
    const p = samples[id];
    const restTurn = bank - (phase >= .5 ? TAU : 0);
    const normal = p.heading - 3 * Math.PI / 2;
    return {
      id,
      x: center.x + .22 * dock + lerp(zoom * (dx * c - dy * s), p.x - meanX, deployed),
      y: center.y + .08 * dock + bob + lerp(zoom * (dx * s + dy * c), p.y - meanY, deployed),
      // The long axis goes across the path like the four red marks, not tip-first.
      turn: phase === 1 ? 0 : lerp(restTurn, normal - IRELIA_BLADE_AXES[id], deployed),
      scale: zoom,
      front: deployed > .001 ? p.front : center.front,
      heading: p.heading,
    };
  });
}

const sinceByActor = new WeakMap<object, { start: number; last: number }>();
export function ireliaBladeAge(actor: object, time: number): number {
  let age = sinceByActor.get(actor);
  if (!age || time < age.last || time - age.last > .5) {
    age = { start: time, last: time };
    sinceByActor.set(actor, age);
  }
  age.last = time;
  return time - age.start;
}

let sprites: HTMLCanvasElement[] | undefined;
function getBladeSprites() {
  if (sprites) return sprites;
  const sheet = getCachedImage(IRELIA_BLADES_SRC);
  if (!sheet || typeof document === 'undefined') return undefined;
  const blades: HTMLCanvasElement[] = [];
  for (const [sx, sy, w, h, mask] of SOURCE) {
    const sprite = document.createElement('canvas');
    sprite.width = w; sprite.height = h;
    const ctx = sprite.getContext('2d');
    if (!ctx) return undefined;
    ctx.beginPath();
    mask.forEach(([x,y], i) => i === 0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y));
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(sheet, sx, sy, w, h, 0, 0, w, h);
    blades.push(sprite);
  }
  sprites = blades;
  return sprites;
}

const BLADE_DRAW_RATIO = .00195;

export function ireliaBladeVerticalSpan(id: number, size: number, scale: number, turn: number, stretch = 1) {
  const [, , w, h, mask] = SOURCE[id];
  const sin = Math.sin(turn), cos = Math.cos(turn);
  const factor = size * BLADE_DRAW_RATIO * scale * stretch;
  const ys = mask.map(([x, y]) => ((x - w / 2) * sin + (y - h / 2) * cos) * factor);
  return { top: Math.min(...ys), bottom: Math.max(...ys) };
}

export function drawIreliaBlades(
  ctx: CanvasRenderingContext2D, poses: ReturnType<typeof ireliaBladePoses>, size: number, front: boolean, verticalStretch = 1,
): void {
  const blades = getBladeSprites();
  if (!blades) return;
  for (const pose of poses) {
    if (pose.front !== front) continue;
    const image = blades[pose.id];
    // Keep the supplied silhouette proportions; mirror only with the character.
    const scale = size * BLADE_DRAW_RATIO * pose.scale;
    const w = image.width * scale, h = image.height * scale;
    ctx.save();
    ctx.translate(pose.x * size, pose.y * size);
    if (verticalStretch !== 1) ctx.scale(1, verticalStretch);
    ctx.rotate(pose.turn);
    if (!front) ctx.globalAlpha *= .88;
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}

let glowingSprites: (HTMLCanvasElement | undefined)[] = [];
/** Reuses the isolated blade silhouette, recolored blue-white only for R. */
export function drawIreliaGlowingBlade(ctx: CanvasRenderingContext2D, id: number, x: number, y: number, length: number, heading: number) {
  const source = getBladeSprites()?.[id];
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = '#859aff';
  ctx.shadowBlur = 7;
  if (source) {
    let glow = glowingSprites[id];
    if (!glow) {
      glow = document.createElement('canvas');
      glow.width = source.width; glow.height = source.height;
      const scratch = glow.getContext('2d');
      if (scratch) {
        scratch.drawImage(source, 0, 0);
        scratch.globalCompositeOperation = 'source-in';
        const steel = scratch.createLinearGradient(0,0,glow.width,0);
        steel.addColorStop(0,'#8299fa'); steel.addColorStop(.46,'#eef4ff');
        steel.addColorStop(.60,'#9bb7ff'); steel.addColorStop(1,'#fbffff');
        scratch.fillStyle = steel;
        scratch.fillRect(0,0,glow.width,glow.height);
        glowingSprites[id] = glow;
      }
    }
    const image = glowingSprites[id] ?? source;
    const scale = length / Math.hypot(image.width, image.height);
    const w = image.width * scale, h = image.height * scale;
    ctx.rotate(heading - IRELIA_BLADE_AXES[id]);
    ctx.drawImage(image, -w/2, -h/2, w,h);
  } else {
    // Small light silhouette while the original blade art decodes.
    ctx.rotate(heading);
    ctx.fillStyle = '#e3edff';
    ctx.beginPath(); ctx.moveTo(length*.52,0); ctx.lineTo(-length*.21,-length*.11);
    ctx.lineTo(-length*.5,0); ctx.lineTo(-length*.21,length*.11); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
