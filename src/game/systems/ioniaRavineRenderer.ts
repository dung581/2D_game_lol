import type { Platform } from '../types';
import { getCachedImage } from './imageCache';

const ROCK = '/assets/terrain/ionia-ravine/rock-face.svg';
const MOSS = '/assets/terrain/ionia-ravine/moss-cap.svg';

export function drawIoniaRavineMist(ctx: CanvasRenderingContext2D, width: number, height: number, cameraY: number): void {
  // Lower elevations sit in fog. The summit keeps its original clear view.
  const veil = Math.min(0.34, Math.max(0.08, (cameraY + height - 590) / 1550));
  const gradient = ctx.createLinearGradient(0, height * 0.46, 0, height);
  gradient.addColorStop(0, 'rgba(129,166,165,0)');
  gradient.addColorStop(0.72, `rgba(101,146,145,${veil})`);
  gradient.addColorStop(1, `rgba(42,74,84,${veil})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, height * 0.46, width, height * 0.54);
}

export function drawIoniaRavinePlatform(
  ctx: CanvasRenderingContext2D, plat: Platform, cameraX: number, viewWidth: number, natural = false,
): void {
  const { x, y, w, h } = plat;
  const left = Math.max(x, cameraX - 8);
  const right = Math.min(x + w, cameraX + viewWidth + 8);
  if (left >= right) return;

  ctx.save();
  ctx.translate(0, y);
  // The landing line stays on the collision surface; only moss can extend above it.
  const grip = Math.min(12, h * 0.2);
  const profile = natural ? [8, 22, 31, 13][Math.floor(x / 69) % 4] : 10;
  const taper = natural ? Math.min(70, profile * 2.1) : 20;
  ctx.beginPath();
  ctx.moveTo(x, -8);
  ctx.lineTo(x + w, -8);
  ctx.lineTo(x + w, grip);
  ctx.lineTo(x + w - profile, h * 0.37);
  ctx.lineTo(x + w - 3, h * 0.63);
  ctx.lineTo(x + w - taper, h);
  ctx.lineTo(x + (natural ? taper * .52 : 14), h);
  ctx.lineTo(x + 5, h * 0.67);
  ctx.lineTo(x + (natural ? profile * .8 : 14), h * 0.42);
  ctx.lineTo(x, grip);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#364b51';
  ctx.fillRect(left, 0, right - left, h);
  const rock = getCachedImage(ROCK);
  if (rock) {
    const stagger = Math.floor(x / 17) % 91;
    const start = x - stagger + Math.floor((left - x + stagger) / 256) * 256;
    for (let at = start; at < right; at += 256) {
      for (let down = 0; down < h; down += 192) ctx.drawImage(rock, at, down, 256, 192);
    }
  }

  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(8,20,24,0)');
  shade.addColorStop(1, 'rgba(8,20,24,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(left, 0, right - left, h);

  const moss = getCachedImage(MOSS);
  if (moss) {
    const start = x + Math.floor((left - x) / 160) * 160;
    for (let at = start; at < right; at += 160) ctx.drawImage(moss, at, -8, 160, 34);
  } else {
    ctx.fillStyle = '#697e60';
    ctx.fillRect(left, 0, right - left, 8);
  }
  // Thin, continuous landing cue works even while textures are loading.
  ctx.fillStyle = '#a6b88a';
  ctx.fillRect(left, 0, right - left, 1.5);
  ctx.restore();
  if (natural) drawRavineDecor(ctx, plat, left, right);
}

/** Visual only: these pebbles and moss patches never enter the platform list. */
function drawRavineDecor(ctx: CanvasRenderingContext2D, plat: Platform, left: number, right: number) {
  const { x, y, w } = plat;
  ctx.save();
  for (let i = 0; i < Math.ceil(w / 156); i++) {
    const seed = ((Math.imul(x + 71, 449) + Math.imul(i + 17, 2389)) >>> 0) % 977;
    const at = x + 37 + i * 156 + seed % 67;
    if (at > x + w - 35 || at < left - 32 || at > right + 32) continue;
    const width = 9 + seed % 15, height = 5 + seed % 8;
    const moss = 10 + seed % 15;
    ctx.fillStyle = '#516e58';
    ctx.beginPath(); ctx.ellipse(at + 3, y + 5, moss, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#77916b';
    ctx.beginPath(); ctx.ellipse(at - 2, y + 3, moss * .72, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = seed % 2 ? '#515f62' : '#607074';
    ctx.beginPath();
    ctx.moveTo(at - width * .58, y); ctx.lineTo(at - width * .29, y - height * .77);
    ctx.lineTo(at + width * .17, y - height); ctx.lineTo(at + width * .48, y - height * .55);
    ctx.lineTo(at + width * .54, y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#829183'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(at - width * .28,y - height * .73); ctx.lineTo(at + width * .16,y - height * .92); ctx.stroke();
  }
  ctx.restore();
}
