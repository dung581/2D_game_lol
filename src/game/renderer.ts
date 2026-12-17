import { yasuoSprites, YasuoAnimName } from './sprites';
import {
  DropItem,
  EnemyEntity,
  FloatingText,
  NpcDef,
  Particle,
  Platform,
  Portal,
  Projectile,
  RegionDef,
  SlashArcEffect,
  TornadoProjectile,
  WindWallEntity,
} from './types';
import { ENEMY_TEMPLATES, LAST_BREATH_ICON_SRC, SWEEPING_BLADE, WEAPON_TIERS } from './worldData';

export interface RenderPlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  hp: number;
  defeatTimer: number;
  scaleX: number;
  scaleY: number;
  hitFlashTimer: number;
  invulnTimer: number;
  dashingTimer: number;
  wAnimTimer: number;
  ultTimer: number;
  attackAnimTimer: number;
  attackAnimKind: 'q1' | 'q2' | 'q3' | 'eq' | 'w' | 'e' | 'r';
  qStacks: number;
  weaponTier: number;
  scarfPoints: Array<{ x: number; y: number }>;
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; anim: YasuoAnimName; frameIndex: number }>;
  devYasuoAnimOverride?: YasuoAnimName | 'auto';
}

export interface RenderWorldState {
  time: number;
  region: RegionDef;
  cameraX: number;
  cameraY: number;
  shakeX: number;
  shakeY: number;
  player: RenderPlayerState;
  enemies: EnemyEntity[];
  rTargets: EnemyEntity[];
  projectiles: Projectile[];
  tornadoes: TornadoProjectile[];
  windWalls: WindWallEntity[];
  slashArcs: SlashArcEffect[];
  drops: DropItem[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  questIndex: number;
  ambientMotes: Array<{ x: number; y: number; size: number; speedX: number; speedY: number; phase: number }>;
}

const imageCache = new Map<string, HTMLImageElement>();

function getCachedImage(src: string): HTMLImageElement | null {
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    imageCache.set(src, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function renderGameWorld(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  world: RenderWorldState
): void {
  const { region, time } = world;

  // 1. Sky backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, viewH);
  skyGrad.addColorStop(0, region.skyTop);
  skyGrad.addColorStop(1, region.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, viewH);

  // 2. Parallax Region Key Art
  const bgImg = getCachedImage(region.bgImage);
  if (bgImg) {
    const imgAspect = bgImg.width / bgImg.height;
    const drawH = Math.max(viewH * 1.05, 760);
    const drawW = drawH * imgAspect;
    const parallaxX = -(world.cameraX * 0.28) % drawW;
    ctx.save();
    ctx.globalAlpha = 0.52;
    if (region.id === 'wasteland_prologue') {
      ctx.filter = 'saturate(0.38) brightness(0.72) contrast(1.08)';
    }
    for (let x = parallaxX - drawW; x < viewW + drawW; x += drawW) {
      ctx.drawImage(bgImg, x, viewH - drawH, drawW, drawH);
    }
    ctx.restore();

    // Soft atmospheric readability scrim
    const scrim = ctx.createLinearGradient(0, 0, 0, viewH);
    scrim.addColorStop(0, 'rgba(7, 11, 20, 0.25)');
    scrim.addColorStop(0.65, 'rgba(7, 11, 20, 0.35)');
    scrim.addColorStop(1, 'rgba(7, 11, 20, 0.72)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  // Ambient drifting motes (sakura, spirits, embers, sand)
  ctx.save();
  for (const mote of world.ambientMotes) {
    const sx = ((mote.x - world.cameraX * 0.55) % (viewW + 120) + (viewW + 120)) % (viewW + 120) - 60;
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

  // World Space Transform
  ctx.save();
  ctx.translate(-Math.round(world.cameraX - world.shakeX), -Math.round(world.cameraY - world.shakeY));

  // 3. Platforms
  for (const plat of region.platforms) {
    if (plat.x + plat.w < world.cameraX - 80 || plat.x > world.cameraX + viewW + 80) continue;
    drawPlatform(ctx, plat);
  }

  // 4. Portals
  for (const portal of region.portals) {
    drawPortal(ctx, portal, time, world.questIndex);
  }

  // 5. NPCs
  for (const npc of region.npcs) {
    drawNpc(ctx, npc, time);
  }

  // 6. Drops
  for (const drop of world.drops) {
    drawDrop(ctx, drop, time);
  }

  for (const target of world.rTargets) {
    drawLastBreathTrail(ctx, world.player, target, time);
  }

  // 7. Enemies
  for (const enemy of world.enemies) {
    if (enemy.dead) continue;
    if (enemy.x + enemy.w < world.cameraX - 120 || enemy.x - enemy.w > world.cameraX + viewW + 120) continue;
    drawEnemy(ctx, enemy, time);
  }

  // 8. Wind Walls
  for (const wall of world.windWalls) {
    drawWindWall(ctx, wall, time);
  }

  // 9. Yasuo Afterimages & Player
  for (const ghost of world.player.afterimages) {
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.35;
    drawYasuoSpriteFrame(
      ctx,
      ghost.x,
      ghost.y,
      world.player.w,
      world.player.h,
      ghost.facing,
      1,
      1,
      ghost.anim,
      ghost.frameIndex,
      0,
      world.player.weaponTier,
      true
    );
    ctx.restore();
  }
  drawYasuo(ctx, world.player, time);

  // 10. Tornadoes
  for (const tor of world.tornadoes) {
    drawTornado(ctx, tor, time);
  }

  // 11. Projectiles
  for (const proj of world.projectiles) {
    drawProjectile(ctx, proj, time);
  }

  // 12. Slash Arcs
  for (const arc of world.slashArcs) {
    drawSlashArc(ctx, arc);
  }

  // 13. Particles
  for (const p of world.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, (p.life / p.maxLife) * p.alpha);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 14. Floating Combat Numbers
  for (const ft of world.floatingTexts) {
    const progress = 1 - ft.life / ft.maxLife;
    const alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.font = `700 ${Math.round(15 * ft.scale)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(7, 11, 20, 0.92)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  for (const target of world.rTargets) {
    drawLastBreathMarker(ctx, target, time);
  }

  ctx.restore();
}

function drawLastBreathTrail(
  ctx: CanvasRenderingContext2D,
  player: RenderPlayerState,
  target: EnemyEntity,
  time: number
): void {
  const playerX = player.x + player.w / 2;
  const playerY = player.y + player.h * 0.55;
  const targetX = target.x + target.w / 2;
  const targetY = target.y + target.h * 0.45;
  const dx = targetX - playerX;
  const dy = targetY - playerY;
  const distance = Math.hypot(dx, dy);
  if (distance <= 32) return;

  const startX = playerX + (dx / distance) * 18;
  const startY = playerY + (dy / distance) * 18;
  const endX = targetX - (dx / distance) * 12;
  const endY = targetY - (dy / distance) * 12;
  const wind = ctx.createLinearGradient(startX, startY, endX, endY);
  wind.addColorStop(0, 'rgba(94, 234, 212, 0.45)');
  wind.addColorStop(1, 'rgba(153, 246, 228, 0.95)');

  ctx.save();
  ctx.strokeStyle = wind;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.shadowColor = '#2dd4bf';
  ctx.shadowBlur = 7;
  ctx.setLineDash([2, 9]);
  ctx.lineDashOffset = -(time * 44) % 11;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.restore();
}

function drawLastBreathMarker(ctx: CanvasRenderingContext2D, target: EnemyEntity, time: number): void {
  const size = 22;
  const x = target.x + (target.w - size) / 2;
  const y = target.y - 62 + Math.sin(time * 7 + target.uid) * 2;
  const icon = getCachedImage(LAST_BREATH_ICON_SRC);

  ctx.save();
  ctx.fillStyle = '#0b1726';
  ctx.fillRect(x, y, size, size);
  if (icon) {
    ctx.drawImage(icon, x + 1, y + 1, size - 2, size - 2);
  } else {
    ctx.fillStyle = '#ccfbf1';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('R', x + size / 2, y + size / 2);
  }
  ctx.strokeStyle = '#99f6e4';
  ctx.shadowColor = '#2dd4bf';
  ctx.shadowBlur = 6;
  ctx.strokeRect(x, y, size, size);
  ctx.restore();
}

function drawPlatform(ctx: CanvasRenderingContext2D, plat: Platform): void {
  const style = plat.style || 'stone';

  if (plat.oneWay) {
    // Support posts for Ninja School 3 feel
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

  // Top trim
  ctx.fillStyle = pal.top;
  ctx.fillRect(plat.x, plat.y, plat.w, Math.min(10, plat.h));

  // Crisp highlight line
  ctx.fillStyle = pal.border;
  ctx.fillRect(plat.x, plat.y, plat.w, 2);

  // Subtle tile notches
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let x = plat.x + 48; x < plat.x + plat.w - 20; x += 64) {
    ctx.fillRect(x, plat.y + 3, 2, Math.min(12, plat.h - 3));
  }
}

function drawPortal(ctx: CanvasRenderingContext2D, portal: Portal, time: number, questIndex: number): void {
  const locked = portal.requiredQuestIndex !== undefined && questIndex < portal.requiredQuestIndex;
  const cx = portal.x;
  const cy = portal.y - 54;

  ctx.save();
  // Outer aura
  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 56);
  grad.addColorStop(0, locked ? 'rgba(239, 68, 68, 0.55)' : 'rgba(45, 212, 191, 0.65)');
  grad.addColorStop(1, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 56, 0, Math.PI * 2);
  ctx.fill();

  // Spinning portal ring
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

  // Label
  ctx.save();
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  const labelText = locked ? `${portal.label} (Khóa)` : portal.label;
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

function drawNpc(ctx: CanvasRenderingContext2D, npc: NpcDef, time: number): void {
  const cx = npc.x;
  const footY = npc.y;
  const bob = Math.sin(time * 2.5) * 2;
  const isElder = npc.id === 'elder_souma';

  ctx.save();
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(cx, footY, 20, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Robe
  ctx.fillStyle = isElder ? '#1e3a5f' : '#451a03';
  ctx.beginPath();
  ctx.moveTo(cx - 16, footY);
  ctx.lineTo(cx - 12, footY - 46 + bob);
  ctx.lineTo(cx + 12, footY - 46 + bob);
  ctx.lineTo(cx + 16, footY);
  ctx.closePath();
  ctx.fill();

  // Sash / Vest
  ctx.fillStyle = isElder ? '#2dd4bf' : '#d97706';
  ctx.fillRect(cx - 10, footY - 36 + bob, 20, 8);

  // Head
  ctx.fillStyle = '#e2b89b';
  ctx.beginPath();
  ctx.arc(cx, footY - 54 + bob, 11, 0, Math.PI * 2);
  ctx.fill();

  if (isElder) {
    // White beard & hat
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(cx - 6, footY - 48 + bob);
    ctx.lineTo(cx + 6, footY - 48 + bob);
    ctx.lineTo(cx, footY - 32 + bob);
    ctx.closePath();
    ctx.fill();

    // Conical Ionian hat
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(cx - 22, footY - 58 + bob);
    ctx.lineTo(cx + 22, footY - 58 + bob);
    ctx.lineTo(cx, footY - 72 + bob);
    ctx.closePath();
    ctx.fill();

    // Bamboo staff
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
    // Merchant headband & forge pack
    ctx.fillStyle = '#b45309';
    ctx.fillRect(cx - 18, footY - 44 + bob, 10, 26);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(cx - 11, footY - 62 + bob, 22, 5);
  }

  // Nameplate
  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(7, 11, 20, 0.8)';
  const tw = ctx.measureText(npc.name).width + 14;
  ctx.fillRect(cx - tw / 2, footY - 94 + bob, tw, 20);
  ctx.fillStyle = isElder ? '#5eead4' : '#fcd34d';
  ctx.fillText(npc.name, cx, footY - 80 + bob);

  // Quest / Shop marker
  ctx.font = '700 16px "Cinzel", serif';
  ctx.fillStyle = isElder ? '#fde047' : '#38bdf8';
  ctx.fillText(isElder ? '!' : '$', cx, footY - 102 + bob + Math.sin(time * 5) * 3);
  ctx.restore();
}

export function selectYasuoAnimFrame(
  p: Pick<
    RenderPlayerState,
    | 'hp'
    | 'defeatTimer'
    | 'hitFlashTimer'
    | 'attackAnimTimer'
    | 'attackAnimKind'
    | 'wAnimTimer'
    | 'onGround'
    | 'vx'
    | 'dashingTimer'
    | 'ultTimer'
    | 'devYasuoAnimOverride'
  >,
  time: number
): { anim: YasuoAnimName; frameIndex: number } {
  if (
    p.devYasuoAnimOverride &&
    p.devYasuoAnimOverride !== 'auto' &&
    p.devYasuoAnimOverride !== 'wind_wall' &&
    p.devYasuoAnimOverride !== 'q3_aura' &&
    p.devYasuoAnimOverride !== 'q3_tornado'
  ) {
    const ov = p.devYasuoAnimOverride;
    const frameCounts: Partial<Record<YasuoAnimName, number>> = {
      idle: 4,
      run: 5,
      slash: 5,
      hurt: 3,
      defeat: 5,
      q_skill: 5,
      w_skill: 5,
      e_skill: 5,
      eq_combo: 6,
      r_1: 4,
      r_2: 4,
      r_3: 4,
      r_4: 4,
    };
    const count = frameCounts[ov] ?? 4;
    const fps = ov === 'idle' ? 6 : ov === 'hurt' ? 8 : 11;
    return { anim: ov, frameIndex: Math.floor(time * fps) % count };
  }
  if (p.hp <= 0) {
    const progress = Math.min(1, p.defeatTimer / 0.72);
    return { anim: 'defeat', frameIndex: Math.min(4, Math.floor(progress * 5)) };
  }
  if (p.ultTimer > 0) {
    const elapsed = Math.max(0, 0.96 - p.ultTimer);
    if (elapsed < 0.22) {
      return { anim: 'r_1', frameIndex: Math.min(3, Math.floor((elapsed / 0.22) * 4)) };
    }
    if (elapsed < 0.46) {
      return { anim: 'r_2', frameIndex: Math.min(3, Math.floor(((elapsed - 0.22) / 0.24) * 4)) };
    }
    if (elapsed < 0.70) {
      return { anim: 'r_3', frameIndex: Math.min(3, Math.floor(((elapsed - 0.46) / 0.24) * 4)) };
    }
    return { anim: 'r_4', frameIndex: Math.min(3, Math.floor(((elapsed - 0.70) / 0.26) * 4)) };
  }
  if (p.attackAnimTimer > 0 && p.attackAnimKind === 'eq') {
    const progress = 1 - Math.max(0, Math.min(1, p.attackAnimTimer / 0.36));
    return { anim: 'eq_combo', frameIndex: Math.min(5, Math.floor(progress * 6)) };
  }
  if (p.wAnimTimer > 0) {
    const progress = 1 - Math.max(0, Math.min(1, p.wAnimTimer / 0.28));
    return { anim: 'w_skill', frameIndex: Math.min(2, Math.floor(progress * 3)) };
  }
  if (p.dashingTimer > 0) {
    const progress = 1 - Math.max(0, Math.min(1, p.dashingTimer / 0.24));
    return { anim: 'e_skill', frameIndex: Math.min(4, Math.floor(progress * 5)) };
  }
  if (p.attackAnimTimer > 0) {
    const progress = 1 - Math.max(0, Math.min(1, p.attackAnimTimer / 0.30));
    return { anim: 'q_skill', frameIndex: Math.min(4, Math.floor(progress * 5)) };
  }
  if (p.hitFlashTimer > 0) {
    const progress = 1 - Math.min(1, p.hitFlashTimer / 0.18);
    return { anim: 'hurt', frameIndex: Math.min(2, Math.floor(progress * 3)) };
  }
  if (!p.onGround) {
    return { anim: 'run', frameIndex: 2 };
  }
  if (Math.abs(p.vx) > 22) {
    return { anim: 'run', frameIndex: Math.floor(time * 12) % 5 };
  }
  return { anim: 'idle', frameIndex: Math.floor(time * 6) % 4 };
}

function drawYasuo(ctx: CanvasRenderingContext2D, p: RenderPlayerState, time: number): void {
  const cx = p.x + p.w / 2;
  const footY = p.y + p.h;

  // Ground shadow
  if (p.onGround) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, footY, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const q3Ready = p.hp > 0 && p.qStacks >= 2 && p.ultTimer <= 0;
  const q3AuraReady = q3Ready && yasuoSprites.isReady('q3_aura');

  // Ambient effects behind Yasuo when Q3 is ready
  if (q3Ready) {
    if (q3AuraReady) {
      ctx.save();
      const grad = ctx.createRadialGradient(cx, p.y + p.h * 0.52, 6, cx, p.y + p.h * 0.52, 48);
      grad.addColorStop(0, 'rgba(94, 234, 212, 0.28)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, p.y + p.h * 0.52, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.72)';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 2; i++) {
        const r = 36 + i * 9;
        const ang = time * (5 + i * 2) + i * Math.PI;
        ctx.beginPath();
        ctx.arc(cx, p.y + p.h * 0.45, r, ang, ang + Math.PI * 1.15);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  const { anim, frameIndex } = selectYasuoAnimFrame(p, time);
  const spriteReady = yasuoSprites.isReady(anim);

  // Flowing Scarf Ribbon (only for procedural fallback before sprite sheets finish loading)
  if (!spriteReady && p.scarfPoints.length > 1) {
    ctx.save();
    ctx.strokeStyle = p.hitFlashTimer > 0 ? '#ffffff' : '#0ea5e9';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(p.scarfPoints[0].x, p.scarfPoints[0].y);
    for (let i = 1; i < p.scarfPoints.length; i++) {
      ctx.lineTo(p.scarfPoints[i].x, p.scarfPoints[i].y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Invulnerability flicker
  ctx.save();
  if (p.hp > 0 && p.invulnTimer > 0 && Math.floor(time * 24) % 2 === 0 && p.dashingTimer <= 0 && p.ultTimer <= 0) {
    ctx.globalAlpha = 0.6;
  }

  drawYasuoSpriteFrame(
    ctx,
    p.x,
    p.y,
    p.w,
    p.h,
    p.facing,
    p.scaleX,
    p.scaleY,
    anim,
    frameIndex,
    p.attackAnimTimer,
    p.weaponTier,
    p.hitFlashTimer > 0
  );

  // Gathering Storm Q3 whirlwind aura sprite swirling around Yasuo
  if (q3AuraReady) {
    const auraIdx = Math.floor(time * 11) % 4;
    const auraFrame = yasuoSprites.getFrame('q3_aura', auraIdx);
    if (auraFrame) {
      const maxAuraH = Math.max(200, yasuoSprites.getMaxFrameHeight('q3_aura'));
      const scale = 104 / maxAuraH;
      const drawW = auraFrame.w * scale;
      const drawH = auraFrame.h * scale;
      const bottomY = footY + 6 - auraFrame.liftFromGround * scale;

      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.drawImage(auraFrame.canvas, cx - drawW / 2, bottomY - drawH, drawW, drawH);
      ctx.restore();
    }
  }

  ctx.restore();
}

function drawYasuoSpriteFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: 1 | -1,
  scaleX: number,
  scaleY: number,
  anim: YasuoAnimName,
  frameIndex: number,
  attackAnimTimer: number,
  weaponTier: number,
  whiteFlash: boolean
): void {
  const frame = yasuoSprites.getFrame(anim, frameIndex);
  if (!frame) {
    drawYasuoBody(ctx, x, y, w, h, facing, scaleX, scaleY, attackAnimTimer, weaponTier, whiteFlash);
    return;
  }

  const cx = x + w / 2;
  const footY = y + h;
  const uniformScale = yasuoSprites.getUniformScale(anim, 84);
  const drawW = frame.w * uniformScale;
  const drawH = frame.h * uniformScale;

  ctx.save();
  ctx.translate(cx, footY + 3);
  ctx.scale(facing * scaleX, scaleY);

  if (whiteFlash) {
    ctx.filter = 'brightness(1.85) contrast(1.1)';
  }

  ctx.drawImage(
    frame.canvas,
    -frame.bodyCenterX * uniformScale,
    -drawH - frame.liftFromGround * uniformScale,
    drawW,
    drawH
  );
  ctx.restore();
}

function drawYasuoBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: 1 | -1,
  scaleX: number,
  scaleY: number,
  attackAnimTimer: number,
  weaponTier: number,
  whiteFlash: boolean
): void {
  const cx = x + w / 2;
  const footY = y + h;

  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(facing * scaleX, scaleY);

  // Legs / Hakama pants
  ctx.fillStyle = whiteFlash ? '#ffffff' : '#0f172a';
  ctx.fillRect(-11, -24, 9, 24);
  ctx.fillRect(2, -24, 9, 24);

  // Torso (dark Ionian haori)
  ctx.fillStyle = whiteFlash ? '#ffffff' : '#1e293b';
  ctx.beginPath();
  ctx.moveTo(-14, -22);
  ctx.lineTo(-12, -52);
  ctx.lineTo(12, -52);
  ctx.lineTo(14, -22);
  ctx.closePath();
  ctx.fill();

  // Blue-teal inner tunic & waist sash
  ctx.fillStyle = whiteFlash ? '#ffffff' : '#0284c7';
  ctx.fillRect(-13, -30, 26, 6);
  ctx.fillStyle = whiteFlash ? '#ffffff' : '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(-4, -52);
  ctx.lineTo(6, -52);
  ctx.lineTo(0, -34);
  ctx.closePath();
  ctx.fill();

  // Armored Pauldron (left/front shoulder)
  ctx.fillStyle = whiteFlash ? '#ffffff' : '#334155';
  ctx.beginPath();
  ctx.ellipse(-10, -49, 10, 7, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = whiteFlash ? '#ffffff' : '#2dd4bf';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Head
  ctx.fillStyle = whiteFlash ? '#ffffff' : '#e6b89c';
  ctx.beginPath();
  ctx.arc(0, -61, 10, 0, Math.PI * 2);
  ctx.fill();

  // Scar across nose bridge
  if (!whiteFlash) {
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(2, -63);
    ctx.lineTo(7, -60);
    ctx.stroke();

    // Focused eye
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4, -63, 4, 2.5);
  }

  // Yasuo spiky hair + iconic high ponytail
  ctx.fillStyle = whiteFlash ? '#ffffff' : '#090d16';
  ctx.beginPath();
  ctx.arc(-1, -64, 11, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
  // Spikes
  ctx.beginPath();
  ctx.moveTo(4, -73);
  ctx.lineTo(14, -69);
  ctx.lineTo(8, -63);
  ctx.closePath();
  ctx.fill();

  // Ponytail flowing back
  ctx.beginPath();
  ctx.moveTo(-9, -66);
  ctx.quadraticCurveTo(-24, -76, -28, -58);
  ctx.quadraticCurveTo(-18, -56, -10, -62);
  ctx.closePath();
  ctx.fill();

  // Katana
  const bladeColor = whiteFlash ? '#ffffff' : (WEAPON_TIERS[weaponTier]?.color || '#e2e8f0');
  ctx.save();
  if (attackAnimTimer > 0) {
    ctx.translate(8, -40);
    ctx.rotate(-0.2 + (1 - attackAnimTimer * 4) * 0.7);
  } else {
    ctx.translate(4, -36);
    ctx.rotate(-0.35);
  }
  // Hilt
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-8, -2, 10, 4);
  // Blade
  ctx.fillStyle = bladeColor;
  ctx.beginPath();
  ctx.moveTo(2, -2);
  ctx.lineTo(42, -3.5);
  ctx.lineTo(46, 0);
  ctx.lineTo(2, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number): void {
  const tmpl = ENEMY_TEMPLATES[e.kind];
  const cx = e.x + e.w / 2;
  const footY = e.y + e.h;
  const flash = e.hitFlashTimer > 0;
  const bob = tmpl.hovers ? Math.sin(time * 4 + e.uid) * 4 : 0;

  ctx.save();
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, footY, e.w * 0.45, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Telegraph glow ring when winding up an attack
  if (e.aiState === 'windup') {
    const ratio = 1 - Math.max(0, e.aiTimer / Math.max(0.1, e.telegraphDuration));
    ctx.strokeStyle = `rgba(248, 113, 113, ${0.4 + ratio * 0.6})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, e.y + e.h * 0.5, e.w * 0.68, e.h * 0.56, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const strikeSwing = e.aiState === 'recover' && e.aiTimer > 0.16;
  const lungeOffset = e.aiState === 'windup' ? -5 : strikeSwing ? 10 : 0;
  ctx.translate(cx + e.facing * lungeOffset, footY + bob);
  ctx.scale(e.facing, 1);

  if (e.isDummy) {
    // Training dummy post
    ctx.fillStyle = flash ? '#ffffff' : '#78350f';
    ctx.fillRect(-5, -e.h, 10, e.h);
    ctx.fillStyle = flash ? '#ffffff' : '#d97706';
    ctx.fillRect(-20, -e.h + 18, 40, 10);
    ctx.fillStyle = flash ? '#ffffff' : '#eab308';
    ctx.beginPath();
    ctx.arc(0, -e.h + 10, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -e.h + 36, 9, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Stylized Enemy Body
    ctx.fillStyle = flash ? '#ffffff' : tmpl.primaryColor;
    ctx.beginPath();
    ctx.roundRect(-e.w * 0.38, -e.h * 0.82, e.w * 0.76, e.h * 0.72, 8);
    ctx.fill();

    // Accent armor / cloak trim
    ctx.fillStyle = flash ? '#ffffff' : tmpl.accentColor;
    ctx.fillRect(-e.w * 0.34, -e.h * 0.58, e.w * 0.68, 7);

    // Head / Mask / Crown
    ctx.fillStyle = flash ? '#ffffff' : '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -e.h * 0.85, e.w * 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = e.aiState === 'windup' ? '#fef08a' : tmpl.accentColor;
    ctx.fillRect(3, -e.h * 0.87, 6, 3);

    // Boss horns / crown & weapon
    if (e.isBoss) {
      ctx.fillStyle = tmpl.accentColor;
      ctx.beginPath();
      ctx.moveTo(-10, -e.h * 0.94);
      ctx.lineTo(-18, -e.h * 1.15);
      ctx.lineTo(-2, -e.h * 0.98);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(10, -e.h * 0.94);
      ctx.lineTo(18, -e.h * 1.15);
      ctx.lineTo(2, -e.h * 0.98);
      ctx.fill();

      // Boss weapon silhouette with windup / strike rotation
      ctx.save();
      ctx.translate(14, -e.h * 0.45);
      ctx.rotate(e.aiState === 'windup' ? -0.75 : strikeSwing ? 0.95 : 0);
      ctx.strokeStyle = tmpl.accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(24, -e.h * 0.42);
      ctx.stroke();
      if (strikeSwing) {
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(4, -10, 38, -1.1, 0.7);
        ctx.stroke();
      }
      ctx.restore();
    } else if (e.attackType === 'ranged') {
      // Bow / Staff
      ctx.save();
      ctx.translate(14, -e.h * 0.52);
      ctx.rotate(e.aiState === 'windup' ? -0.25 : strikeSwing ? 0.2 : 0);
      ctx.strokeStyle = tmpl.accentColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 16, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      ctx.restore();
    } else {
      // Blade with windup / strike swing
      ctx.save();
      ctx.translate(12, -e.h * 0.45);
      ctx.rotate(e.aiState === 'windup' ? -0.8 : strikeSwing ? 1.0 : 0);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(18, -e.h * 0.25);
      ctx.stroke();
      if (strikeSwing) {
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(4, -6, 26, -1.0, 0.65);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  ctx.restore();

  // Enemy Overhead UI (HP Bar, Airborne state, Windup Telegraph)
  if (!e.isDummy && !e.isBoss) {
    const barW = 48;
    const barH = 5;
    const bx = cx - barW / 2;
    const by = e.y + bob - 16;

    ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    const ratio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = ratio > 0.35 ? '#ef4444' : '#f97316';
    ctx.fillRect(bx, by, barW * ratio, barH);
  }

  if (e.markedByETimer > 0) {
    const markX = cx + Math.max(e.w / 2, 24) + 5;
    const markY = e.y + bob - 17;
    ctx.save();
    ctx.fillStyle = '#172033';
    ctx.fillRect(markX, markY, 16, 16);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('E', markX + 8, markY + 11);
    ctx.fillRect(markX, markY + 14, 16 * (e.markedByETimer / SWEEPING_BLADE.markDuration), 2);
    ctx.restore();
  }

  // Crowd-control status stays visible independently of R readiness.
  if (e.airborneTimer > 0 && !e.isDummy) {
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5eead4';
    ctx.fillText(e.onGround ? 'CHOÁNG' : 'HẤT TUNG', cx, e.y + bob - 26);
    ctx.restore();
  } else if (e.aiState === 'windup') {
    ctx.save();
    ctx.font = '700 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('!', cx, e.y + bob - 26);
    ctx.restore();
  }
}

function drawTornado(ctx: CanvasRenderingContext2D, tor: TornadoProjectile, time: number): void {
  const frameIdx = Math.floor(time * 14) % 4;
  const torFrame = yasuoSprites.getFrame('q3_tornado', frameIdx);

  ctx.save();
  ctx.translate(tor.x, tor.y);

  // Subtle ambient glow centered on the funnel body above the ground plane
  const glowY = -26;
  const grad = ctx.createRadialGradient(0, glowY, 6, 0, glowY, tor.radius * 1.15);
  grad.addColorStop(0, 'rgba(94, 234, 212, 0.32)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, glowY, tor.radius * 1.15, 0, Math.PI * 2);
  ctx.fill();

  if (torFrame) {
    const maxTorH = Math.max(200, yasuoSprites.getMaxFrameHeight('q3_tornado'));
    const targetH = 134;
    const scale = targetH / maxTorH;
    const drawW = torFrame.w * scale;
    const drawH = torFrame.h * scale;
    const dir = tor.vx < 0 ? -1 : 1;
    // tor.y sits at p.y + p.h * 0.48 (p.h = 72), so ground surface p.y + p.h is ~38px below tor.y
    const bottomY = 38 - torFrame.liftFromGround * scale;

    ctx.globalAlpha = Math.min(1, tor.life / 0.22);
    ctx.scale(dir, 1);
    ctx.drawImage(torFrame.canvas, -drawW / 2, bottomY - drawH, drawW, drawH);
    ctx.restore();
    return;
  }

  // Fallback swirling funnel rings
  for (let i = 0; i < 6; i++) {
    const yOff = 38 - i * 15;
    const w = 14 + i * 7;
    const tilt = Math.sin(time * 18 + i) * 5;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(94, 234, 212, 0.85)' : 'rgba(224, 242, 254, 0.8)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(tilt, yOff, w, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawWindWall(ctx: CanvasRenderingContext2D, wall: WindWallEntity, time: number): void {
  const elapsed = Math.max(0, wall.maxLife - wall.life);
  const riseWindow = 0.25;
  const fadeWindow = 0.55;
  const targetH = wall.h + 18;
  const cx = wall.x + wall.w / 2;
  const bottomY = wall.y + wall.h + 4;

  if (yasuoSprites.isReady('wind_wall')) {
    let frameIdx: number;
    if (elapsed < riseWindow) {
      frameIdx = Math.min(9, Math.floor((elapsed / riseWindow) * 10));
    } else if (wall.life <= fadeWindow) {
      const progress = 1 - Math.max(0, Math.min(1, wall.life / fadeWindow));
      frameIdx = Math.max(0, 9 - Math.min(9, Math.floor(progress * 10)));
    } else {
      const loopCycle = [6, 7, 8, 9, 8, 7];
      frameIdx = loopCycle[Math.floor((elapsed - riseWindow) * 10) % loopCycle.length];
    }

    const wallFrame = yasuoSprites.getFrame('wind_wall', frameIdx);
    if (wallFrame) {
      const maxWallH = Math.max(120, yasuoSprites.getMaxFrameHeight('wind_wall'));
      const scale = targetH / maxWallH;
      const drawW = wallFrame.w * scale;
      const drawH = wallFrame.h * scale;

      ctx.save();
      ctx.globalAlpha = wall.life <= fadeWindow ? Math.min(1, wall.life / 0.12) : 1;
      ctx.translate(cx, bottomY);
      ctx.scale(wall.facing, 1);
      ctx.drawImage(wallFrame.canvas, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
      return;
    }
  }

  const fadeIn = Math.min(1, elapsed / 0.22);
  const fadeOut = Math.min(1, wall.life / 0.4);
  const alpha = Math.min(fadeIn, fadeOut);
  ctx.save();
  ctx.globalAlpha = alpha;

  const grad = ctx.createLinearGradient(wall.x, wall.y, wall.x + wall.w, wall.y + wall.h);
  grad.addColorStop(0, 'rgba(45, 212, 191, 0.18)');
  grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.55)');
  grad.addColorStop(1, 'rgba(45, 212, 191, 0.22)');

  ctx.fillStyle = grad;
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h);

  ctx.strokeStyle = '#99f6e4';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);

  // Flowing wind ribbons inside wall
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.78)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const wy = wall.y + 18 + i * 26;
    const wave = Math.sin(time * 12 + i * 1.5) * 6;
    ctx.beginPath();
    ctx.moveTo(wall.x + 2, wy + wave);
    ctx.lineTo(wall.x + wall.w - 2, wy - wave);
    ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile, time: number): void {
  ctx.save();
  ctx.translate(proj.x, proj.y);

  // Glow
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

function drawSlashArc(ctx: CanvasRenderingContext2D, arc: SlashArcEffect): void {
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

function drawDrop(ctx: CanvasRenderingContext2D, drop: DropItem, time: number): void {
  const hover = Math.sin(time * 6 + drop.x) * 3;
  ctx.save();
  ctx.translate(drop.x, drop.y + hover);

  if (drop.kind === 'gold') {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (drop.kind === 'hp_orb') {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.beginPath();
    ctx.arc(-2, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(-2, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
