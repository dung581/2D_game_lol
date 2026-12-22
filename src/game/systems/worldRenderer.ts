import { drawKarmaQFireball } from './karmaQVisual';
import { drawIreliaRProjectile } from './ireliaRVisual';
import { drawYoneWHitEffect } from '../champions/yoneWHitEffect';
import type {
  DropItem,
  FloatingText,
  NpcDef,
  Particle,
  Platform,
  Portal,
  Projectile,
  RegionDef,
  SlashArcEffect,
} from '../types';
import { CRITICAL_HIT_ICON_SRC, IONIA_POTION_MERCHANT_SRC } from '../worldData';
import { getCachedImage } from './imageCache';
import { CAMPAIGN_SCENES } from './campaignScenery';

const DROP_COIN_SRC = '/assets/icons/drop_coin.svg';
const HEALING_SPRITE_SHEET_SRC = '/assets/effects/poro-heal-sheet.webp';

export function drawSkyAndBackdrop(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  region: RegionDef,
  cameraX: number
): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  skyGrad.addColorStop(0, region.skyTop);
  skyGrad.addColorStop(1, region.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  const ravine = region.id === 'wasteland_prologue';
  const windBridge = region.id === 'ionia_bridge';
  const scene = CAMPAIGN_SCENES[region.id];
  const panoramic = ravine || windBridge || !!scene;
  const bgImg = getCachedImage(region.bgImage) ?? (panoramic
    ? getCachedImage(scene?.fallback ?? '/src/assets/images/region_ionia_bg_1797381566781.webp')
    : null);
  if (bgImg) {
    const imgAspect = bgImg.width / bgImg.height;
    const referenceRoute = ravine || windBridge;
    const drawH = Math.max(viewH * 1.05, 760, referenceRoute ? (viewW + 56) / imgAspect : 0);
    const drawW = drawH * imgAspect;
    const parallaxX = -(cameraX * 0.28) % drawW;
    ctx.save();
    ctx.globalAlpha = scene?.alpha ?? (windBridge ? 0.87 : ravine ? 0.76 : 0.52);
    if (panoramic) {
      // Mirror adjacent panorama tiles so the ridgelines meet at either edge.
      const drift = Math.max(0, drawW - viewW) * (scene?.framing ?? (windBridge ? 0.28 : 0.4)) + cameraX * (scene?.rate ?? (windBridge ? 0.30 : 0.22));
      const offset = referenceRoute ? Math.min(Math.max(0, drawW - viewW), drift) : drift;
      const firstTile = Math.floor(offset / drawW);
      for (let tile = firstTile, x = firstTile * drawW - offset; x < viewW; tile++, x += drawW) {
        if (tile % 2 === 0) ctx.drawImage(bgImg, x, viewH - drawH, drawW, drawH);
        else {
          ctx.save();
          ctx.translate(x + drawW, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(bgImg, 0, viewH - drawH, drawW, drawH);
          ctx.restore();
        }
      }
    } else {
      for (let x = parallaxX - drawW; x < viewW + drawW; x += drawW) {
        ctx.drawImage(bgImg, x, viewH - drawH, drawW, drawH);
      }
    }
    ctx.restore();

    const scrim = ctx.createLinearGradient(0, 0, 0, viewH);
    scrim.addColorStop(0, panoramic ? 'rgba(9, 29, 40, 0.06)' : 'rgba(7, 11, 20, 0.25)');
    scrim.addColorStop(0.65, panoramic ? 'rgba(9, 29, 40, 0.18)' : 'rgba(7, 11, 20, 0.35)');
    scrim.addColorStop(1, panoramic ? 'rgba(12, 33, 45, 0.49)' : 'rgba(7, 11, 20, 0.72)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

export function drawAmbientMotes(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  region: RegionDef,
  cameraX: number,
  time: number,
  motes: Array<{ x: number; y: number; size: number; speedX: number; speedY: number; phase: number }>
): void {
  ctx.save();
  for (const mote of motes) {
    const sx = ((mote.x - cameraX * 0.55) % (viewW + 120) + (viewW + 120)) % (viewW + 120) - 60;
    const sy = ((mote.y + Math.sin(time * 1.5 + mote.phase) * 14) % viewH + viewH) % viewH;
    ctx.globalAlpha = 0.55 + Math.sin(time * 2 + mote.phase) * 0.25;
    if (region.particleType === 'sakura') {
      ctx.fillStyle = '#f9a8d4';
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(time * 1.6 + mote.phase);
      ctx.beginPath();
      ctx.ellipse(0, 0, mote.size * 1.3, mote.size * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (region.particleType === 'spirit') {
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(sx, sy, mote.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (region.particleType === 'ember') {
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(sx, sy, mote.size * 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#fcd34d';
      ctx.fillRect(sx, sy, mote.size * 1.8, mote.size * 0.6);
    }
  }
  ctx.restore();
}

export function drawPlatform(ctx: CanvasRenderingContext2D, plat: Platform): void {
  const style = plat.style || 'stone';
  if (style === 'bridge') {
    const { x, y, w, h } = plat;
    ctx.fillStyle = '#38291e';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ab7850';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#211914';
    for (let dx = 32; dx < w; dx += 32) ctx.fillRect(x + dx, y + 5, 2, h - 5);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#776453';
    ctx.beginPath();
    ctx.moveTo(x, y - 30);
    ctx.lineTo(x + w, y - 30);
    ctx.stroke();
    ctx.fillStyle = '#635447';
    for (let dx = 14; dx < w; dx += 160) {
      ctx.fillRect(x + dx, y - 39, 6, 39 + h);
      ctx.fillRect(x + dx, y + h, 10, 105);
    }
    return;
  }

  if (plat.oneWay) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.fillRect(plat.x + 18, plat.y + plat.h, 8, 22);
    ctx.fillRect(plat.x + plat.w - 26, plat.y + plat.h, 8, 22);
  }

  const palette: Record<string, { body: string; top: string; border: string }> = {
    moss: { body: '#132024', top: '#2d6a4f', border: '#52b788' },
    wood: { body: '#3f2618', top: '#7c4d2b', border: '#b07d4f' },
    stone: { body: '#1e293b', top: '#475569', border: '#94a3b8' },
    iron: { body: '#1c1917', top: '#44403c', border: '#dc2626' },
    sandstone: { body: '#452710', top: '#b45309', border: '#fbbf24' },
  };
  const pal = palette[style] || palette.stone;

  ctx.fillStyle = pal.body;
  ctx.fillRect(plat.x, plat.y, plat.w, plat.h);

  ctx.fillStyle = pal.top;
  ctx.fillRect(plat.x, plat.y, plat.w, Math.min(10, plat.h));

  ctx.fillStyle = pal.border;
  ctx.fillRect(plat.x, plat.y, plat.w, 2);

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = plat.x + 48; x < plat.x + plat.w - 20; x += 64) {
    ctx.fillRect(x, plat.y + 3, 2, Math.min(12, plat.h - 3));
  }
}

export function drawPortal(ctx: CanvasRenderingContext2D, portal: Portal, time: number, lockReason?: string): void {
  const locked = Boolean(lockReason);
  const cx = portal.x;
  const cy = portal.y - 54;

  ctx.save();
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 56);
  grad.addColorStop(0, locked ? 'rgba(239, 68, 68, 0.55)' : 'rgba(45, 212, 191, 0.65)');
  grad.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(cx, cy);
  ctx.rotate(time * (locked ? 0.6 : 2.2));
  ctx.strokeStyle = locked ? '#ef4444' : '#5eead4';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.ellipse(0, 0, 28, 44, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.rotate(-time * 3.4);
  ctx.strokeStyle = locked ? '#fca5a5' : '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 30, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.font = '600 12px "Beaufort for LoL", Georgia, serif';
  ctx.textAlign = 'center';
  const labelText = locked ? `${portal.label} · ${lockReason}` : portal.label;
  ctx.fillStyle = 'rgba(7, 11, 20, 0.78)';
  const tw = ctx.measureText(labelText).width + 16;
  ctx.fillRect(cx - tw / 2, cy - 68, tw, 22);
  ctx.strokeStyle = locked ? 'rgba(239, 68, 68, 0.5)' : 'rgba(94, 234, 212, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx - tw / 2, cy - 68, tw, 22);
  ctx.fillStyle = locked ? '#fca5a5' : '#ccfbf1';
  ctx.fillText(labelText, cx, cy - 53);
  ctx.restore();
}

export function drawNpc(ctx: CanvasRenderingContext2D, npc: NpcDef, time: number, playerX: number): void {
  const cx = npc.x;
  const footY = npc.y;
  const bob = Math.sin(time * 2.5) * 2;
  const isElder = npc.id === 'elder_souma';
  const merchantImage = isElder ? null : getCachedImage(IONIA_POTION_MERCHANT_SRC);

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, footY, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (merchantImage) {
    ctx.save();
    ctx.translate(cx, 0);
    ctx.scale(playerX < cx ? 1 : -1, 1);
    ctx.drawImage(merchantImage, -34, footY - 88 + bob, 68, 88);
    ctx.restore();
  } else {
    ctx.fillStyle = isElder ? '#1e3a5f' : '#451a03';
    ctx.beginPath();
    ctx.moveTo(cx - 16, footY);
    ctx.lineTo(cx - 12, footY - 46 + bob);
    ctx.lineTo(cx + 12, footY - 46 + bob);
    ctx.lineTo(cx + 16, footY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isElder ? '#2dd4bf' : '#d97706';
    ctx.fillRect(cx - 10, footY - 36 + bob, 20, 8);

    ctx.fillStyle = '#e2b89b';
    ctx.beginPath();
    ctx.arc(cx, footY - 54 + bob, 11, 0, Math.PI * 2);
    ctx.fill();

    if (isElder) {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(cx - 6, footY - 48 + bob);
      ctx.lineTo(cx + 6, footY - 48 + bob);
      ctx.lineTo(cx, footY - 32 + bob);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(cx - 22, footY - 58 + bob);
      ctx.lineTo(cx + 22, footY - 58 + bob);
      ctx.lineTo(cx, footY - 72 + bob);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + 18, footY);
      ctx.lineTo(cx + 18, footY - 64 + bob);
      ctx.stroke();
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(cx + 18, footY - 66 + bob, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(cx - 18, footY - 44 + bob, 10, 26);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - 11, footY - 62 + bob, 22, 5);
    }
  }

  ctx.font = '600 12px "Beaufort for LoL", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(7, 11, 20, 0.8)';
  const tw = ctx.measureText(npc.name).width + 14;
  const nameplateTop = footY - (merchantImage ? 111 : 94) + bob;
  ctx.fillRect(cx - tw / 2, nameplateTop, tw, 20);
  ctx.fillStyle = isElder ? '#5eead4' : '#fcd34d';
  ctx.fillText(npc.name, cx, nameplateTop + 14);

  ctx.font = '700 16px "Beaufort for LoL", Georgia, serif';
  ctx.fillStyle = isElder ? '#fde047' : '#38bdf8';
  ctx.fillText(isElder ? '!' : '$', cx, nameplateTop - 8 + Math.sin(time * 5) * 3);
  ctx.restore();
}

export function drawHealingEffect(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  unitW: number,
  unitH: number,
  time: number
): void {
  const sheet = getCachedImage(HEALING_SPRITE_SHEET_SRC);
  if (!sheet) return;

  const frameCount = 8;
  const frameWidth = sheet.naturalWidth / frameCount;
  const frameIndex = Math.floor(time * 10) % frameCount;
  const drawW = unitW * 1.7;
  const drawH = unitH * 1.23;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.74;
  ctx.drawImage(
    sheet,
    frameIndex * frameWidth + 1,
    1,
    frameWidth - 2,
    sheet.naturalHeight - 2,
    centerX - drawW / 2,
    centerY - drawH / 2,
    drawW,
    drawH
  );
  ctx.restore();
}

export function drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile, time: number): void {
  if (drawKarmaQFireball(ctx, proj, time)) return;
  if (proj.ireliaRVolleyVisual) { drawIreliaRProjectile(ctx, proj); return; }
  ctx.save();
  ctx.translate(proj.x, proj.y);

  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, proj.radius * 2.2);
  grad.addColorStop(0, proj.glowColor);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, proj.radius * 2.2, 0, Math.PI * 2);
  ctx.fill();

  if (proj.style === 'arrow') {
    const ang = Math.atan2(proj.vy, proj.vx);
    ctx.rotate(ang);
    ctx.strokeStyle = proj.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(6, -4);
    ctx.lineTo(6, 4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.rotate(time * 8);
    ctx.fillStyle = proj.color;
    ctx.beginPath();
    ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawSlashArc(ctx: CanvasRenderingContext2D, arc: SlashArcEffect): void {
  if (arc.kind === 'irelia_r_wall') return;
  if (arc.kind === 'yone_w_hit') {
    drawYoneWHitEffect(ctx, arc);
    return;
  }
  const t = arc.life / arc.maxLife;
  ctx.save();
  ctx.globalAlpha = Math.max(0, t);
  ctx.translate(arc.x, arc.y);
  ctx.scale(arc.facing, 1);

  if (arc.kind === 'q_thrust') {
    ctx.fillStyle = arc.color;
    ctx.beginPath();
    ctx.moveTo(0, -5 * t);
    ctx.lineTo(arc.radius, 0);
    ctx.lineTo(0, 5 * t);
    ctx.closePath();
    ctx.fill();
  } else if (arc.kind === 'r_slash') {
    ctx.rotate(arc.angle);
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 5 * t;
    ctx.beginPath();
    ctx.moveTo(-arc.radius, 0);
    ctx.lineTo(arc.radius, 0);
    ctx.stroke();
  } else {
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 6 * t;
    ctx.beginPath();
    ctx.arc(0, 0, arc.radius, -Math.PI * 0.75, Math.PI * 0.75);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawDeathGoldPouch(ctx: CanvasRenderingContext2D, x: number, floorY: number, time: number): void {
  ctx.save();
  ctx.translate(x, floorY - 11);
  ctx.fillStyle = 'rgba(18, 13, 8, .45)';
  ctx.beginPath(); ctx.ellipse(0, 8, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#935324'; ctx.strokeStyle = '#fbca66'; ctx.lineWidth = 1.8;
  ctx.shadowColor = '#f8b633'; ctx.shadowBlur = 8 + Math.sin(time * 4) * 3;
  ctx.beginPath();
  ctx.moveTo(-4, -6); ctx.lineTo(-8, -13); ctx.quadraticCurveTo(0, -16, 8, -13); ctx.lineTo(4, -6);
  ctx.bezierCurveTo(18, 5, 10, 12, 0, 11); ctx.bezierCurveTo(-10, 12, -18, 5, -4, -6);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath(); ctx.moveTo(-5, -6); ctx.lineTo(5, -6); ctx.stroke();
  ctx.fillStyle = '#ffe091';
  ctx.beginPath(); ctx.arc(0, 3, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawDrop(ctx: CanvasRenderingContext2D, drop: DropItem, time: number): void {
  const hover = Math.sin(time * 6 + drop.x) * 3;
  ctx.save();
  ctx.translate(drop.x, drop.y + hover);

  const coin = getCachedImage(DROP_COIN_SRC);
  if (coin) {
    ctx.shadowColor = 'rgba(251, 191, 36, 0.6)';
    ctx.shadowBlur = 8;
    ctx.drawImage(coin, -15, -15, 30, 30);
  } else {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, (p.life / p.maxLife) * p.alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawFloatingTexts(ctx: CanvasRenderingContext2D, floatingTexts: FloatingText[]): void {
  const critIcon = getCachedImage(CRITICAL_HIT_ICON_SRC);
  for (const ft of floatingTexts) {
    const progress = 1 - ft.life / ft.maxLife;
    const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
    const category = ft.category ?? 'info';
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const fontSize = Math.round(13 * ft.scale);
    ctx.font = `700 ${fontSize}px "Beaufort for LoL", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = category === 'status' ? 2.5 : 3;
    ctx.strokeStyle = 'rgba(7, 11, 20, 0.92)';
    const icon = ft.critical ? critIcon : null;
    const iconSize = Math.round(fontSize * 0.88);
    const textY = ft.y + (category === 'status' ? -2 : 0);
    const textX = icon ? ft.x + (iconSize + 3) / 2 : ft.x;
    if (icon) {
      const iconX = textX - ctx.measureText(ft.text).width / 2 - iconSize - 3;
      ctx.drawImage(icon, iconX, textY - fontSize * 0.80, iconSize, iconSize);
    }
    ctx.strokeText(ft.text, textX, textY);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, textX, textY);
    ctx.restore();
  }
}
