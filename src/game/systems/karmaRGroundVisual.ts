import { getCachedImage } from './imageCache';

export const KARMA_R_GROUND_SRC = '/assets/karma/effects/mantra-ground.webp';
const COLS = 6, FRAMES = 24, CELL_W = 256, CELL_H = 144, FPS = 30;
const FLOOR_ANCHOR = 83;
const SIZE_IN_BODY_WIDTHS = 1.28;

const MANTRA_MINT_RAMP: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 0, 0],
  [60, 26, 74, 40],
  [88, 51, 112, 76],
  [122, 67, 144, 106],
  [160, 97, 178, 140],
  [198, 134, 218, 175],
  [232, 189, 242, 207],
  [255, 246, 255, 250],
];
let mintAtlas: CanvasImageSource | undefined;

function getMintMantraAtlas(): CanvasImageSource | undefined {
  if (mintAtlas) return mintAtlas;
  if (typeof Image === 'undefined') return;
  const image = getCachedImage(KARMA_R_GROUND_SRC);
  if (!image || image.naturalWidth !== COLS * CELL_W || image.naturalHeight !== FRAMES / COLS * CELL_H) return;
  if (typeof document === 'undefined') return image;

  // Recolor the game texture once, retaining the original transparency and motion.
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return image;
  context.drawImage(image, 0, 0);
  const frame = context.getImageData(0, 0, canvas.width, canvas.height);
  const lut = new Uint8ClampedArray(256 * 3);
  let j = 0;
  for (let y = 0; y < 256; y++) {
    while (y > MANTRA_MINT_RAMP[j + 1][0]) j++;
    const lo = MANTRA_MINT_RAMP[j], hi = MANTRA_MINT_RAMP[j + 1], t = (y - lo[0]) / (hi[0] - lo[0]);
    for (let c = 0; c < 3; c++) lut[y * 3 + c] = lo[c + 1] + (hi[c + 1] - lo[c + 1]) * t;
  }
  const rgba = frame.data;
  for (let i = 0; i < rgba.length; i += 4) {
    if (!rgba[i + 3]) continue;
    const k = ((54 * rgba[i] + 183 * rgba[i + 1] + 19 * rgba[i + 2]) >> 8) * 3;
    rgba[i] = lut[k];
    rgba[i + 1] = lut[k + 1];
    rgba[i + 2] = lut[k + 2];
  }
  context.putImageData(frame, 0, 0);
  canvas.dataset.karmaMantraMintAtlas = 'true';
  return mintAtlas = canvas;
}

export function sampleKarmaRGroundEffect(elapsed: number) {
  const frame = Math.floor(Math.max(0, elapsed) * FPS + 1e-9) % FRAMES;
  return { sx: (frame % COLS) * CELL_W, sy: Math.floor(frame / COLS) * CELL_H };
}

export function prewarmKarmaRGroundEffect(): void {
  getMintMantraAtlas();
}

const MANTRA_ORBIT_SECONDS = 1.1;
const FULL_TURN = Math.PI * 2;
const TOP_CLOCK_ANGLE = -Math.PI / 2;
const ORBIT_RADIUS_X = 101;
const ORBIT_RADIUS_Y = 28;

export function sampleMantraFlameOrbit(elapsed: number, runner: number) {
  const cycle = (Math.max(0, elapsed) / MANTRA_ORBIT_SECONDS) % 1;
  const towardBottom = cycle < .5;
  const side = runner === 0 ? 1 : -1;
  const progress = (1 - Math.cos(cycle * FULL_TURN)) / 2;
  const angle = TOP_CLOCK_ANGLE + side * Math.PI * progress;
  const direction = towardBottom ? side : -side;
  const travel = Math.PI * (towardBottom ? progress : 1 - progress);
  return { angle, direction, travel, x: Math.cos(angle) * ORBIT_RADIUS_X, y: Math.sin(angle) * ORBIT_RADIUS_Y };
}

function drawMantraFlameOrbit(ctx: CanvasRenderingContext2D, centerX: number, floor: number, scale: number, elapsed: number): void {
  const cx = centerX, cy = floor + 2 * scale;
  const rx = ORBIT_RADIUS_X * scale, ry = ORBIT_RADIUS_Y * scale;
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const phase = sampleMantraFlameOrbit(elapsed, i);
    const depth = (Math.sin(phase.angle) + 1) / 2;
    const x = cx + phase.x * scale, y = cy + phase.y * scale;
    ctx.globalAlpha = .64 + depth * .22;
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.strokeStyle = ['#2d9373', '#55c99a', '#9df1c8', '#dcffed'][k];
      ctx.lineWidth = scale * (1.8 + k * .55);
      const tail = Math.min(phase.travel, .63 - k * .15);
      const tip = Math.min(phase.travel, .47 - k * .15);
      if (tail <= tip) continue;
      ctx.ellipse(cx, cy, rx, ry, 0,
        phase.angle - phase.direction * tail, phase.angle - phase.direction * tip, phase.direction < 0);
      ctx.stroke();
    }

    // Upright flame head stays small, with the near arc slightly larger than the far arc.
    const unit = scale * (.72 + depth * .34);
    const lean = -Math.sin(phase.angle) * phase.direction * 3;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    ctx.fillStyle = '#45bc94';
    ctx.beginPath();
    ctx.moveTo(-7, -2);
    ctx.bezierCurveTo(-8, -11, 1 + lean, -10, 1 + lean, -21);
    ctx.bezierCurveTo(11 + lean, -16, 2, -11, 6, -11);
    ctx.bezierCurveTo(13, -6, 8, 2, 0, 2);
    ctx.bezierCurveTo(-3, 2, -6, 0, -7, -2);
    ctx.fill();
    ctx.fillStyle = '#d9ffeb';
    ctx.beginPath();
    ctx.moveTo(-3, -3);
    ctx.bezierCurveTo(-4, -7, 2, -9, 3, -13);
    ctx.bezierCurveTo(9, -4, 6, 0, 1, 0);
    ctx.bezierCurveTo(-2, 0, -3, -1, -3, -3);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

const MANTRA_AURORA_STRANDS = 28;
const mantraAuroraTextures: Partial<Record<'mint'|'red',HTMLCanvasElement>> = {};

function getMantraAuroraTexture(color:'mint'|'red'): HTMLCanvasElement | undefined {
  if (mantraAuroraTextures[color]) return mantraAuroraTextures[color];
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = 20;
  canvas.height = 72;
  const c = canvas.getContext('2d');
  if (!c) return;
  const vertical = c.createLinearGradient(0, 0, 0, canvas.height);
  vertical.addColorStop(0, color==='red' ? 'rgba(157, 41, 65, 0)' : 'rgba(41, 157, 133, 0)');
  vertical.addColorStop(.28, color==='red' ? 'rgba(168, 50, 73, .11)' : 'rgba(50, 168, 144, .11)');
  vertical.addColorStop(.56, color==='red' ? 'rgba(194, 66, 92, .30)' : 'rgba(66, 194, 153, .30)');
  vertical.addColorStop(.74, color==='red' ? 'rgba(231, 123, 135, .59)' : 'rgba(123, 231, 175, .59)');
  vertical.addColorStop(.84, color==='red' ? 'rgba(244, 142, 151, .83)' : 'rgba(142, 244, 178, .83)');
  vertical.addColorStop(.91, color==='red' ? 'rgba(216, 98, 114, .39)' : 'rgba(98, 216, 163, .39)');
  vertical.addColorStop(1, color==='red' ? 'rgba(192, 69, 90, 0)' : 'rgba(69, 192, 157, 0)');
  c.fillStyle = vertical;
  c.fillRect(0, 0, canvas.width, canvas.height);

  // Feather both sides so neighboring rays merge into a translucent curtain.
  const feather = c.createLinearGradient(0, 0, canvas.width, 0);
  feather.addColorStop(0, 'transparent');
  feather.addColorStop(.45, '#fff');
  feather.addColorStop(.55, '#fff');
  feather.addColorStop(1, 'transparent');
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = feather;
  c.fillRect(0, 0, canvas.width, canvas.height);
  canvas.dataset.karmaMantraAurora = 'true';
  return mantraAuroraTextures[color] = canvas;
}

export function sampleMantraAuroraStrand(elapsed: number, fraction: number) {
  const u = fraction * 2 - 1;
  const phase = elapsed * 3.1;
  const fold = Math.sin(u * 5.4 - phase);
  const drift = Math.sin(phase * .57);
  return {
    x: u * .54 + .035 * fold + .02 * drift,
    base: -.09 + .033 * Math.sin(u * 3.3 + phase * .68) + .026 * fold + .014 * drift,
    height: .95 + .09 * (fold * .5 + .5) + .032 * Math.sin(u * 13 - phase * 1.3),
    alpha: Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.2), .50) * (.28 + .24 * (fold * .5 + .5)),
  };
}

export function drawMantraAurora(ctx: CanvasRenderingContext2D, x: number, floor: number, body: number, elapsed: number, color:'mint'|'red'='mint'): void {
  const strand = getMantraAuroraTexture(color);
  if (!strand) return;
  ctx.save();
  const opacity = ctx.globalAlpha;
  const width = body * .108;
  for (let i = 0; i < MANTRA_AURORA_STRANDS; i++) {
    const s = sampleMantraAuroraStrand(elapsed, (i + .5) / MANTRA_AURORA_STRANDS);
    const h = body * s.height;
    ctx.globalAlpha = opacity * s.alpha;
    ctx.drawImage(strand, x + body * s.x - width / 2, floor - body * s.base - h, width, h);
  }
  ctx.restore();
}

/** Same soft aurora material, now projected around the Yone body as a rotating partial cylinder. */
export const YONE_AURORA_ORBIT_SECONDS = 5;
const YONE_AURORA_STRANDS = 24;
export function sampleYoneAuroraOrbit(elapsed:number,fraction:number) {
  const u=Math.max(0,Math.min(1,fraction));
  const angle=elapsed*2*Math.PI/YONE_AURORA_ORBIT_SECONDS+(u-.5)*Math.PI*1.15;
  const depth=Math.sin(angle);
  const fold=Math.sin(u*5.4-elapsed*1.3);
  const taper=Math.sin(Math.PI*u)**.6;
  return {x:Math.cos(angle)*.40,base:-depth*.105,
    height:(.77+.18*taper+.045*fold),alpha:taper*(.48+.14*depth),front:depth>=0};
}

export function drawYoneOrbitAurora(ctx:CanvasRenderingContext2D,x:number,floor:number,body:number,elapsed:number,opacity:number,front:boolean):void {
  const strand=getMantraAuroraTexture('red');
  if(!strand||opacity<=0)return;
  ctx.save();
  const incoming=ctx.globalAlpha;
  for(let i=0;i<YONE_AURORA_STRANDS;i++){
    const s=sampleYoneAuroraOrbit(elapsed,(i+.5)/YONE_AURORA_STRANDS);
    if(s.front!==front)continue;
    const h=body*s.height,w=body*.10;
    ctx.globalAlpha=incoming*opacity*s.alpha;
    ctx.drawImage(strand,x+body*s.x-w/2,floor+body*s.base-h,w,h);
  }
  ctx.restore();
}

/** Follow the current foot position; the caller draws only while Mantra is armed. */
export function drawKarmaRGroundEffect(ctx: CanvasRenderingContext2D, x: number, floor: number, bodySize: number, elapsed: number): void {
  const image = getMintMantraAtlas();
  if (!image) return;
  const pose = sampleKarmaRGroundEffect(elapsed);
  const scale = bodySize * SIZE_IN_BODY_WIDTHS / CELL_W;
  ctx.drawImage(image, pose.sx, pose.sy, CELL_W, CELL_H,
    x - CELL_W * scale / 2, floor - FLOOR_ANCHOR * scale, CELL_W * scale, CELL_H * scale);
  drawMantraAurora(ctx, x, floor, bodySize, elapsed);
  drawMantraFlameOrbit(ctx, x, floor, scale, elapsed);
}
