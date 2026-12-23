import type { RegionDef, RegionId } from '../types';

type Scene = {
  alpha: number; framing: number; rate: number; fallback: string;
  cap: string; light: string; layer: string; face: string; shadow: string;
  trim: string; accent: string; mist: string;
};

const IONIA_BG = '/src/assets/images/region_ionia_bg_1797381566781.webp';

export const CAMPAIGN_SCENES: Partial<Record<RegionId, Scene>> = {
  ionia_village: { alpha: .86, framing: .22, rate: .26, fallback: IONIA_BG, cap: '#7e8460', light: '#b3b38a',
    layer: '#726e59', face: '#4d5851', shadow: '#283d40', trim: '#8e6550', accent: '#e6a685', mist: '89,132,126' },
  ionia_forest: { alpha: .83, framing: .20, rate: .27, fallback: IONIA_BG, cap: '#456b56', light: '#80ac89',
    layer: '#365650', face: '#30454a', shadow: '#152b35', trim: '#465642', accent: '#89d6c4', mist: '52,122,118' },
  ionia_wind_temple: { alpha:.87, framing:.20, rate:.26, fallback:IONIA_BG, cap:'#53675c', light:'#a2bd9d',
    layer:'#455951', face:'#344753', shadow:'#172b34', trim:'#79694c', accent:'#c6b080', mist:'62,116,114' },
  ionia_spirit_falls: { alpha:.93, framing:.27, rate:.25, fallback:IONIA_BG, cap:'#406459', light:'#8fb492',
    layer:'#37535a', face:'#314353', shadow:'#18283b', trim:'#5c7777', accent:'#8ae9de', mist:'60,133,147' },
  ionia_border_gate: {alpha:.94,framing:.27,rate:.27,fallback:IONIA_BG,cap:'#65756a',light:'#b3bc8f',
    layer:'#4d5f54',face:'#38463b',shadow:'#1f302e',trim:'#857c59',accent:'#f5c97c',mist:'107,144,114'},
  noxus_bastion: { alpha: .88, framing: .24, rate: .29, fallback: '/src/assets/images/region_noxus_bg_1797381566853.webp',
    cap: '#665656', light: '#ac8881', layer: '#584349', face: '#41353d', shadow: '#261f2b', trim: '#6c453c', accent: '#d8896a', mist: '117,70,70' },
  shurima_ruins: { alpha: .88, framing: .28, rate: .28, fallback: '/src/assets/images/region_shurima_bg_1797381567048.webp',
    cap: '#c19a66', light: '#e1be82', layer: '#ad7954', face: '#8d5c43', shadow: '#4b3330', trim: '#a77951', accent: '#6f9e93', mist: '167,109,67' },
};

function inView(x: number, cameraX: number, width: number) {
  return x >= cameraX - 170 && x <= cameraX + width + 170;
}

function poly(ctx: CanvasRenderingContext2D, color: string, points: number[]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function lantern(ctx: CanvasRenderingContext2D, x: number, y: number, color: string) {
  ctx.fillStyle = '#41544e';
  ctx.fillRect(x - 3, y - 55, 6, 53);
  poly(ctx, '#41544e', [x - 16, y - 55, x, y - 65, x + 16, y - 55]);
  ctx.fillStyle = 'rgba(41,59,53,.85)';
  ctx.fillRect(x - 9, y - 54, 18, 23);
  ctx.fillStyle = color;
  ctx.fillRect(x - 5, y - 51, 10, 14);
}

export function drawCampaignSetDressing(
  ctx: CanvasRenderingContext2D, region: RegionDef, cameraX: number, vw: number, time: number,
) {
  const p = CAMPAIGN_SCENES[region.id];
  if (!p) return;
  for (let index = 1; index <= 5; index++) {
    const x = region.width * (index / 6) - 24;
    const y = (region.id==='ionia_wind_temple'||region.id==='ionia_spirit_falls'||region.id==='ionia_border_gate') ? (region.platforms.find(p=>!p.oneWay && x>=p.x && x<p.x+p.w)?.y??region.groundY) : region.groundY;
    if (!inView(x, cameraX, vw) || region.portals.some((portal) => Math.abs(x - portal.x) < 115)
      || region.npcs.some((npc) => Math.abs(x - npc.x) < 105)) continue;
    ctx.save();
    ctx.globalAlpha = .5;
    if (region.id === 'ionia_village' || region.id === 'ionia_wind_temple' || region.id==='ionia_border_gate') {
      lantern(ctx, x, y, p.accent);
      ctx.strokeStyle = '#677750';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x - 22, y);
      ctx.quadraticCurveTo(x - 25, y - 16, x - 32, y - 18);
      ctx.moveTo(x + 16, y - 2);
      ctx.quadraticCurveTo(x + 21, y - 14, x + 29, y - 17);
      ctx.stroke();
    } else if (region.id === 'ionia_forest' || region.id==='ionia_spirit_falls') {
      for (let f = -2; f <= 2; f++) {
        const dx = f * 8;
        ctx.fillStyle = f % 2 ? p.cap : p.light;
        ctx.beginPath();
        ctx.moveTo(x + dx, y);
        ctx.quadraticCurveTo(x + dx - 16, y - 10, x + dx * 1.25 - 7, y - 21 + Math.abs(f) * 5);
        ctx.quadraticCurveTo(x + dx + 6, y - 11, x + dx, y);
        ctx.fill();
      }
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.arc(x + 10, y - 22 + Math.sin(time * 1.5 + index) * 4, 2.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (region.id === 'noxus_bastion') {
      poly(ctx, '#30252b', [x - 17, y, x - 12, y - 14, x - 3, y - 16, x - 3, y - 128, x + 3, y - 133, x + 4, y - 15, x + 12, y - 10, x + 16, y]);
      const sway = Math.sin(time * 1.9 + index) * 6;
      poly(ctx, '#823e45', [x + 3, y - 119, x + 29, y - 113, x + 27 + sway, y - 60, x + 16 + sway, y - 70, x + 6, y - 63]);
      poly(ctx, p.accent, [x + 9, y - 112, x + 15, y - 112, x + 19, y - 90, x + 12, y - 96]);
    } else {
      poly(ctx, p.shadow, [x - 26, y, x - 17, y - 12, x - 8, y - 12, x - 10, y - 66, x + 2, y - 77, x + 14, y - 70, x + 11, y - 12, x + 26, y - 7, x + 28, y]);
      poly(ctx, p.cap, [x - 8, y - 64, x + 3, y - 72, x + 9, y - 67, x + 5, y - 16, x - 6, y - 13]);
      poly(ctx, p.accent, [x - 6, y - 50, x + 5, y - 52, x + 6, y - 48, x - 6, y - 46]);
    }
    ctx.restore();
  }
}

export function drawCampaignHaze(ctx: CanvasRenderingContext2D, regionId: RegionId, w: number, h: number) {
  const scene = CAMPAIGN_SCENES[regionId];
  if (!scene) return;
  const fade = ctx.createLinearGradient(0, .55 * h, 0, h);
  fade.addColorStop(0, `rgba(${scene.mist},0)`);
  fade.addColorStop(.7, `rgba(${scene.mist},.14)`);
  fade.addColorStop(1, `rgba(${scene.mist},.25)`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, .55 * h, w, .45 * h);
}
