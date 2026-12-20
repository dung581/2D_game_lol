
import { yasuoSprites, YasuoAnimName } from '../sprites';
import type { EnemyEntity, TornadoProjectile, WindWallEntity } from '../types';
import type { RenderPlayerState } from '../renderer';
import { LAST_BREATH_ICON_SRC } from '../worldData';
import { getCachedImage } from '../systems/imageCache';
import { TORNADO_BOTTOM_OFFSET, TORNADO_DRAW_HEIGHT } from '../systems/attackGeometry';

export function selectYasuoAnimFrame(
  p: Pick<
    RenderPlayerState,
    | 'hp'
    | 'defeatTimer'
    | 'hitFlashTimer'
    | 'attackAnimTimer'
    | 'attackAnimKind'
    | 'basicAttackVariant'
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
      basic_attack_1: 5,
      basic_attack_2: 5,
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
    if (p.attackAnimKind === 'basic') {
      return {
        anim: p.basicAttackVariant === 2 ? 'basic_attack_2' : 'basic_attack_1',
        frameIndex: Math.min(4, Math.floor(progress * 5)),
      };
    }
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

export function drawYasuo(ctx: CanvasRenderingContext2D, p: RenderPlayerState, time: number): void {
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
    p.hitFlashTimer > 0
  );

  // Gathering Storm Q3 whirlwind aura sprite swirling around Yasuo
  if (q3AuraReady) {
    const auraIdx = Math.floor(time * 11) % 4;
    const auraFrame = yasuoSprites.getFrame('q3_aura', auraIdx);
    if (auraFrame) {
      const maxAuraH = Math.max(100, yasuoSprites.getMaxFrameHeight('q3_aura'));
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

export function drawYasuoSpriteFrame(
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
  whiteFlash: boolean
): void {
  const frame = yasuoSprites.getFrame(anim, frameIndex);
  if (!frame) {
    drawYasuoBody(ctx, x, y, w, h, facing, scaleX, scaleY, attackAnimTimer, whiteFlash);
    return;
  }

  const cx = x + w / 2;
  const footY = y + h;
  // All body poses use the approved idle size, with sheet-specific normalization.
  // The ground pivot and the separate wind effects remain unchanged.
  const uniformScale = yasuoSprites.getUniformScale(anim, 90);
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

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4, -63, 4, 2.5);
  }

  // Yasuo spiky hair + iconic high ponytail
  ctx.fillStyle = whiteFlash ? '#ffffff' : '#090d16';
  ctx.beginPath();
  ctx.arc(-1, -64, 11, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();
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
  const bladeColor = whiteFlash ? '#ffffff' : '#cbd5e1';
  ctx.save();
  if (attackAnimTimer > 0) {
    ctx.translate(8, -40);
    ctx.rotate(-0.2 + (1 - attackAnimTimer * 4) * 0.7);
  } else {
    ctx.translate(4, -36);
    ctx.rotate(-0.35);
  }
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-8, -2, 10, 4);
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

export function drawLastBreathTrail(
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

export function drawLastBreathMarker(ctx: CanvasRenderingContext2D, target: EnemyEntity, time: number): void {
  const size = 22;
    const controlled = !target.dead &&
    ((target.stunTimer ?? 0) > 0 || target.stunnedUntilLanding || target.airborneTimer > 0);
  const x = target.x + (target.w - size) / 2 + (controlled ? 64 : 0);
  const x = target.x + (target.w - size) / 2 + (enemyControlStatus(target) ? 64 : 0);
  const y = target.y - 62 + Math.sin(time * 7 + target.uid) * 2;
  const icon = getCachedImage(LAST_BREATH_ICON_SRC);

  ctx.save();
  ctx.fillStyle = '#0b1726';
  ctx.fillRect(x, y, size, size);
  if (icon) {
    ctx.drawImage(icon, x + 1, y + 1, size - 2, size - 2);
  } else {
    ctx.fillStyle = '#ccfbf1';
    ctx.font = '700 12px "Beaufort for LoL", Georgia, serif';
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

export function drawTornado(ctx: CanvasRenderingContext2D, tor: TornadoProjectile, time: number): void {
  const frameIdx = Math.floor(time * 14) % 4;
  const torFrame = yasuoSprites.getFrame('q3_tornado', frameIdx);

  ctx.save();
  ctx.translate(tor.x, tor.y);

  const glowY = -26;
  const grad = ctx.createRadialGradient(0, glowY, 6, 0, glowY, tor.radius * 1.15);
  grad.addColorStop(0, 'rgba(94, 234, 212, 0.32)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, glowY, tor.radius * 1.15, 0, Math.PI * 2);
  ctx.fill();

  if (torFrame) {
    const maxTorH = Math.max(100, yasuoSprites.getMaxFrameHeight('q3_tornado'));
    const targetH = TORNADO_DRAW_HEIGHT;
    const scale = targetH / maxTorH;
    const drawW = torFrame.w * scale;
    const drawH = torFrame.h * scale;
    const dir = tor.vx < 0 ? -1 : 1;
    const bottomY = TORNADO_BOTTOM_OFFSET - torFrame.liftFromGround * scale;

    ctx.globalAlpha = Math.min(1, tor.life / 0.22);
    ctx.scale(dir, 1);
    ctx.drawImage(torFrame.canvas, -drawW / 2, bottomY - drawH, drawW, drawH);
    ctx.restore();
    return;
  }

  const rings = 8;
  const ringHalfHeight = 7;
  for (let i = 0; i < rings; i++) {
    const yOff = TORNADO_BOTTOM_OFFSET - ringHalfHeight -
      (TORNADO_DRAW_HEIGHT - 2 * ringHalfHeight) * i / (rings - 1);
    const w = 14 + i * 5;
    const tilt = Math.sin(time * 18 + i) * 5;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(94, 234, 212, 0.85)' : 'rgba(224, 242, 254, 0.8)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(tilt, yOff, w, ringHalfHeight, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawWindWall(ctx: CanvasRenderingContext2D, wall: WindWallEntity, time: number): void {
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
      const maxWallH = Math.max(60, yasuoSprites.getMaxFrameHeight('wind_wall'));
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
