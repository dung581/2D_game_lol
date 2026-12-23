import type { Platform, RegionId } from '../types';
import { getCachedImage } from './imageCache';

const ASSET_ROOT = '/assets/terrain/campaign/materials/';
type Theme = {
  material: string; cap: string; capLight: string; joint: string;
  rimLight: string; rim: string; rimShade: string;
  front: string; bottom: string; arch: string; accent: string; growth?: string;
};

const THEMES = {
  ionia_village: { material: 'stone-tiles-02.webp', cap: '#686674', capLight: '#a8a4b2', joint: '#34323e',
    rimLight: '#cb7775', rim: '#a54c4e', rimShade: '#632c35', front: '#424451', bottom: '#253044', arch: '#1c2638', accent: '#d58c85', growth: '#818761' },
  ionia_forest: { material: 'mossy-sandstone.webp', cap: '#556858', capLight: '#99a68a', joint: '#263c35',
    rimLight: '#92a66e', rim: '#607a52', rimShade: '#364f3d', front: '#3a5147', bottom: '#182e31', arch: '#142826', accent: '#8fbd9e', growth: '#849964' },
  ionia_wind_temple: {material:'mossy-sandstone.webp',cap:'#687b6a',capLight:'#adbfa0',joint:'#354a3e',
    rimLight:'#b2b78b',rim:'#748561',rimShade:'#47564b',front:'#475d5a',bottom:'#243a46',arch:'#243036',accent:'#b2c9a7',growth:'#80966b'},
  ionia_spirit_falls: {material:'mossy-sandstone.webp',cap:'#397263',capLight:'#93bc93',joint:'#274c4c',
    rimLight:'#91b59e',rim:'#5d8b79',rimShade:'#304f5a',front:'#3b5260',bottom:'#182d3e',arch:'#1a3040',accent:'#88e4dd',growth:'#719b78'},
  ionia_border_gate: {material:'mossy-sandstone.webp',cap:'#7a7963',capLight:'#c2ba98',joint:'#465346',
    rimLight:'#cbba8a',rim:'#8d8c64',rimShade:'#4e6153',front:'#566958',bottom:'#27372d',arch:'#25342b',accent:'#d9bd7a',growth:'#83946c'},
  noxus_bastion: { material: 'red-sandstone-tiles.webp', cap: '#696067', capLight: '#a9939a', joint: '#30232d',
    rimLight: '#b57764', rim: '#784547', rimShade: '#49272f', front: '#514249', bottom: '#281e29', arch: '#231a23', accent: '#c0816a' },
  shurima_ruins: { material: 'seaworn-sandstone-brick.webp', cap: '#ab8257', capLight: '#e5bc7c', joint: '#6a503e',
    rimLight: '#edb871', rim: '#be8752', rimShade: '#8b5a3b', front: '#9a704f', bottom: '#60443b', arch: '#624439', accent: '#74a99f' },
} as const satisfies Partial<Record<RegionId, Theme>>;

type DepthRegion = keyof typeof THEMES;
function isDepthRegion(id: RegionId): id is DepthRegion { return Object.hasOwn(THEMES, id); }

export function getCampaignTerrainMaterial(id: RegionId): string | undefined {
  return isDepthRegion(id) ? ASSET_ROOT + THEMES[id].material : undefined;
}

function polygon(ctx: CanvasRenderingContext2D, points: number[]): void {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
}

function blend(ctx: CanvasRenderingContext2D, top: number, bottom: number, a: string, b: string) {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  gradient.addColorStop(0, a);
  gradient.addColorStop(1, b);
  return gradient;
}

function tiled(ctx: CanvasRenderingContext2D, left: number, right: number, y: number, h: number, sheet: HTMLImageElement | null, width: number, alpha: number): void {
  if (!sheet || h <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let x = Math.floor(left / width) * width; x < right; x += width) {
    ctx.drawImage(sheet, x, y, width, h);
  }
  ctx.restore();
}

function stoneArches(ctx: CanvasRenderingContext2D, left: number, right: number, y: number, bottom: number, p: Theme, shurima: boolean): void {
  const interval = shurima ? 266 : 238;
  for (let x = Math.floor((left - interval / 2) / interval) * interval + interval / 2; x < right + interval / 2; x += interval) {
    const r = shurima ? 81 : 77;
    const spring = y + 96;
    ctx.fillStyle = p.arch;
    ctx.beginPath();
    ctx.moveTo(x - r, bottom);
    ctx.lineTo(x - r, spring);
    ctx.arc(x, spring, r, Math.PI, Math.PI * 2);
    ctx.lineTo(x + r, bottom);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.front;
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(x, spring, r + 5, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = p.rimShade;
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, spring, r + 13, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha *= .5;
    ctx.beginPath();
    for (let ix = 0; ix <= 10; ++ix) {
      const a = Math.PI + Math.PI * ix / 10;
      ctx.moveTo(x + Math.cos(a) * r, spring + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a) * (r + 13), spring + Math.sin(a) * (r + 13));
    }
    ctx.stroke();
    ctx.globalAlpha *= 2;
    if (shurima) {
      ctx.fillStyle = p.accent;
      polygon(ctx, [x + 111, y + 28, x + 119, y + 18, x + 127, y + 28, x + 119, y + 38]); ctx.fill();
    }
  }
}

function floorTrim(ctx: CanvasRenderingContext2D, left: number, right: number, y: number, p: Theme, id: DepthRegion): void {
  for (let x = Math.floor(left / 124) * 124; x < right; x += 124) {
    ctx.fillStyle = p.rimShade;
    ctx.fillRect(x + 119, y + 2, 2.5, 10);
    ctx.fillStyle = p.rimLight;
    ctx.fillRect(x + 4, y + 2, 109, 1.4);
    if (id === 'noxus_bastion') {
      ctx.fillStyle = p.accent;
      ctx.beginPath(); ctx.arc(x + 9, y + 7, 2, 0, Math.PI * 2); ctx.arc(x + 112, y + 7, 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.rimShade;
      polygon(ctx, [x + 40, y + 15, x + 63, y + 34, x + 84, y + 15]); ctx.fill();
    }
  }
  if (id === 'ionia_village') {
    for (let x = Math.floor((left - 265) / 520) * 520 + 265; x < right + 85; x += 520) {
      ctx.fillStyle = p.rimShade;
      polygon(ctx, [x - 74, y + 1, x + 74, y + 1, x + 54, y + 16, x + 24, y + 22, x, y + 42, x - 24, y + 22, x - 54, y + 16]); ctx.fill();
      ctx.strokeStyle = p.rimLight; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 72, y + 2); ctx.quadraticCurveTo(x - 32, y + 4, x - 20, y + 15);
      ctx.arc(x, y + 20, 12, -2.5, 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 16, y + 15); ctx.quadraticCurveTo(x + 28, y + 4, x + 70, y + 2); ctx.stroke();
    }
  }
}

function growth(ctx: CanvasRenderingContext2D, left: number, right: number, y: number, p: Theme, id: DepthRegion): void {
  if (!p.growth) return;
  const period = id === 'ionia_village' ? 370 : 202;
  ctx.strokeStyle = p.growth; ctx.fillStyle = p.growth;
  for (let x = Math.floor(left / period) * period + 55; x < right + 20; x += period) {
    for (let i = 0; i < 6; ++i) {
      const dx = x + i * 6, len = 12 + i % 4 * 7;
      ctx.lineWidth = i % 2 + 1;
      ctx.beginPath(); ctx.moveTo(dx, y + 4); ctx.quadraticCurveTo(dx + 13, y + 13, dx + 5, y + len); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(dx + 3, y + 6 + i % 3 * 4, 5, 2.8, -.48, 0, Math.PI * 2); ctx.fill();
    }
  }
}

/** Render-only. y remains the exact gameplay support line; deck thickness straddles it for an oblique read. */
export function drawCampaignTerrainDepth(ctx: CanvasRenderingContext2D, plat: Readonly<Platform>, id: RegionId, cameraX: number, viewWidth: number): boolean {
  if (!isDepthRegion(id)) return false;
  const { x, y, w, h, oneWay, style } = plat;
  const end = x + w;
  const left = Math.max(x, cameraX - 32), right = Math.min(end, cameraX + viewWidth + 32);
  if (left >= right) return true;
  const p: Theme = THEMES[id];
  const elevated = oneWay || h <= 32;
  const wood = elevated && style === 'wood';
  const top = y - (elevated ? 8 : id === 'ionia_village' ? 37 : 29);
  const front = y + (elevated ? 5 : 15);
  const bottom = y + h;
  const sheet = typeof Image === 'undefined' ? null : getCachedImage(ASSET_ROOT + p.material);
  ctx.save();
  polygon(ctx, [x, top + (elevated ? 2 : 0), end, top, end, front, end - (elevated ? 13 : 0), bottom, x + (elevated ? 13 : 0), bottom, x, front]);
  ctx.clip();

  ctx.fillStyle = blend(ctx, front, bottom, wood ? '#645140' : p.front, wood ? '#333c34' : p.bottom);
  ctx.fillRect(left, front, right - left, bottom - front);
  if (!wood) tiled(ctx, left, right, front, bottom - front, sheet, 282, elevated ? .15 : .19);
  if (!elevated && (id === 'ionia_village' || id === 'shurima_ruins')) {
    stoneArches(ctx, left, right, front, bottom, p, id === 'shurima_ruins');
    const shade = ctx.createLinearGradient(0, front, 0, bottom);
    shade.addColorStop(0, 'rgba(10,15,28,0)'); shade.addColorStop(1, 'rgba(10,15,28,.42)');
    ctx.fillStyle = shade; ctx.fillRect(left, front, right - left, bottom - front);
  }

  ctx.fillStyle = blend(ctx, top, front, wood ? '#665945' : p.cap, wood ? '#aa865d' : p.capLight);
  ctx.fillRect(left, top, right - left, front - top);
  if (!wood) tiled(ctx, left, right, top, front - top, sheet, elevated ? 136 : 280, .44);

  // Staggered joints get wider towards the camera, with thin lit seams.
  const rows = elevated ? 1 : 3;
  for (let row = 0; row < rows; ++row) {
    const a = top + (front - top) * (row / rows) ** 1.3;
    const b = top + (front - top) * ((row + 1) / rows) ** 1.3;
    ctx.globalAlpha *= .65;
    ctx.strokeStyle = wood ? '#5d4d3a' : p.joint; ctx.lineWidth = elevated ? .9 : 1.4;
    ctx.beginPath(); ctx.moveTo(left, a); ctx.lineTo(right, a);
    const block = elevated ? 54 : 72 + row * 14;
    for (let k = Math.floor(left / block) * block - block; k < right + block; k += block) {
      const offset = row % 2 * block * .44;
      const slant = (Math.floor(k / block) % 5 - 2) * (elevated ? 1 : 2.4);
      ctx.moveTo(k + offset, a); ctx.lineTo(k + offset + slant, b);
    }
    ctx.stroke();
    ctx.globalAlpha /= .65;
  }
  ctx.fillStyle = elevated ? (wood ? '#755a40' : p.rim) : p.rim;
  ctx.fillRect(left, front, right - left, elevated ? 5 : 12);
  ctx.fillStyle = wood ? '#bc9762' : p.rimLight;
  ctx.fillRect(left, front, right - left, elevated ? 1.7 : 2.6);
  ctx.fillStyle = p.rimShade;
  ctx.fillRect(left, front + (elevated ? 5 : 11), right - left, elevated ? 2 : 4.5);
  if (!elevated) {
    floorTrim(ctx, left, right, front, p, id);
    growth(ctx, left, right, front, p, id);
  }
  if (elevated) {
    // The thinnest bright seam stays where the character actually lands.
    ctx.globalAlpha *= .62;
    ctx.fillStyle = wood ? '#dbba79' : p.capLight;
    ctx.fillRect(left, y - 1, right - left, 1.4);
    ctx.globalAlpha /= .62;
  }
  ctx.restore();
  return true;
}
