import { safeSkillDestination } from '../systems/skillTerrain';
import {isYoneBotUntargetable} from '../yone';
import { ATAKHAN_LEGACY_KIND } from '../systems/atakhanStory';
import { aimMeleeBasicAttack, isBasicTargetable } from '../systems/meleeTargeting';
import { soundFX } from '../audio';
import { addShake, computeChampionStats, damageEnemy, knockupEnemy, spawnBurst, spawnFloatingText } from '../systems/combat';
import type { GameEngineContext } from '../systems/context';
import { handleEnemyDeath } from '../systems/quests';
import type { EnemyEntity } from '../types';
import {
  LAST_BREATH,
  Q3_MIN_COOLDOWN,
  REGIONS,
  SWEEPING_BLADE,
  YASUO_TORNADO,
  YASUO_TORNADO_RECOVERY,
  getChampionAttackSpeedScale,
  getChampionBasicAttackTime,
} from '../worldData';
import { yasuoUltShield, YASUO_R_SHIELD_AFTER } from '../systems/yasuoFlow';
import { selectYasuoAnimFrame } from './yasuoRenderer';

function isRecoveringFromTornado(ctx: GameEngineContext): boolean {
  const p = ctx.player;
  return p.attackAnimKind === 'q3' && p.attackAnimTimer > 1e-6;
}

export function tryBasicAttackYasuo(ctx: GameEngineContext): void {
  const p = ctx.player;
  if (p.hp <= 0) return;
  if (p.basicAttackCooldown > 0 || p.attackAnimTimer > 0 || p.dashingTimer > 0 || p.wAnimTimer > 0 || p.ultTimer > 0) return;

  const lockedUid = aimMeleeBasicAttack(ctx);
  p.attackAnimKind = 'basic';
  p.basicAttackVariant = Math.random() < 0.5 ? 1 : 2;
  p.basicAttackCooldown = getChampionBasicAttackTime(ctx.getChampion(), ctx.save.level);
  p.attackAnimTimer = 0.30;
  if (!soundFX.playYasuoSfx('basicCast')) soundFX.playSlash(false);
  if (!soundFX.playYasuoVoice('attackVoice')) soundFX.playYasuoVoice('attackGrunt');
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  let target: EnemyEntity | undefined;
  let nearestEdge = 84;
  for (const enemy of ctx.enemies) {
    if (!isBasicTargetable(ctx, enemy) || (lockedUid !== undefined && enemy.uid !== lockedUid) || Math.abs(enemy.y + enemy.h / 2 - cy) > (p.h + enemy.h) * 0.42) continue;
    const distance = (enemy.x + enemy.w / 2 - cx) * p.facing;
    const edge = distance - enemy.w / 2;
    if (distance >= -enemy.w / 2 && edge < nearestEdge) {
      nearestEdge = edge;
      target = enemy;
    }
  }
  if (target) {
    const baseDmg = computeChampionStats(ctx.save.level, ctx.getChampion(), ctx.save.ioniaGear,ctx.save.darkSealStacks).attack;
    damageEnemy(
      ctx,
      target,
      baseDmg,
      false,
      false,
      'Đánh thường',
      'basic',
      'physical',
      (deadEnemy) => handleEnemyDeath(ctx, deadEnemy)
    );
  }
}

export function tryCastQ(ctx: GameEngineContext): void {
  if (isRecoveringFromTornado(ctx)) return;
  const p = ctx.player;
  const noCd = ctx.dev.isDevMode && ctx.dev.noCooldown;
  const isQ3 = p.qStacks >= 2;
  const q3Locked = isQ3 && p.cdQ > 0.001;
  if ((!noCd && p.cdQ > 0) || q3Locked || p.ultTimer > 0) return;

  const champ = ctx.getChampion();
  const qSpeedScale = getChampionAttackSpeedScale(champ, ctx.save.level);
  p.cdQ = isQ3 ? Q3_MIN_COOLDOWN : noCd ? 0 : p.maxCdQ;
  p.attackAnimTimer = 0.30 / qSpeedScale;

  const baseDmg = computeChampionStats(ctx.save.level, champ, ctx.save.ioniaGear,ctx.save.darkSealStacks).attack;

  // If Q is cast during E dash -> EQ Circular Wind Slash!
  if (p.dashingTimer > 0) {
    const isTornadoSpin = p.qStacks >= 2;
    p.attackAnimTimer = 0.36 / qSpeedScale;
    p.attackAnimKind = 'eq';
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h * 0.5;
    const radius = 128;

    ctx.slashArcs.push({
      x: cx,
      y: cy,
      facing: p.facing,
      angle: 0,
      radius,
      life: 0.24,
      maxLife: 0.24,
      color: isTornadoSpin ? '#5eead4' : '#38bdf8',
      kind: 'q_spin',
    });

    if (!soundFX.playYasuoSfx('eqCast')) soundFX.playSlash(isTornadoSpin);
    soundFX.playYasuoVoice(isTornadoSpin ? 'q3Voice' : p.qStacks ? 'q2Voice' : 'q1Voice', isTornadoSpin);
    let hitAny = false;
    for (const e of ctx.enemies) {
      if (e.dead) continue;
      const ex = e.x + e.w / 2;
      const ey = e.y + e.h / 2;
      if (Math.hypot(ex - cx, ey - cy) <= radius + e.w * 0.4) {
        hitAny = true;
        damageEnemy(
          ctx,
          e,
          baseDmg * (isTornadoSpin ? 1.55 : 1.2),
          true,
          isTornadoSpin,
          isTornadoSpin ? 'EQ3 Lốc' : 'EQ Xoáy',
          'skill',
          'physical',
          (deadEnemy) => handleEnemyDeath(ctx, deadEnemy)
        );
        if (isTornadoSpin) {
          knockupEnemy(ctx, e);
        }
      }
    }
    if (isTornadoSpin) {
      p.qStacks = 0;
      p.qStackTimer = 0;
      p.q3ReadyFadeTimer = 0.24;
    } else if (hitAny) {
      p.qStacks = Math.min(2, p.qStacks + 1);
      if (p.qStacks === 2) soundFX.playYasuoSfx('qReady');
      p.qStackTimer = 8.0;
    }
    return;
  }

  // 3rd Q: Unleash Tornado!
  if (p.qStacks >= 2) {
    ctx.tutorialFlags.qTornado = true;
    p.qStacks = 0;
    p.qStackTimer = 0;
    p.q3ReadyFadeTimer = 0.24;
    p.attackAnimKind = 'q3';
    p.attackAnimTimer = YASUO_TORNADO_RECOVERY;
    if (!soundFX.playYasuoSfx('q3Cast')) soundFX.playTornado();
    soundFX.playYasuoVoice('q3Voice', true);
    addShake(ctx, 4.5, 0.16);

    ctx.tornadoes.push({
      x: p.x + p.w / 2 + p.facing * 26,
      y: p.y + p.h * 0.48,
      vx: p.facing * YASUO_TORNADO.speed,
      radius: 52,
      life: YASUO_TORNADO.life,
      damage: baseDmg * 1.35,
      hitIds: new Set<number>(),
      rotation: 0,
    });
    return;
  }

  // Standard Q1 / Q2 Directional Steel Tempest thrust
  p.attackAnimKind = p.qStacks === 0 ? 'q1' : 'q2';
  const reach = 128;
  const hitX = p.facing === 1 ? p.x + p.w * 0.5 : p.x + p.w * 0.5 - reach;
  const hitY = p.y + 8;
  const hitH = p.h - 10;

  ctx.slashArcs.push({
    x: p.x + p.w / 2 + p.facing * 18,
    y: p.y + p.h * 0.5,
    facing: p.facing,
    angle: 0,
    radius: 105,
    life: 0.16,
    maxLife: 0.16,
    color: p.qStacks === 1 ? '#5eead4' : '#e0f2fe',
    kind: 'q_thrust',
  });

  if (!soundFX.playYasuoSfx('qCast')) soundFX.playSlash(false);
  soundFX.playYasuoVoice(p.qStacks ? 'q2Voice' : 'q1Voice');
  let hitAny = false;
  for (const e of ctx.enemies) {
    if (e.dead) continue;
    if (
      e.x < hitX + reach &&
      e.x + e.w > hitX &&
      e.y < hitY + hitH &&
      e.y + e.h > hitY
    ) {
      hitAny = true;
      damageEnemy(
        ctx,
        e,
        baseDmg,
        false,
        false,
        p.qStacks === 0 ? 'Q1' : 'Q2',
        'skill',
        'physical',
        (deadEnemy) => handleEnemyDeath(ctx, deadEnemy)
      );
    }
  }

  if (hitAny) {
    p.qStacks = Math.min(2, p.qStacks + 1);
    if (p.qStacks === 2) soundFX.playYasuoSfx('qReady');
    p.qStackTimer = 8.0;
  }
}

export function tryCastW(ctx: GameEngineContext): void {
  if (isRecoveringFromTornado(ctx)) return;
  const p = ctx.player;
  const noCd = ctx.dev.isDevMode && ctx.dev.noCooldown;
  if ((!noCd && p.cdW > 0) || p.ultTimer > 0) {
    return;
  }

  p.cdW = noCd ? 0 : p.maxCdW;
  p.wAnimTimer = 0.28;
  ctx.tutorialFlags.windWall = true;
  if (!soundFX.playYasuoSfx('wCast')) soundFX.playWindWall();
  soundFX.playYasuoVoice('wVoice');

  const wallW = 24;
  const wallH = 126;
  const wallX = p.facing === 1 ? p.x + p.w + 34 : p.x - 34 - wallW;
  const wallY = p.y + p.h - wallH + 6;

  ctx.windWalls.push({
    x: wallX,
    y: wallY,
    w: wallW,
    h: wallH,
    facing: p.facing,
    life: 3.8,
    maxLife: 3.8,
  });

  spawnBurst(ctx, wallX + wallW / 2, wallY + wallH / 2, '#5eead4', 16, 170);
}

export function tryCastE(ctx: GameEngineContext): void {
  if (isRecoveringFromTornado(ctx)) return;
  const p = ctx.player;
  const noCd = ctx.dev.isDevMode && ctx.dev.noCooldown;
  if ((!noCd && p.cdE > 0) || p.dashingTimer > 0 || p.ultTimer > 0) return;

  p.maxCdE = SWEEPING_BLADE.missCooldown;
  p.cdE = noCd ? 0 : p.maxCdE;
  ctx.tutorialFlags.dash = true;
  p.dashingTimer = 0.24;
  p.invulnTimer = Math.max(p.invulnTimer, 0.26);
  p.dashVx = p.facing * 680;
  p.vy = Math.min(p.vy, 0);
  p.attackAnimTimer = 0;
  p.attackAnimKind = 'e';
  p.scaleX = 1.12;
  p.scaleY = 0.92;

  if (!soundFX.playYasuoSfx('eCast')) soundFX.playDash();
  soundFX.playYasuoVoice('eVoice');
  spawnBurst(ctx, p.x + p.w / 2, p.y + p.h * 0.5, '#38bdf8', 10, 150);
}

export function canCastR(ctx: GameEngineContext): boolean {
  const p = ctx.player;
  const noCooldown = ctx.dev.isDevMode && ctx.dev.noCooldown;
  return ctx.getChampion() === 'yasuo' && ctx.gameState === 'PLAYING' && p.hp > 0 && p.ultTimer <= 0 &&
    (noCooldown || p.cdR <= 0) && !isRecoveringFromTornado(ctx);
}

export function getLastBreathTargets(ctx: GameEngineContext): EnemyEntity[] {
  const p = ctx.player;
  const px = p.x + p.w / 2;
  const py = p.y + p.h / 2;
  const candidates = ctx.enemies.flatMap((enemy) => {
    if (enemy.dead || isYoneBotUntargetable(enemy) || (enemy.onGround && enemy.kind !== ATAKHAN_LEGACY_KIND) || enemy.airborneTimer <= 0 || enemy.knockedUpAt === -Infinity || enemy.stunnedUntilLanding) return [];
    const x = enemy.x + enemy.w / 2;
    const y = enemy.y + enemy.h / 2;
    const distance = Math.hypot(x - px, y - py);
    return distance <= LAST_BREATH.range ? [{ enemy, x, y, distance }] : [];
  });
  candidates.sort((a, b) => b.enemy.knockedUpAt - a.enemy.knockedUpAt || a.distance - b.distance);
  const anchor = candidates[0];
  if (!anchor) return [];
  return candidates
    .filter(({ x, y }) => Math.hypot(x - anchor.x, y - anchor.y) <= LAST_BREATH.groupRadius)
    .map(({ enemy }) => enemy);
}

export function tryCastR(ctx: GameEngineContext): void {
  const p = ctx.player;
  const noCd = ctx.dev.isDevMode && ctx.dev.noCooldown;
  if (!canCastR(ctx)) {
    return;
  }

  const px = p.x + p.w / 2;
  const targets = getLastBreathTargets(ctx);
  if (targets.length === 0) {
    spawnFloatingText(ctx, px, p.y - 12, 'Chưa có mục tiêu dùng R!', '#94a3b8', 0.88);
    return;
  }

  p.cdR = noCd ? 0 : p.maxCdR;
  ctx.tutorialFlags.ult = true;
  p.ultTimer = LAST_BREATH.duration;
  Object.assign(ctx.yone,yasuoUltShield(p.resource,p.maxHp,ctx.yone.shield,p.ultTimer));
  ctx.hudVitalDirty = true;
  soundFX.playYasuoSfx('shieldOn');
  p.ultSlashStep = 0;
  p.ultTargets = targets;
  p.invulnTimer = 1.15;
  p.armorPenTimer = 6.0;

  const anchor = targets[0];
  const anchorCx = anchor.x + anchor.w / 2;
  if (Math.abs(anchorCx - px) > 6) {
    p.facing = anchorCx >= px ? 1 : -1;
  }

  const region = REGIONS[ctx.save.currentRegion];
  let supportY = anchor.y + anchor.h;
  let bestDelta = Infinity;
  for (const plat of region.platforms) {
    if (anchorCx >= plat.x && anchorCx <= plat.x + plat.w && plat.y >= anchor.y + anchor.h - 12) {
      const delta = plat.y - (anchor.y + anchor.h);
      if (delta < bestDelta) {
        bestDelta = delta;
        supportY = plat.y;
      }
    }
  }

  p.ultStartX = p.x;
  p.ultStartY = p.y;
  const landing=safeSkillDestination(ctx,p,anchorCx-p.w/2-p.facing*22,Math.max(80,supportY-p.h),true);
  p.ultGroundY = landing.y;
  p.ultAirX = landing.x;
  p.ultAirY = Math.max(70, Math.min(p.ultGroundY - 64, anchor.y - 26));
  p.vx = 0;
  p.vy = 0;

  for (const target of targets) {
    target.suspendedTimer = target.suspendedMaxDuration = LAST_BREATH.duration;
    target.stunnedUntilLanding = true;
    target.vy = 0;
  }

  if (!soundFX.playYasuoSfx('rCast')) soundFX.playLastBreath();
  soundFX.playYasuoVoice('rVoice', true);
  ctx.hitstopTimer = 0.055;
  addShake(ctx, 9, 0.45);
  spawnFloatingText(ctx, anchorCx, anchor.y - 22, 'TRĂN TRỐI!', '#5eead4', 1.25);
}

export function updateUltSequence(ctx: GameEngineContext, dt: number): void {
  const p = ctx.player;
  if (p.ultTimer <= 0) return;

  p.ultTimer = Math.max(0, p.ultTimer - dt);
  if (p.ultTimer === 0 && ctx.yone.shieldTimer > YASUO_R_SHIELD_AFTER) ctx.yone.shieldTimer = YASUO_R_SHIELD_AFTER;
  p.vx = 0;
  p.vy = 0;

  const elapsed = LAST_BREATH.duration - p.ultTimer;
  const baseDmg = computeChampionStats(ctx.save.level, ctx.getChampion(), ctx.save.ioniaGear,ctx.save.darkSealStacks).attack;

  // Smoothly drive Yasuo through Startup Leap -> Aerial Flurry -> Ground Slam Finisher
  if (elapsed < 0.11) {
    p.x = p.ultStartX;
    p.y = p.ultStartY;
  } else if (elapsed < 0.22) {
    const t = (elapsed - 0.11) / 0.11;
    const ease = 1 - Math.pow(1 - t, 2);
    p.x = p.ultStartX + (p.ultAirX - p.ultStartX) * ease;
    p.y = p.ultStartY + (p.ultAirY - p.ultStartY) * ease;
  } else if (elapsed < 0.70) {
    p.x = p.ultAirX;
    p.y = p.ultAirY;
    if (Math.random() < 0.35) {
      const frame = selectYasuoAnimFrame(p, ctx.time);
      p.afterimages.push({
        x: p.x,
        y: p.y,
        facing: p.facing,
        alpha: 0.55,
        anim: frame.anim,
        frameIndex: frame.frameIndex,
      });
    }
  } else if (elapsed < 0.83) {
    const t = (elapsed - 0.70) / 0.13;
    const ease = t * t;
    p.x = p.ultAirX;
    p.y = p.ultAirY + (p.ultGroundY - p.ultAirY) * ease;
  } else {
    p.x = p.ultAirX;
    p.y = p.ultGroundY;
  }

  const triggerSlash = (step: number, dmgMult: number, angle: number) => {
    p.ultSlashStep = step;
    if (p.ultTargets.some(target => !target.dead) && !soundFX.playYasuoSfx(step === 4 ? 'rLand' : 'rHit')) soundFX.playHit(step === 4);
    for (const target of p.ultTargets) {
      if (target.dead) continue;
      const cx = target.x + target.w / 2;
      const cy = target.y + target.h / 2;
      ctx.slashArcs.push({
        x: cx,
        y: cy,
        facing: 1,
        angle,
        radius: 78,
        life: 0.2,
        maxLife: 0.2,
        color: step === 4 ? '#fbbf24' : '#5eead4',
        kind: 'r_slash',
      });
      damageEnemy(
        ctx,
        target,
        baseDmg * dmgMult,
        step === 4,
        step === 4,
        `R Đòn ${step}`,
        'skill',
        'physical',
        (deadEnemy) => handleEnemyDeath(ctx, deadEnemy),
        false,
        { allowRandomCrit: false, hitAudio: false }
      );
    }
    if (step === 4) {
      ctx.hitstopTimer = 0.06;
      addShake(ctx, 11, 0.28);
      spawnBurst(ctx, p.x + p.w / 2, p.y + p.h, '#5eead4', 26, 290);
    }
  };

  if (p.ultSlashStep === 0 && elapsed >= 0.24) triggerSlash(1, 0.40, -0.55);
  if (p.ultSlashStep === 1 && elapsed >= 0.42) triggerSlash(2, 0.40, 0.65);
  if (p.ultSlashStep === 2 && elapsed >= 0.65) triggerSlash(3, 0.50, -0.1);
  if (p.ultSlashStep === 3 && elapsed >= 0.82) triggerSlash(4, 0.75, 1.57);
}
