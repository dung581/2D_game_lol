import { recordCampaignChampions } from './championTrial';
import { SHEN_Q_SLOW_MOVE_SCALE } from '../champions/shenKit';
import { CHAMPION_RESOURCE, newCombatResource, updateResource } from './combatResource';
import { getIreliaRMoveScale } from './ireliaRVisual';
import { cancelRavinePursuit, isRavineMeleePursuer, updateRavinePursuit } from './ravinePursuit';
import { ATAKHAN_LEGACY_KIND } from './atakhanStory';
import { getEngagedForestYone, isForestYone } from './yoneForestEncounter';
import { cancelBotPlatformRoute, botPlatformDropThrough, updateBotPlatformPursuit, updateFallbackBossDescent, consumeBotClimbFrame } from './botPlatformPursuit';
import { RANGED_BASIC_TURN_RATE } from './rangedBasicTarget';
import { createChampionBot } from '../championBot';
import { updateChampionBot } from '../champions/championBotRunner';
import type { EnemyEntity, EnemyKind } from '../types';
import { ENEMY_TEMPLATES, REGIONS } from '../worldData';
import { damagePlayer } from './combat';
import { getCampaignEnemyStats, getEnemyOffense } from './encounterBalance';
import type { GameEngineContext } from './context';
import { GRAVITY } from './physics';
import { cancelAtakhanAttack, updateAtakhanCombat } from './atakhanCombat';
import {
  canStepInDirection,
  clampLeftXToSpan,
  findSafeRecoveryPosition,
  getSafeLeapSpeed,
  getWalkableSpanAt,
} from './terrainAwareness';

export function spawnEnemyFromTemplate(
  ctx: GameEngineContext,
  spawnIndex: number,
  kind: EnemyKind,
  x: number,
  y: number,
  patrolMinX: number,
  patrolMaxX: number
): void {
  const tmpl = ENEMY_TEMPLATES[kind];
  // Snapshot on spawn so enemies do not gain HP in the middle of a fight.
  const stats = ctx.dev.isDevMode
    ? { hp: tmpl.hp, atk: tmpl.atk, magicPower: tmpl.magicPower, level: undefined }
    : getCampaignEnemyStats(ctx.save.currentRegion, kind, ctx.save.level);
  const left = x - tmpl.w / 2;
  const onGround = REGIONS[ctx.save.currentRegion].platforms.some(
    (plat) => y === plat.y && left + tmpl.w > plat.x + 4 && left < plat.x + plat.w - 4
  );
  ctx.enemies.push({
    uid: ctx.nextEnemyUid++,
    spawnIndex,
    kind,
    name: tmpl.name,
    level: stats.level,
    isBoss: tmpl.isBoss,
    isDummy: Boolean(tmpl.isDummy),
    bot: tmpl.botChampion ? createChampionBot(tmpl.botChampion, ctx.save.level) : undefined,
    resource: newCombatResource(tmpl.resource ?? (tmpl.botChampion ? CHAMPION_RESOURCE[tmpl.botChampion] : undefined),
      tmpl.botChampion ? ctx.save.level : stats.level ?? 1),
    x: left,
    y: y - tmpl.h,
    vx: 0,
    vy: 0,
    w: tmpl.w,
    h: tmpl.h,
    facing: -1,
    hp: stats.hp,
    maxHp: stats.hp,
    dummyHealth: tmpl.isDummy
      ? { hp: Math.max(500, ctx.player.maxHp), maxHp: Math.max(500, ctx.player.maxHp), recoveryTimer: 0 }
      : undefined,
    atk: stats.atk,
    magicPower: ('magicPower' in stats ? stats.magicPower : undefined),
    expReward: tmpl.expReward,
    goldReward: tmpl.goldReward,
    patrolMinX,
    patrolMaxX,
    onGround,
    airborneTimer: 0,
    knockedUpAt: -Infinity,
    suspendedTimer: 0,
    stunnedUntilLanding: false,
    hitFlashTimer: 0,
    aiState: 'patrol',
    aiTimer: 0,
    attackCooldown: 0.6 + Math.random() * 0.8,
    telegraphDuration: tmpl.telegraphDuration,
    attackType: tmpl.attackType,
    markedByETimer: 0,
    dead: false,
  });
}

export function updateEnemies(ctx: GameEngineContext, dt: number): void {
  const region = REGIONS[ctx.save.currentRegion];
  const px = ctx.player.x + ctx.player.w / 2;
  const py = ctx.player.y + ctx.player.h / 2;

  for (const e of ctx.enemies) {
    if (e.dead || (e.bridgeSkirmish && (!ctx.bridgeAssist?.opened || ctx.bridgeAssist.phaseScene || ctx.bridgeAssist.collapse))) continue;
    const tmpl = ENEMY_TEMPLATES[e.kind];

    updateResource(e.resource, dt);
    if (e.onGround && e.bot) e.bot.jumpCount = 0;

    e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    if (e.dummyHealth?.recoveryTimer && e.dummyHealth.recoveryTimer > 0) {
      e.dummyHealth.recoveryTimer = Math.max(0, e.dummyHealth.recoveryTimer - dt);
      if (e.dummyHealth.recoveryTimer === 0) e.dummyHealth.hp = e.dummyHealth.maxHp;
    }
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    e.airborneTimer = Math.max(0, e.airborneTimer - dt);
    if (e.stunTimer) e.stunTimer = Math.max(0, e.stunTimer - dt);

    if (e.suspendedTimer > 0) {
      cancelAtakhanAttack(e);
      e.suspendedTimer -= dt;
      e.devDrop = undefined;
      cancelBotPlatformRoute(e);
      cancelRavinePursuit(e);
      e.aggroAlert = false;
      if (e.bot) e.bot.action = null;
      e.vx = 0;
      e.vy = 0;
      continue;
    }

    if (e.isBoss && e.bot) {
      const detectionRange = e.kind === 'boss_yone' ? 460 : 480;
      e.aggroAlert = ctx.player.hp > 0 && (!ctx.dev.isDevMode || ctx.dev.enemyAiActive) &&
        ((isForestYone(ctx, e) && e.bossEngaged === true) ||
          Math.hypot(px - (e.x + e.w / 2), py - (e.y + e.h / 2)) < detectionRange);
      if (e.aggroAlert && e.kind === 'boss_yone') {
        if (isForestYone(ctx,e)) recordCampaignChampions(ctx,'yone');
        e.bossEngaged = true;
      }
    }
    const shenTaunt = !e.isDummy && (e.shenTauntedUntil ?? 0) > ctx.time;
    const followingPlatformRoute = updateBotPlatformPursuit(ctx, e, dt);
    const controlledDevDescent = !shenTaunt && !followingPlatformRoute && updateFallbackBossDescent(ctx, e);
    const controlledPlatformRoute = followingPlatformRoute || controlledDevDescent;
    if (!controlledDevDescent && e.bot && updateChampionBot(ctx, e, e.bot, dt, followingPlatformRoute)) continue;
    if (consumeBotClimbFrame(e)) continue;

    e.vy = Math.min(920, e.vy + GRAVITY * dt);

    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;
    const groundedSpan = e.onGround ? getWalkableSpanAt(region, ex, e.y + e.h, e.w) : null;
    const distToPlayer = Math.hypot(px - ex, py - ey);
    const start = region.id === 'wasteland_prologue' && !ctx.dev.isDevMode
      ? region.spawns[e.spawnIndex] : undefined;
    const onHomeLedge = !!start && e.onGround && Math.abs(e.y + e.h - start.y) < 2;
    const guardedLedge = !!start && start.y !== region.groundY;
    // A target outside the ledge's walking lane is not a chase target.
    const canChase = guardedLedge
      ? onHomeLedge && px >= e.patrolMinX && px <= e.patrolMaxX && Math.abs(ey - py) < 55
      : !start || Math.abs(ey - py) < 74;

    const ravinePursuer = isRavineMeleePursuer(ctx, e);
    let ravineChasing = false;
    const aiActive = ctx.player.hp > 0 && (!ctx.dev.isDevMode || ctx.dev.enemyAiActive);
    if (!aiActive) e.aggroAlert = false;
    else if (!e.bot && !e.isDummy && !ravinePursuer && e.kind !== 'boss_azakana') {
      const committed = e.aiState === 'windup' || e.aiState === 'recover';
      e.aggroAlert = (distToPlayer <= 480 && canChase) || Boolean(committed && e.aggroAlert);
    }
    const timedStun = (e.stunTimer ?? 0) > 0;
    if (timedStun) e.vx = 0;
    const stunned = e.airborneTimer > 0 || e.stunnedUntilLanding || timedStun;
    if (shenTaunt && ctx.player.hp>0 && (!ctx.dev.isDevMode || !ctx.dev.panelOpen) && !e.bot && !stunned) {
      cancelAtakhanAttack(e);
      e.aiTimer=Math.max(0,e.aiTimer-dt);
      if(e.aiState==='windup')e.aiState='chase';
      e.aggroAlert = true;
      e.facing = px >= ex ? 1 : -1;
      const ranged=e.attackType==='ranged'||e.attackType==='summon';
      const reach = ranged ? tmpl.attackRange : 82;
      if (distToPlayer <= reach) {
        e.vx = 0;
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 1.15;
          e.aiState = 'recover';
          e.aiTimer = .32;
          if(ranged){
            const angle=Math.atan2(py-ey,px-ex),speed=440;
            ctx.projectiles.push({owner:e,x:ex+e.facing*20,y:ey-6,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,radius:7,damage:e.atk,damageKind:'physical',color:tmpl.accentColor,glowColor:tmpl.accentColor,fromPlayer:false,life:2.6,homing:{target:{kind:'player'},turnRate:RANGED_BASIC_TURN_RATE},style:e.kind==='shadow_archer'?'arrow':'orb',isSkill:false,sourceName:e.name+' · Khiêu khích'});
          }else damagePlayer(ctx, e.atk, 'basic', e.name + ' · Khiêu khích');
        }
      } else {
        e.aiState = 'chase';
        if (ravinePursuer) ravineChasing = updateRavinePursuit(ctx, e, dt);
        if (!ravineChasing && !followingPlatformRoute) e.vx = groundedSpan && canStepInDirection(region,ex,e.y + e.h,e.w,e.facing,4) ? e.facing * tmpl.speed : 0;
      }
    } else if (ctx.dev.isDevMode && e.devPracticeMinion && !stunned) {
      e.vx = 0;
    } else if (!controlledPlatformRoute && !e.bot && !e.isDummy && !stunned) {
      if (e.kind === 'boss_azakana') {
        updateAtakhanCombat(ctx, e, dt);
        if(e.atakhanAction?.kind==='dive' && !e.atakhanAction.resolved) continue;
      } else if (e.aiState === 'windup') {
        e.vx = 0;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          executeEnemyAttack(ctx, e);
          e.aiState = 'recover';
          e.aiTimer = 0.42;
          e.attackCooldown = e.isBoss ? 1.45 : 1.5;
        }
      } else if (e.aiState === 'recover') {
        e.vx *= 0.85;
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.aiState = 'patrol';
        }
      } else if (ctx.dev.isDevMode && !ctx.dev.enemyAiActive) {
        e.facing = px >= ex ? 1 : -1;
        e.vx = 0;
      } else if (ravinePursuer && (ravineChasing = updateRavinePursuit(ctx, e, dt))) {
        // The ravine AI planned its own movement and landing.
      } else if (!ravinePursuer && distToPlayer <= 480 && canChase) {
        if (e.isBoss) e.bossEngaged = true;
        e.facing = px >= ex ? 1 : -1;
        if (distToPlayer <= tmpl.attackRange && e.attackCooldown <= 0) {
          e.aiState = 'windup';
          e.aiTimer = e.telegraphDuration;
          e.vx = 0;
        } else if (distToPlayer > tmpl.attackRange * 0.72) {
          const canAdvance = !groundedSpan || canStepInDirection(region, ex, e.y + e.h, e.w, e.facing, 4);
          e.vx = canAdvance ? e.facing * tmpl.speed : 0;
        } else {
          e.vx = 0;
        }
      } else {
        const patrolMin = groundedSpan ? Math.max(e.patrolMinX, groundedSpan.minCenter) : e.patrolMinX;
        const patrolMax = groundedSpan ? Math.min(e.patrolMaxX, groundedSpan.maxCenter) : e.patrolMaxX;
        const safeMin = patrolMin <= patrolMax ? patrolMin : (groundedSpan ? groundedSpan.minCenter : e.patrolMinX);
        const safeMax = patrolMin <= patrolMax ? patrolMax : (groundedSpan ? groundedSpan.maxCenter : e.patrolMaxX);
        if (e.vx === 0) e.vx = (e.facing || 1) * tmpl.speed * 0.55;
        if (ex <= safeMin) {
          e.facing = 1;
          e.vx = safeMin < safeMax ? tmpl.speed * 0.55 : 0;
        } else if (ex >= safeMax) {
          e.facing = -1;
          e.vx = safeMin < safeMax ? -tmpl.speed * 0.55 : 0;
        }
      }
    } else if (!e.bot && stunned) {
      cancelAtakhanAttack(e);
      cancelRavinePursuit(e);
      e.vx *= 0.94;
    }

    const slow = e.bridgeSkirmish && (ctx.bridgeAssist?.slowUntil ?? 0) > ctx.time ? .62 : 1;
    const wallSlow = getIreliaRMoveScale(ctx.slashArcs, e, e.x + e.w / 2, e.y + e.h, false);
    e.x += e.vx * dt * Math.min(slow, wallSlow, (e.shenQSlowUntil ?? 0) > ctx.time ? SHEN_Q_SLOW_MOVE_SCALE : 1);
    e.x = Math.max(20, Math.min(region.width - e.w - 20, e.x));
    if (!stunned && groundedSpan && !controlledPlatformRoute && e.onGround) {
      const clampedX = clampLeftXToSpan(e.x, e.w, groundedSpan);
      if (clampedX !== e.x) {
        e.x = clampedX;
        e.vx = 0;
      }
    }
    if (!stunned && onHomeLedge && !ravineChasing && (!ravinePursuer || e.aiState === 'patrol')) {
      const center = e.x + e.w / 2;
      const safe = Math.max(e.patrolMinX, Math.min(e.patrolMaxX, center));
      if (center !== safe) {
        e.x = safe - e.w / 2;
        e.vx = 0;
        if (guardedLedge) e.facing = center < safe ? 1 : -1;
      }
    }

    const prevFootY = e.y + e.h;
    e.y += e.vy * dt;
    const newFootY = e.y + e.h;
    e.onGround = false;

    for (const plat of region.platforms) {
      if (plat.oneWay && botPlatformDropThrough(e)) continue;
      if (e.x + e.w <= plat.x + 4 || e.x >= plat.x + plat.w - 4) continue;
      if (e.vy >= 0 && prevFootY <= plat.y + 10 && newFootY >= plat.y) {
        e.y = plat.y - e.h;
        e.vy = 0;
        e.onGround = true;
        if (e.kind !== ATAKHAN_LEGACY_KIND || e.airborneTimer <= 0) e.knockedUpAt = -Infinity;
        e.stunnedUntilLanding = false;
        if (e.bot) e.bot.jumpCount = 0;
        break;
      }
    }

    // Safety net: if knockback ever pushes a living enemy/boss off into the abyss, restore it on a safe platform.
    if (!e.dead && !e.isDummy && e.y > region.height + 80) {
      const safePos = findSafeRecoveryPosition(region, e);
      cancelAtakhanAttack(e);
      if (e.bot) e.bot.action = null;
      e.x = safePos.x;
      e.y = safePos.y;
      e.vx = 0;
      e.vy = 0;
      e.onGround = true;
      e.airborneTimer = 0;
      e.stunnedUntilLanding = false;
      e.devDrop = undefined;
      cancelBotPlatformRoute(e);
      cancelRavinePursuit(e);
      e.aggroAlert = false;
      e.aiState = 'patrol';
    }
  }
}

export function executeEnemyAttack(ctx: GameEngineContext, e: EnemyEntity): void {
  const px = ctx.player.x + ctx.player.w / 2;
  const py = ctx.player.y + ctx.player.h / 2;
  const ex = e.x + e.w / 2;
  const ey = e.y + e.h / 2;

  if (e.attackType === 'ranged' || e.attackType === 'summon') {
    const count = e.isBoss ? 3 : 1;
    const isSkillProj = e.isBoss || e.kind === 'noxus_cannoneer' || e.kind === 'sun_mage' || e.kind==='falls_channeler';
    for (let i = 0; i < count; i++) {
      const angleBase = Math.atan2(py - ey, px - ex);
      const angle = angleBase + (i - (count - 1) / 2) * 0.22;
      const speed = e.kind === 'noxus_cannoneer' ? 390 : 440;
      const style = e.kind === 'shadow_archer'
        ? 'arrow'
        : e.kind === 'noxus_cannoneer'
        ? 'cannon'
        : e.kind === 'sun_mage' || e.kind === 'boss_azir'
        ? 'sunbolt'
        : 'orb';

      ctx.projectiles.push({
        x: ex + e.facing * 20,
        y: ey - 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: style === 'cannon' ? 9 : 7,
        damage: getEnemyOffense(e, style === 'orb' || style === 'sunbolt' ? 'magic' : 'physical'),
        color: ENEMY_TEMPLATES[e.kind].accentColor,
        glowColor: ENEMY_TEMPLATES[e.kind].accentColor,
        fromPlayer: false,
        life: 2.6,
        homing: e.isBoss || (e.kind === 'shadow_archer' && !ctx.dev.isDevMode && ctx.save.currentRegion === 'wasteland_prologue')
          ? { target: { kind: 'player' }, turnRate: RANGED_BASIC_TURN_RATE } : undefined,
        style,
        isSkill: isSkillProj,
        sourceName: e.name,
      });
    }
    return;
  }

  if (e.attackType === 'leap') {
    const region = REGIONS[ctx.save.currentRegion];
    const safeSpeed = getSafeLeapSpeed(region, e, 320);
    // On the bridge the same sweeping strike is a grounded lunge, not a jump.
    if (!e.bridgeSkirmish) e.vy = -340;
    e.vx = e.facing * safeSpeed;
    if (e.kind === 'boss_azakana') {
      ctx.projectiles.push({
        x: ex + e.facing * 24,
        y: ey,
        vx: e.facing * 420,
        vy: 0,
        radius: 9,
        damage: getEnemyOffense(e, 'magic') * 0.85,
        color: '#fb7185',
        glowColor: '#be123c',
        fromPlayer: false,
        life: 2.0,
        style: 'orb',
        homing: { target: { kind: 'player' }, turnRate: 1.6 },
        isSkill: true,
        sourceName: e.name,
      });
    }
  }

  const hitDist = e.isBoss ? 125 : 88;
  if (Math.hypot(px - ex, py - ey) <= hitDist) {
    const hitKind: 'basic' | 'skill' = e.isBoss || e.attackType === 'leap' ? 'skill' : 'basic';
    damagePlayer(ctx, e.atk, hitKind, e.name,'normal',e.kind==='falls_skimmer'?'magic':'physical');
  }
}

export function updateRespawns(ctx: GameEngineContext, dt: number): void {
  const region = REGIONS[ctx.save.currentRegion];
  if (getEngagedForestYone(ctx)) return;
  for (let i = ctx.respawnTimers.length - 1; i >= 0; i--) {
    ctx.respawnTimers[i].timer -= dt;
    if (ctx.respawnTimers[i].timer <= 0) {
      const idx = ctx.respawnTimers[i].spawnIndex;
      const sp = region.spawns[idx];
      if (sp) {
        spawnEnemyFromTemplate(ctx, idx, sp.kind, sp.x, sp.y, sp.patrolMinX, sp.patrolMaxX);
      }
      ctx.respawnTimers.splice(i, 1);
    }
  }
}
