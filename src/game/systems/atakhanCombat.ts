import { atakhanPhaseAt, bridgeArenaBounds } from './bridgeBossPhases';
import { karmaWireBlocked } from './karmaWindWall';
import { getEnemyOffense } from './encounterBalance';
import type { AtakhanAction, EnemyEntity } from '../types';
import { ENEMY_TEMPLATES, REGIONS } from '../worldData';
import { areAllBridgeAlliesDefeated, damageBridgeAlly, startBridgeCollapse, type BridgeAllyId } from './bridgeEncounter';
import { addShake, damagePlayer, knockupDuelPlayer, spawnBurst, spawnFloatingText } from './combat';
import type { GameEngineContext } from './context';
import type { HomingTarget } from './homingProjectile';
import { canStepInDirection } from './terrainAwareness';

export const ATAKHAN_SKILLS = {
  cleave: { name: 'VUỐT HỦY DIỆT', windup: .7, power: 1.3 },
  volley: { name: 'HẮC CẦU', windup: .85, power: .9 },
  rupture: { name: 'GAI HUYẾT SẮC', windup: 1.05, power: 1.5 },
  dive: { name: 'BỔ NHÀO HUYẾT ẢNH', windup: 1.17, power: 1.28 },
} as const;
const RANGED_ROTATION = ['volley', 'rupture'] as const;
const RECOVERY = .65;

export interface AtakhanTarget {
  kind: 'player' | 'ally';
  allyId?: BridgeAllyId;
  x: number;
  y: number;
  bottomY: number;
  dist: number;
}

export function selectAtakhanTarget(ctx: GameEngineContext, e: EnemyEntity): AtakhanTarget | null {
  const ex = e.x + e.w / 2;
  const ey = e.y + e.h / 2;
  let best: AtakhanTarget | null = null;

  const p = ctx.player;
  if (p.hp > 0) {
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    best = { kind: 'player', x: px, y: py, bottomY: p.y + p.h, dist: Math.hypot(px - ex, py - ey) };
  }

  if (e.bridgeSkirmish && ctx.bridgeAssist?.opened && ctx.bridgeAssist.allies) {
    for (const id of ['irelia', 'shen', 'karma'] as const) {
      const ally = ctx.bridgeAssist.allies[id];
      if (!ally || ally.defeated || ally.hp <= 0) continue;
      const ax = ally.x;
      const ay = ally.y + ally.h / 2;
      const dist = Math.hypot(ax - ex, ay - ey);
      if (!best || dist < best.dist) {
        best = { kind: 'ally', allyId: id, x: ax, y: ay, bottomY: ally.y + ally.h, dist };
      }
    }
  }

  return best;
}

export function cancelAtakhanAttack(e: EnemyEntity): void {
  if (!e.atakhanAction) return;
  e.atakhanAction = undefined;
  e.atakhanFlightPose = undefined;
  e.aiState = 'recover';
  e.aiTimer = RECOVERY;
  e.attackCooldown = Math.max(e.attackCooldown, RECOVERY);
  e.vx = 0;
}

export function beginAtakhanAttack(
  ctx: GameEngineContext,
  e: EnemyEntity,
  kind: AtakhanAction['kind'],
  targetOverride?: AtakhanTarget,
): void {
  const target = targetOverride ?? selectAtakhanTarget(ctx, e);
  if (!target) return;
  const originX = e.x + e.w / 2;
  const originY = e.y + e.h;
  const readsMovement = usesBridgeTactics(ctx,e) && kind === 'rupture' && target.kind === 'player' && ctx.player.onGround;
  const lead = readsMovement ? Math.max(-66,Math.min(66,ctx.player.vx * .22)) : 0;
  const targetX = target.x + lead;
  const facing = targetX >= originX ? 1 : -1;
  const phase = usesBridgeTactics(ctx,e) ? (ctx.bridgeAssist?.phase ?? atakhanPhaseAt(e.hp,e.maxHp)) : undefined;
  const enraged = phase === undefined ? e.hp <= e.maxHp * .5 : phase === 3;
  const zones: AtakhanAction['zones'] = [];
  let diveToX:number|undefined;
  if (kind === 'cleave') {
    zones.push({ x: originX + (facing > 0 ? 0 : -170), y: originY - 102, w: 170, h: 102 });
  } else if (kind === 'dive') {
    const bounds = bridgeArenaBounds(ctx.bridgeAssist);
    const range = 92;
    diveToX = bounds ? Math.max(bounds.left+range,Math.min(bounds.right-range,targetX)) : targetX;
    zones.push({x:diveToX-range,y:originY-106,w:range*2,h:106});
    e.atakhanDiveReadyAt = ctx.time + (phase===3 ? 5.0 : 7.1);
    e.atakhanFlightPose = 'lift';
  } else if (kind === 'rupture') {
    // Lock to the platform below the target, so jumping never lifts the ground hazard.
    const region = REGIONS[ctx.save.currentRegion];
    const surfaces = region.platforms.filter(plat => targetX >= plat.x && targetX <= plat.x + plat.w &&
      plat.y >= target.bottomY - 10);
    const ground = surfaces.length ? Math.min(...surfaces.map(plat => plat.y)) : region.groundY;
    const offsets = enraged ? [-144, 0, 144] : phase===2 ? [0, facing*120] : [0];
    for (const offset of offsets) {
      const x = Math.max(0, Math.min(region.width - 84, targetX + offset - 42));
      zones.push({ x, y: ground - 80, w: 84, h: 80 });
    }
  }
  const targetRef: AtakhanAction['targetRef'] = target.kind === 'ally' && target.allyId
    ? { kind: 'ally', id: target.allyId }
    : { kind: 'player' };
  e.facing = facing;
  e.vx = 0;
  e.aiState = 'windup';
  e.atakhanLastMove = kind;
  e.aiTimer = ATAKHAN_SKILLS[kind].windup;
  e.atakhanAction = {
    kind, elapsed: 0, windup: e.aiTimer, facing, originX, originY,
    angle: Math.atan2(target.y - (originY - e.h / 2), targetX - originX),
    zones, enraged, resolved: false, targetRef,diveToX,
  };
}

// Structural damage is measured in bridge-integrity percentage points, not champion HP.
// Keep the existing time pressure, and add an impact only for a resolved strike on the deck.
const BRIDGE_STRIKE_INTEGRITY = { cleave: 1.65, rupture: 1.35, dive: 3.1 } as const;
const BRIDGE_MAX_STRIKE_INTEGRITY = 3.5;

function damageBridgeFromStrike(ctx: GameEngineContext, e: EnemyEntity, a: AtakhanAction): void {
  const fight = ctx.bridgeAssist;
  if (a.kind === 'volley' || !usesBridgeTactics(ctx,e) || !fight || fight.enemy !== e ||
      !fight.phase || fight.phaseScene || fight.collapse || e.dead ||
      fight.bridgeIntegrity === undefined) return;
  const deck = REGIONS.ionia_bridge.platforms.find(platform => platform.style === 'bridge');
  if (!deck) return;
  const impacts = a.zones.filter(z =>
    z.x < deck.x + deck.w && z.x + z.w > deck.x &&
    z.y < deck.y + deck.h && z.y + z.h >= deck.y - 2
  ).length;
  if (!impacts) return;
  // Multizone ruptures in later phases hit more of the bridge, with a cap per cast.
  const loss = Math.min(BRIDGE_MAX_STRIKE_INTEGRITY, BRIDGE_STRIKE_INTEGRITY[a.kind] * impacts);
  fight.bridgeIntegrity = Math.max(0, fight.bridgeIntegrity - loss);
  ctx.hudVitalDirty = true;
  if (fight.bridgeIntegrity <= 1e-6) startBridgeCollapse(ctx);
}

function resolveAttack(ctx: GameEngineContext, e: EnemyEntity, a: AtakhanAction): void {
  const spec = ATAKHAN_SKILLS[a.kind];
  if (a.kind === 'volley') {
    const count = a.enraged ? 5 : 3;
    const speed = a.enraged ? 410 : 370;
    const homingTarget: HomingTarget = a.targetRef ?? { kind: 'player' };
    for (let i = 0; i < count; i++) {
      const angle = a.angle + (i - (count - 1) / 2) * .25;
      ctx.projectiles.push({
        x: a.originX, y: a.originY - e.h / 2,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        radius: 9, damage: getEnemyOffense(e, 'magic') * spec.power, color: '#fb7185', glowColor: '#be123c',
        fromPlayer: false, life: 2.2, style: 'orb', isSkill: true,
        homing: { target: homingTarget, turnRate: 1.6 },
        sourceName: e.name,
      });
    }
  } else {
    const damageKind = a.kind === 'rupture' || a.kind === 'dive' ? 'magic' : 'physical';
    const damage = getEnemyOffense(e, damageKind) * spec.power;
    const p = ctx.player;
    if (p.hp > 0 && a.zones.some(z => p.x + p.w > z.x && p.x < z.x + z.w &&
      p.y + p.h > z.y && p.y < z.y + z.h)) {
      const dealt = damagePlayer(ctx, damage, 'skill', e.name, 'normal', damageKind);
      if ((a.kind === 'rupture' || a.kind === 'dive') && dealt !== null && dealt > 0 && p.hp > 0) {
        knockupDuelPlayer(ctx);
      }
    }
    if (e.bridgeSkirmish && ctx.bridgeAssist?.opened && ctx.bridgeAssist.allies) {
      for (const id of ['irelia', 'shen', 'karma'] as const) {
        const ally = ctx.bridgeAssist.allies[id];
        if (!ally || ally.defeated || ally.hp <= 0) continue;
        const left = ally.x - ally.w / 2;
        if (a.zones.some(z => left + ally.w > z.x && left < z.x + z.w &&
          ally.y + ally.h > z.y && ally.y < z.y + z.h)) {
          damageBridgeAlly(ctx, id, damage, damageKind);
        }
      }
    }
    for (const z of a.zones) spawnBurst(ctx, z.x + z.w / 2, z.y + z.h - 10, '#fb7185', 12, 145);
    damageBridgeFromStrike(ctx,e,a);
  }
}

function usesBridgeTactics(ctx:GameEngineContext,e:EnemyEntity):boolean {
  return !ctx.dev.isDevMode && ctx.save.currentRegion === 'ionia_bridge' &&
    Boolean(e.bridgeSkirmish && ctx.bridgeAssist?.opened);
}

export function chooseAtakhanMove(ctx:GameEngineContext,e:EnemyEntity,target:AtakhanTarget): AtakhanAction['kind'] {
  const origin={x:e.x+e.w/2,y:e.y+e.h/2};
  const close=Math.abs(target.x-origin.x)<=155 && Math.abs(target.y-origin.y)<=100;
  const next=RANGED_ROTATION[(e.atakhanMoveIndex ?? 0)%RANGED_ROTATION.length];
  if (!usesBridgeTactics(ctx,e)) return close ? 'cleave' : next;
  const phase=ctx.bridgeAssist?.phase ?? atakhanPhaseAt(e.hp,e.maxHp);
  const region=REGIONS[ctx.save.currentRegion];
  const groundTarget=region.platforms.some(floor=>target.x>=floor.x && target.x<=floor.x+floor.w &&
    Math.abs(floor.y-target.bottomY)<=70);
  const fromPlayerWall=ctx.windWalls.filter(wall=>wall.life>.22);
  const protectedLane=karmaWireBlocked(fromPlayerWall,origin,target,false);
  const dx=Math.abs(target.x-origin.x);
  if (phase>=2 && groundTarget && dx>=132 && dx<=430 && e.atakhanLastMove !== 'dive' &&
      (e.atakhanDiveReadyAt ?? 0) <= ctx.time && (!protectedLane || phase===3)) return 'dive';
  if (close) return phase>=2 && groundTarget && e.atakhanLastMove === 'cleave' ? 'rupture' : 'cleave';
  if (groundTarget && protectedLane) return 'rupture';
  if (!groundTarget && next === 'rupture') return 'volley';
  if (next === e.atakhanLastMove) return next === 'volley' && groundTarget ? 'rupture' : 'volley';
  return next;
}

/** Runs only after the bridge introduction has returned control to the player. */
export function updateAtakhanCombat(ctx: GameEngineContext, e: EnemyEntity, dt: number): void {
  if (ctx.bridgeAssist?.enemy===e && (ctx.bridgeAssist.phaseScene || ctx.bridgeAssist.collapse)) return;
  if (e.dead || ctx.player.hp <= 0 || (ctx.dev.isDevMode && (ctx.dev.panelOpen || !ctx.dev.enemyAiActive))) {
    cancelAtakhanAttack(e);
    e.aggroAlert = false;
    e.vx = 0;
    return;
  }
  if ((e.atakhanDodgeCd ?? 0) > 0) {
    e.atakhanDodgeCd = Math.max(0, (e.atakhanDodgeCd ?? 0) - dt);
  }
  const phase = usesBridgeTactics(ctx,e) ? (ctx.bridgeAssist?.phase ?? atakhanPhaseAt(e.hp,e.maxHp)) : undefined;
  const enraged = phase === undefined ? e.hp <= e.maxHp * .5 : phase === 3;
  if (enraged && !e.atakhanEnragedNotified && e.bossEngaged) {
    e.atakhanEnragedNotified = true;
    spawnFloatingText(ctx, e.x + e.w / 2, e.y - 24, 'CUỒNG NỘ!', '#fb7185', 1.15, true, 'status');
    spawnBurst(ctx, e.x + e.w / 2, e.y + e.h / 2, '#be123c', 18, 190);
  }

  const a = e.atakhanAction;
  if (a) {
    e.aggroAlert = a.targetRef?.kind === 'player';
    e.vx = 0;
    e.facing = a.facing;
    a.elapsed += dt;
    if (a.kind === 'dive' && !a.resolved && a.diveToX !== undefined) {
      const shape=sampleAtakhanDive(a.elapsed/a.windup,a.originX,a.originY,a.diveToX);
      e.x=shape.x-e.w/2;
      e.y=shape.footY-e.h;
      e.vy=0;
      e.onGround=shape.stage===undefined;
      e.atakhanFlightPose=shape.stage;
    }
    if (!a.resolved && a.elapsed >= a.windup) {
      a.resolved = true;
      resolveAttack(ctx, e, a);
      if (ctx.bridgeAssist?.enemy === e && ctx.bridgeAssist.collapse) return;
      if(a.kind==='dive') {
        e.atakhanFlightPose=undefined;
        addShake(ctx,12,.28);
        if(ctx.bridgeAssist?.enemy===e) ctx.bridgeAssist.introImpactThisTick=true;
        spawnBurst(ctx,e.x+e.w/2,e.y+e.h-3,'#fb7185',26,230);
      }
      e.attackCooldown = a.enraged ? .95 : 1.35;
    }
    e.aiState = a.resolved ? 'recover' : 'windup';
    e.aiTimer = Math.max(0, (a.resolved ? a.windup + RECOVERY : a.windup) - a.elapsed);
    if (a.elapsed >= a.windup + RECOVERY) {
      e.atakhanAction = undefined;
      e.aiState = 'patrol';
    }
    return;
  }
  if (e.aiState === 'recover' && e.aiTimer > 0) {
    e.aiTimer = Math.max(0, e.aiTimer - dt);
    e.vx = 0;
    return;
  }
  // Yone-bot-inspired dodge jump against incoming Yasuo Q3 tornadoes.
  if (e.onGround && (e.atakhanDodgeCd ?? 0) <= 0) {
    const ex = e.x + e.w / 2;
    const inbound = ctx.tornadoes.some((tor) => {
      if (tor.owner || tor.vx === 0) return false;
      const distX = ex - tor.x;
      const approaching = (tor.vx > 0 && distX > 0 && distX < 210) || (tor.vx < 0 && distX < 0 && distX > -210);
      return approaching && Math.abs(tor.y - (e.y + e.h - 24)) < 90;
    });
    if (inbound) {
      e.atakhanDodgeCd = enraged ? 2.2 : 3.2;
      e.vy = -580;
      e.onGround = false;
      spawnFloatingText(ctx, ex, e.y - 18, 'NÉ ĐÒN!', '#fda4af', .82, false, 'status');
      return;
    }
  }
  const target = selectAtakhanTarget(ctx, e);
  if (!target) { e.aggroAlert = false; e.vx = 0; return; }
  const dx = target.x - (e.x + e.w / 2);
  const dy = target.y - (e.y + e.h / 2);
  e.facing = dx >= 0 ? 1 : -1;
  e.aiState = 'chase';
  const ignoreLeash = Boolean(e.bridgeSkirmish && areAllBridgeAlliesDefeated(ctx.bridgeAssist));
  e.aggroAlert = target.kind === 'player' && (ignoreLeash || target.dist <= 560);
  if ((!ignoreLeash && Math.hypot(dx, dy) > 560) || !e.onGround) { e.vx = 0; return; }
  e.bossEngaged = true;
  const kind = chooseAtakhanMove(ctx,e,target);
  const inRange = Math.abs(dx) < (kind === 'cleave' ? 155 : 460) && Math.abs(dy) < 240;
  if (inRange && e.attackCooldown <= 0) {
    beginAtakhanAttack(ctx, e, kind, target);
    if (kind !== 'cleave') e.atakhanMoveIndex = (e.atakhanMoveIndex ?? 0) + 1;
  } else {
    const region = REGIONS[ctx.save.currentRegion];
    const wantsMove = Math.abs(dx) > (kind === 'cleave' ? 120 : 320);
    const canAdvance = wantsMove && canStepInDirection(region, e.x + e.w / 2, e.y + e.h, e.w, e.facing, 6);
    const speedScale = enraged ? 1.4 : 1.15;
    e.vx = canAdvance ? e.facing * ENEMY_TEMPLATES[e.kind].speed * speedScale : 0;
  }
}


export function sampleAtakhanDive(progress:number,fromX:number,floor:number,toX:number) {
  const t=Math.max(0,Math.min(1,progress));
  const advance=Math.max(0,Math.min(1,(t-.10)/.90));
  const ease=advance*advance*(3-2*advance);
  const height=t<.38 ? 245*Math.sin(t/.38*Math.PI/2) : t<.61 ? 245 : 245*(1-((t-.61)/.39)**2.15);
  const stage = t>=1 ? undefined : t<.36 ? 'lift' : t<.62 ? 'glide' : 'dive';
  return {x:fromX+(toX-fromX)*ease,footY:floor-height,stage} as const;
}
