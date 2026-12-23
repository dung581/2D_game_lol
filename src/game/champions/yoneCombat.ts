import { limitSkillTravelX, safeSkillDestination } from '../systems/skillTerrain';
import { addYoneWHitEffect, preloadYoneWHitEffect } from './yoneWHitEffect';
import { ATAKHAN_LEGACY_KIND } from '../systems/atakhanStory';
import { getWalkableSpanAt } from '../systems/terrainAwareness';
import { aimMeleeBasicAttack, getLockedBasicTarget, isBasicTargetable } from '../systems/meleeTargeting';
import { soundFX } from '../audio';
import { yoneRReachesBody } from '../systems/attackGeometry';
import { addShake, computeChampionStats, damageEnemy, knockupEnemy, spawnBurst, spawnFloatingText } from '../systems/combat';
import type { GameEngineContext } from '../systems/context';
import { handleEnemyDeath } from '../systems/quests';
import type { CombatSkill, EnemyEntity } from '../types';
import {
  Q3_MIN_COOLDOWN,
  REGIONS,
  getChampionAttackSpeedScale,
  getChampionBasicAttackTime,
} from '../worldData';
import {
  YONE_MOVES,
  YONE_E_ECHO_RATIO,
  YONE_E_UNTARGETABLE_SECONDS,
  YONE_Q3_DASH,
  YONE_Q3_RECOVERY,
  YONE_R_DASH,
  YONE_R_PULL_DURATION,
  crossesYoneRGust,
  YONE_RECALL_WINDUP,
  YONE_SPIRIT_DURATION,
  YoneAction,
  YoneMove,
  YoneSpirit,
  getYoneRecallDuration,
  isYoneExecuteReady,
  sampleYoneRecall,
} from '../yone';

export function clampYoneX(ctx: GameEngineContext, x: number): number {
  const rightEdge = REGIONS[ctx.save.currentRegion].width - ctx.player.w - 12;
  return Math.max(12, Math.min(rightEdge, x));
}

export function clearYoneCombat(ctx: GameEngineContext): void {
  ctx.yone.action = null;
  ctx.yone.spirit = null;
  ctx.yone.shield = 0;
  ctx.yone.shieldTimer = 0;
  ctx.yone.nextSlashRight = false;
  ctx.yone.q3Recovery = 0;
}

export function isYoneUnstoppable(ctx: GameEngineContext): boolean {
  return ctx.getChampion() === 'yone' && (ctx.yone.action?.kind === 'r' || ctx.yone.action?.kind === 'eBack');
}

export function beginYoneAction(
  ctx: GameEngineContext,
  kind: YoneAction['kind'],
  duration: number = YONE_MOVES[kind].duration
): void {
  const { x, y, facing } = ctx.player;
  const endX = kind === 'r' ? limitSkillTravelX(ctx,ctx.player,x + facing * YONE_R_DASH.distance) : x;
  ctx.yone.action = {
    kind,
    elapsed: 0,
    duration,
    rGroundedAtCast: kind === 'r' ? ctx.player.onGround : undefined,
    q3TargetUid: kind === 'q3' ? getLockedBasicTarget(ctx)?.uid : undefined,
    x,
    y,
    endX,
    facing,
    impacts: [],
  };
}

export function tryBasicAttackYone(ctx: GameEngineContext): void {
  const p = ctx.player;
  if (p.hp <= 0 || ctx.yone.action || ctx.yone.q3Recovery > 1e-6 || p.basicAttackCooldown > 0) return;
  const lockedUid = aimMeleeBasicAttack(ctx);
  p.basicAttackCooldown = getChampionBasicAttackTime(ctx.getChampion(), ctx.save.level);
  beginYoneAction(ctx, ctx.yone.nextSlashRight ? 'slashRight' : 'slashLeft');
  if (!soundFX.playYoneGameVoice('attackVoice')) soundFX.playYoneGameVoice('attackGrunt');
  const action = ctx.yone.action as YoneAction | null;
  if (action) action.basicTargetUid = lockedUid;
  ctx.yone.nextSlashRight = !ctx.yone.nextSlashRight;
}

export function tryCastYoneSkill(ctx: GameEngineContext, skill: CombatSkill): void {
  const p = ctx.player;
  if (p.hp <= 0 || ctx.yone.q3Recovery > 1e-6 || ctx.yone.action?.kind === 'eBack') return;
  if (skill === 'E' && ctx.yone.spirit) {
    if (ctx.yone.action?.kind !== 'eStart' && ctx.yone.action?.kind !== 'r') beginYoneRecall(ctx);
    return;
  }
  const noCd = ctx.dev.isDevMode && ctx.dev.noCooldown;
  const cooldown = { Q: p.cdQ, W: p.cdW, E: p.cdE, R: p.cdR }[skill];
  const isQ3 = skill === 'Q' && p.qStacks >= 2;
  const q3Locked = isQ3 && p.cdQ > 0.001;
  if (ctx.yone.action || (!noCd && cooldown > 0) || q3Locked) return;

  switch (skill) {
    case 'Q': {
      p.cdQ = isQ3 ? Q3_MIN_COOLDOWN : noCd ? 0 : p.maxCdQ;
      const moveKind = p.qStacks >= 2 ? 'q3' : p.qStacks === 1 ? 'qRight' : 'qLeft';
      beginYoneAction(
        ctx,
        moveKind,
        YONE_MOVES[moveKind].duration / getChampionAttackSpeedScale(ctx.getChampion(), ctx.save.level)
      );
      soundFX.playYoneGameVoice(isQ3 ? 'q3Voice' : 'qVoice', isQ3);
      if (p.qStacks >= 2) {
        p.qStacks = p.qStackTimer = 0;
        p.q3ReadyFadeTimer = 0.24;
      }
      break;
    }
    case 'W':
      preloadYoneWHitEffect();
      p.cdW = noCd ? 0 : p.maxCdW;
      beginYoneAction(ctx, 'w');
      soundFX.playYoneGameVoice('wVoice');
      break;
    case 'E':
      ctx.yone.spirit = { x: p.x, y: p.y, facing: p.facing, remaining: YONE_SPIRIT_DURATION, damage: new Map() };
      beginYoneAction(ctx, 'eStart');
      soundFX.playYoneEVoice('cast');
      p.x = limitSkillTravelX(ctx,p,p.x + p.facing * 58);
      p.invulnTimer = Math.max(p.invulnTimer, YONE_E_UNTARGETABLE_SECONDS);
      if (!soundFX.playYoneGameSfx('eCast')) soundFX.playDash();
      spawnBurst(ctx, p.x + p.w / 2, p.y + p.h / 2, '#fb174c', 12, 160);
      break;
    case 'R':
      p.cdR = noCd ? 0 : p.maxCdR;
      beginYoneAction(ctx, 'r');
      p.vx = p.vy = 0;
      spawnFloatingText(ctx, p.x + p.w / 2, p.y - 34, 'KHÔNG THỂ NGĂN CẢN', '#fda4af', 0.82, false, 'status');
      soundFX.playYoneR('charge');
      break;
  }
}

export function beginYoneRecall(ctx: GameEngineContext): void {
  const anchor = ctx.yone.spirit;
  if (!anchor) return;
  const p = ctx.player;
  if (p.x !== anchor.x) p.facing = p.x > anchor.x ? 1 : -1;
  p.vx = p.vy = 0;
  beginYoneAction(ctx, 'eBack', getYoneRecallDuration(p, anchor));
  soundFX.playYoneEVoice('recall');
  soundFX.playYoneGameSfx('eSheath');
  spawnFloatingText(ctx, p.x + p.w / 2, p.y - 34, 'KHÔNG THỂ NGĂN CẢN', '#fda4af', 0.82, false, 'status');
}

function finishYoneRecall(ctx: GameEngineContext, anchor: YoneSpirit): void {
  const p = ctx.player;
  ctx.yone.spirit = null;
  ctx.yone.action = null;
  Object.assign(p,safeSkillDestination(ctx,p,anchor.x,anchor.y));
  p.facing = anchor.facing;
  p.vx = p.vy = 0;
  p.invulnTimer = Math.max(p.invulnTimer, 0.23);
  p.cdE = ctx.dev.isDevMode && ctx.dev.noCooldown ? 0 : p.maxCdE;
  soundFX.playYoneGameSfx('eEnd');
  if ([...anchor.damage].some(([enemy, damage]) => !enemy.dead && ctx.enemies.includes(enemy) && damage > 0)) {
    soundFX.playYoneGameSfx('ePop');
  }
  for (const [enemy, damage] of anchor.damage) {
    if (!enemy.dead && ctx.enemies.includes(enemy)) {
      const execute = isYoneExecuteReady(enemy, anchor);
      const recallDamage = execute ? Math.ceil(enemy.hp) : damage * YONE_E_ECHO_RATIO;
      damageEnemy(
        ctx,
        enemy,
        recallDamage,
        false,
        false,
        execute ? 'E Kết Liễu' : 'E Nhập Xác',
        'echo',
        'physical',
        (deadEnemy) => handleEnemyDeath(ctx, deadEnemy),
        execute,
        { hitAudio: false },
      );
    }
  }
  spawnBurst(ctx, p.x + p.w / 2, p.y + p.h / 2, '#fb174c', 14, 170);
}

export function updateYoneCombat(ctx: GameEngineContext, dt: number): void {
  ctx.yone.q3Recovery = Math.max(0, ctx.yone.q3Recovery - dt);
  const anchor = ctx.yone.spirit;
  if (anchor && ctx.yone.action?.kind !== 'eBack') {
    const before = anchor.remaining;
    anchor.remaining = Math.max(0, anchor.remaining - dt);
    if (before > .9 && anchor.remaining > 0 && anchor.remaining <= .9) soundFX.playYoneGameSfx('eWarn');
    if (anchor.remaining === 0 && ctx.yone.q3Recovery <= 1e-6 && ctx.yone.action?.kind !== 'q3' && ctx.yone.action?.kind !== 'r') beginYoneRecall(ctx);
  }
  const action = ctx.yone.action;
  if (!action) return;

  const move: YoneMove = YONE_MOVES[action.kind];
  const previous = action.elapsed;
  action.elapsed = Math.min(action.duration, previous + dt);
  const p = ctx.player;
  if (action.kind === 'eStart' && previous < .085 && action.elapsed >= .085) soundFX.playYoneGameSfx('eActivate');
  if (action.kind === 'eBack' && anchor) {
    const position = sampleYoneRecall(action, anchor, action.elapsed, action.duration);
    p.x = position.x;
    p.y = position.y;
    if (action.elapsed > YONE_RECALL_WINDUP) {
      if (previous <= YONE_RECALL_WINDUP && !soundFX.playYoneGameSfx('eReturn')) soundFX.playDash();
      p.onGround = false;
    }
    if (action.elapsed >= action.duration) finishYoneRecall(ctx, anchor);
    return;
  }
  if (action.kind === 'q3' || action.kind === 'r') {
    const start = action.kind === 'r' ? YONE_MOVES.r.strike.at : YONE_Q3_DASH.start;
    const end = action.kind === 'r' ? YONE_R_DASH.endAt : YONE_Q3_DASH.end;
    const progress = Math.max(0, Math.min(1, (action.elapsed - start) / (end - start)));
    const intendedX = action.kind === 'r'
      ? action.x + (action.endX - action.x) * progress
      : action.x + action.facing * YONE_Q3_DASH.distance * progress;
    p.x = limitSkillTravelX(ctx,p,intendedX);
    p.facing = action.facing;
    p.vx = 0;
  }
  const strike = move.strike;
  const qSpeedScale = action.kind === 'qLeft' || action.kind === 'qRight' || action.kind === 'q3'
    ? getChampionAttackSpeedScale(ctx.getChampion(), ctx.save.level)
    : 1;
  const strikeAt = strike ? strike.at / qSpeedScale : 0;
  if (strike && previous < strikeAt && action.elapsed >= strikeAt) {
    if (action.kind === 'q3') ctx.yone.q3Recovery = Math.max(0, YONE_Q3_RECOVERY - (previous + dt - strikeAt));
    applyYoneStrike(ctx, action, strike);
  }
  if (action.kind === 'r') {
    updateYoneRTargets(ctx, action);
    if (crossesYoneRGust(previous, action.elapsed, strikeAt, !!action.rDidHit)) soundFX.playYoneR('gust');
  }
  if (action.elapsed >= action.duration) {
    if(action.kind==='q3' && action.q3TargetHit && action.q3TargetUid!==undefined){
      const target=ctx.enemies.find(enemy=>enemy.uid===action.q3TargetUid && isBasicTargetable(ctx,enemy));
      if(target){
        const gap=target.x+target.w/2-p.x-p.w/2;
        if(Math.abs(gap)>1e-6)p.facing=gap>0?1:-1;
      }
    }
    ctx.yone.action = null;
  }
}

function updateYoneRTargets(ctx: GameEngineContext, action: YoneAction): void {
  const targets = action.rTargets;
  if (!targets || targets.length === 0) return;

  const p = ctx.player;
  const pullStart = YONE_MOVES.r.strike.at;
  const progress = Math.max(0, Math.min(1, (action.elapsed - pullStart) / YONE_R_PULL_DURATION));
  const eased = progress * progress * (3 - 2 * progress);
  const groupCenterX = action.endX + p.w / 2 - action.facing * 44;
  const groupCenterY = action.y + p.h * 0.48;
  const holdTime = Math.max(0, action.duration - action.elapsed) + 0.04;

  targets.forEach(({ enemy, startX, startY }, index) => {
    if (enemy.dead) return;
    const spread = (index - (targets.length - 1) / 2) * 30;
    const targetCenterX = groupCenterX + spread;
    const targetX = targetCenterX - enemy.w / 2;
    const targetY = groupCenterY - enemy.h / 2;
    if (enemy.kind === ATAKHAN_LEGACY_KIND) {
      const span = getWalkableSpanAt(REGIONS[ctx.save.currentRegion], startX + enemy.w / 2, startY + enemy.h, enemy.w);
      if (span) {
        const onSupport = Math.max(span.minCenter, Math.min(span.maxCenter, targetCenterX)) - enemy.w / 2;
        enemy.x = startX + (onSupport - startX) * eased;
      }
      enemy.y = startY;
    } else {
      const nextX=limitSkillTravelX(ctx,enemy,startX+(targetX-startX)*eased,12,false);
      Object.assign(enemy,safeSkillDestination(ctx,enemy,nextX,startY+(targetY-startY)*eased,false,false));
    }
    enemy.vx = 0;
    enemy.vy = 0;
    if(holdTime>enemy.suspendedTimer+1e-6)enemy.suspendedMaxDuration=holdTime;
    enemy.suspendedTimer = Math.max(enemy.suspendedTimer, holdTime);
  });
}

function applyYoneStrike(ctx: GameEngineContext, action: YoneAction, strike: NonNullable<YoneMove['strike']>): void {
  const p = ctx.player;
  const lineAttack = action.kind === 'q3' || action.kind === 'r';
  const x = (lineAttack ? action.x : p.x) + p.w / 2;
  const y = (lineAttack ? action.y : p.y) + p.h / 2;
  const baseDmg = computeChampionStats(ctx.save.level, ctx.getChampion(), ctx.save.ioniaGear,ctx.save.darkSealStacks).attack;
  const damage = baseDmg * strike.multiplier;
  const hitType = action.kind === 'slashLeft' || action.kind === 'slashRight' ? 'basic' : 'skill';
  let hits = 0;
  const rTargets: EnemyEntity[] = [];
  let firstHit: EnemyEntity | undefined;
  if (action.kind === 'r') {
    soundFX.playYoneR('dash');
    soundFX.playYoneRVoice();
  }
  else {
    const castCue = action.kind === 'q3' ? 'q3Cast' : action.kind === 'w' ? 'wCast' :
      action.kind === 'slashRight' ? 'basicSpiritCast' : hitType === 'basic' ? 'basicCast' : 'qCast';
    if (!soundFX.playYoneGameSfx(castCue)) soundFX.playSlash(lineAttack || action.kind === 'w');
  }

  for (const enemy of ctx.enemies) {
    if (!isBasicTargetable(ctx, enemy) ||
        (hitType === 'basic' && action.basicTargetUid !== undefined && enemy.uid !== action.basicTargetUid)) continue;
    const ex = enemy.x + enemy.w / 2;
    const ey = enemy.y + enemy.h / 2;
    const distance = (ex - x) * action.facing;
    const hit = action.kind === 'r'
      ? yoneRReachesBody(enemy, x, y, action.facing, strike.reach, strike.height)
      : distance >= -enemy.w / 2 && distance <= strike.reach + enemy.w / 2 &&
        Math.abs(ey - y) <= strike.height + enemy.h * 0.25;
    if (!hit) continue;
    hits++;
    if(action.kind==='q3' && enemy.uid===action.q3TargetUid)action.q3TargetHit=true;
    firstHit ??= enemy;
    const kind = action.kind === 'w' || action.kind === 'r' || action.kind === 'slashRight' ? 'magic' : 'physical';
    damageEnemy(
      ctx,
      enemy,
      damage,
      lineAttack,
      action.kind === 'r',
      strike.label,
      hitType,
      kind,
      (deadEnemy) => handleEnemyDeath(ctx, deadEnemy),
      false,
      { splitPhysicalMagic: action.kind === 'r', hitAudio: false }
    );
    if (action.kind === 'w') addYoneWHitEffect(ctx.slashArcs, enemy, action.facing);
    if (lineAttack) knockupEnemy(ctx, enemy);
    if (action.kind === 'r') {
      action.impacts.push({ x: ex, y: ey });
      if (!enemy.dead) rTargets.push(enemy);
    }
  }

  if (action.kind === 'r') {
    action.rDidHit = hits > 0;
    if (action.rDidHit) soundFX.playYoneR('hit');
    action.rTargets = rTargets.map((enemy) => ({ enemy, startX: enemy.x, startY: enemy.y }));
    if (hits === 0) action.impacts.push({ x: x + action.facing * 145, y });
    addShake(ctx, 6, 0.19);
  }
  if (hits === 0) return;
  if (action.kind !== 'r') {
    const target = firstHit?.kind;
    const hitCue = action.kind === 'q3' ? 'q3Hit' : action.kind === 'w' ? 'wHit' : hitType !== 'basic' ? 'qHit' :
      target === 'dummy' ? 'basicWood' : target === 'sand_sentinel' ? 'basicStone' :
      target === 'noxus_trooper' || target === 'noxus_cannoneer' || target === 'boss_darius' ? 'basicMetal' :
      firstHit?.bot ? 'basicFlesh' : 'basicHit';
    soundFX.playYoneGameSfx(hitCue);
  }
  if (action.kind === 'qLeft' || action.kind === 'qRight') {
    if (p.qStacks === 1) soundFX.playYoneGameSfx('q3Ready');
    p.qStacks = Math.min(2, p.qStacks + 1);
    p.qStackTimer = 8;
  } else if (action.kind === 'w') {
    ctx.yone.shield = Math.round(damage * (0.55 + Math.min(hits, 3) * 0.2));
    ctx.yone.shieldTimer = 2;
    soundFX.playYoneGameSfx('wShield');
    ctx.hudVitalDirty = true;
    spawnFloatingText(ctx, p.x + p.w / 2, p.y - 20, `KHIÊN +${ctx.yone.shield}`, '#fda4af', 0.9);
  }
}
