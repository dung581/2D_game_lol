import { targetReticleSize } from './targetReticle';
import { IRELIA_MARK_SECONDS } from '../champions/ireliaPassive';
import { enemyControlStatus } from './stunBirds';
import { drawChampionBot } from '../champions/botRenderer';
import type { EnemyEntity } from '../types';
import { ENEMY_TEMPLATES, SWEEPING_BLADE } from '../worldData';
import { ATAKHAN_LEGACY_KIND } from './atakhanStory';
import { drawAtakhanSprite } from './atakhanRenderer';
import { getCachedImage } from './imageCache';
import { drawHealingEffect } from './worldRenderer';

const DUMMY_ASSETS = '/assets/dummy';
const DUMMY_HIT_DURATION = 0.46;
const HEALTH_TWEEN_DURATION = 0.2;

interface HealthTween {
  from: number;
  to: number;
  startAt: number;
}

const enemyHealthTweens = new WeakMap<EnemyEntity, { hp: HealthTween; shield: HealthTween }>();

function sampleHealthTween(tween: HealthTween, target: number, time: number): number {
  const progress = Math.min(1, Math.max(0, (time - tween.startAt) / HEALTH_TWEEN_DURATION));
  const visible = tween.to + (tween.from - tween.to) * (1 - progress) ** 2;
  if (target !== tween.to) {
    tween.from = visible;
    tween.to = target;
    tween.startAt = time;
  }
  return visible;
}

function drawTrainingDummy(ctx: CanvasRenderingContext2D, e: EnemyEntity): boolean {
  const hit = e.hitFlashTimer > 0;
  const hitSheet = getCachedImage(`${DUMMY_ASSETS}/dummy_hit_spritesheet.webp`);
  const drawH = e.h * 1.23;

  if (hit && hitSheet) {
    const frameWidth = hitSheet.naturalWidth / 8;
    const frame = Math.min(7, Math.floor((DUMMY_HIT_DURATION - e.hitFlashTimer) * 8 / DUMMY_HIT_DURATION));
    const cropY = hitSheet.naturalHeight * (300 / 1152);
    const cropHeight = hitSheet.naturalHeight * (550 / 1152);
    const drawW = drawH * frameWidth / cropHeight;
    ctx.drawImage(hitSheet, frame * frameWidth, cropY, frameWidth, cropHeight, -drawW / 2, -drawH, drawW, drawH);
    return true;
  }

  const still = getCachedImage(`${DUMMY_ASSETS}/dummy_chibi_transparent.webp`);
  if (still) {
    const sx = still.naturalWidth * (300 / 1344);
    const sy = still.naturalHeight * (20 / 1792);
    const sw = still.naturalWidth * (760 / 1344);
    const sh = still.naturalHeight * (1750 / 1792);
    const drawW = drawH * 760 / 1750;
    ctx.drawImage(still, sx, sy, sw, sh, -drawW / 2, -drawH, drawW, drawH);
    return true;
  }
  return false;
}

function drawEnemyBody(ctx: CanvasRenderingContext2D, e: EnemyEntity, bob: number, time: number): void {
  const tmpl = ENEMY_TEMPLATES[e.kind];
  const cx = e.x + e.w / 2;
  const footY = e.y + e.h;
  const flash = e.hitFlashTimer > 0;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, footY, e.w * 0.45, 6, 0, 0, Math.PI * 2);
  ctx.fill();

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
  ctx.translate(cx + e.facing * lungeOffset, footY + bob + (e.isDummy ? 6 : 0));
  ctx.scale(e.facing, 1);

  if (e.kind === ATAKHAN_LEGACY_KIND && drawAtakhanSprite(ctx, e, time)) {
    ctx.restore();
    return;
  }

  if (e.isDummy) {
    if (!drawTrainingDummy(ctx, e)) {
      ctx.fillStyle = '#a16207';
      ctx.fillRect(-5, -e.h, 10, e.h);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -e.h + 28, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = flash ? '#ffffff' : tmpl.primaryColor;
    ctx.beginPath();
    ctx.roundRect(-e.w * 0.38, -e.h * 0.82, e.w * 0.76, e.h * 0.72, 8);
    ctx.fill();

    ctx.fillStyle = flash ? '#ffffff' : tmpl.accentColor;
    ctx.fillRect(-e.w * 0.34, -e.h * 0.58, e.w * 0.68, 7);

    ctx.fillStyle = flash ? '#ffffff' : '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -e.h * 0.85, e.w * 0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = e.aiState === 'windup' ? '#fef08a' : tmpl.accentColor;
    ctx.fillRect(3, -e.h * 0.87, 6, 3);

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
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  time: number,
  yoneExecuteReady: boolean
): void {
  const cx = e.x + e.w / 2;
  const bob = ENEMY_TEMPLATES[e.kind].hovers ? Math.sin(time * 4 + e.uid) * 4 : 0;
  if (e.bot?.hpPotionRegenTimer && e.bot.hpPotionRegenTimer > 0) {
    drawHealingEffect(ctx, cx, e.y + e.h * 0.4 + bob, e.w, e.h, time);
  }
  if (e.bot) {
    drawChampionBot(ctx, e, e.bot, time);
  } else {
    drawEnemyBody(ctx, e, bob, time);
  }

  if (!e.isBoss || yoneExecuteReady) {
    const barW = 48;
    const barH = 5;
    const bx = cx - barW / 2;
    const by = e.y + bob - 16;

    ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    const hp = e.dummyHealth
      ? e.dummyHealth.hp / e.dummyHealth.maxHp
      : Math.max(0, Math.min(1, e.hp / e.maxHp));
    const shield = Math.max(0, Math.min(1, (e.bot?.shield ?? 0) / e.maxHp));
    let health = enemyHealthTweens.get(e);
    if (!health) {
      health = { hp: { from: hp, to: hp, startAt: time }, shield: { from: shield, to: shield, startAt: time } };
      enemyHealthTweens.set(e, health);
    }
    const hpWidth = sampleHealthTween(health.hp, hp, time) * barW;
    const shieldWidth = sampleHealthTween(health.shield, shield, time) * barW;
    if (shieldWidth > 0) {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(bx, by, Math.min(barW, hpWidth + shieldWidth), barH);
    }
    ctx.fillStyle = yoneExecuteReady ? '#ffadc3' : '#ef4444';
    ctx.fillRect(bx, by, hpWidth, shieldWidth > 0 ? barH - 1 : barH);
    if (shieldWidth > 0) {
      ctx.fillStyle = 'rgba(7,11,20,0.85)';
      ctx.fillRect(bx, by + barH - 1, barW, 1);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(bx, by + barH - 1, shieldWidth, 1);
    }
    if (yoneExecuteReady) {
      const pulse = 0.64 + Math.sin(time * Math.PI * 3.2) * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 111, 151, ${pulse})`;
      ctx.shadowColor = '#fb315b';
      ctx.shadowBlur = 8 * pulse;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx - 1, by - 1, barW + 2, barH + 2);
      ctx.restore();
    }
  }

  if (!e.isBoss && !e.bot && !e.isDummy) {
    const name = e.level === undefined ? e.name : `Lv.${e.level} · ${e.name}`;
    ctx.save();
    ctx.font = '600 9px "Beaufort for LoL", Georgia, serif';
    ctx.textAlign = 'center';
    const labelWidth = Math.min(150, ctx.measureText(name).width + 10);
    const labelY = e.y + bob - 31;
    ctx.fillStyle = 'rgba(7, 11, 20, 0.72)';
    ctx.fillRect(cx - labelWidth / 2, labelY, labelWidth, 12);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(name, cx, labelY + 9, labelWidth - 6);
    ctx.restore();
  }

  const ireliaMark = e.ireliaMarkTimer ?? 0;
  if (ireliaMark > 0) {
    // A compact badge above and beside the health bar, away from the body reticle.
    const x = cx + 35;
    // Above the maximum rotated bounds of the target-reticle sprite, even for large bosses.
    const y = Math.min(e.y + bob - 29, e.y + e.h * .46 - targetReticleSize(e) * Math.SQRT1_2 - 13);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y - 8); ctx.lineTo(x + 8, y); ctx.lineTo(x, y + 8); ctx.lineTo(x - 8, y);
    ctx.closePath();
    ctx.fillStyle = '#281934'; ctx.fill();
    ctx.strokeStyle = '#f7a8db'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#fff0f8'; ctx.font = '700 9px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('Q', x, y + 3);
    ctx.fillStyle = '#e693d4'; ctx.fillRect(x - 6, y + 9, 12 * Math.min(1, ireliaMark / IRELIA_MARK_SECONDS), 1.5);
    ctx.restore();
  }

  if (e.markedByETimer > 0) {
    const markX = cx + Math.max(e.w / 2, 24) + 5;
    const markY = e.y + bob - 17;
    ctx.save();
    ctx.fillStyle = '#172033';
    ctx.fillRect(markX, markY, 16, 16);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '700 10px "Beaufort for LoL", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('E', markX + 8, markY + 11);
    ctx.fillRect(markX, markY + 14, 16 * (e.markedByETimer / SWEEPING_BLADE.markDuration), 2);
    ctx.restore();
  }

  if (!e.isDummy && !e.devPracticeMinion && (e.aggroAlert || (!enemyControlStatus(e) && e.aiState === 'windup'))) {
    ctx.save();
    ctx.font = '700 14px "Beaufort for LoL", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = e.aiState === 'windup' ? '#fb923c' : '#fbbf24';
    ctx.strokeStyle = 'rgba(15, 18, 24, .9)';
    ctx.lineWidth = 3;
    ctx.strokeText('!', cx, e.y + bob - 39);
    ctx.fillText('!', cx, e.y + bob - 39);
    ctx.restore();
  }
  if (e.bot) {
    ctx.save();
    ctx.font = '700 10px "Beaufort for LoL", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('BOT', cx, e.y - (e.airborneTimer > 0 || e.stunnedUntilLanding ? 58 : 23));
    ctx.restore();
  }
}
