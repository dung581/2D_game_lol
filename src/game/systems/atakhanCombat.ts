import { getEnemyOffense } from './encounterBalance';
import type { AtakhanAction, EnemyEntity } from '../types';
import { ENEMY_TEMPLATES, REGIONS } from '../worldData';
import { areAllBridgeAlliesDefeated, damageBridgeAlly, type BridgeAllyId } from './bridgeEncounter';
import { damagePlayer, knockupDuelPlayer, spawnBurst, spawnFloatingText } from './combat';
import type { GameEngineContext } from './context';
import type { HomingTarget } from './homingProjectile';
import { canStepInDirection } from './terrainAwareness';

export const ATAKHAN_SKILLS = {
  cleave: { name: 'VUỐT HỦY DIỆT', windup: .7, power: 1.3 },
  volley: { name: 'HẮC CẦU', windup: .85, power: .9 },
  rupture: { name: 'GAI HUYẾT SẮC', windup: 1.05, power: 1.5 },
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
  const targetX = target.x;
  const facing = targetX >= originX ? 1 : -1;
  const enraged = e.hp <= e.maxHp * .5;
  const zones: AtakhanAction['zones'] = [];
  if (kind === 'cleave') {
    zones.push({ x: originX + (facing > 0 ? 0 : -170), y: originY - 102, w: 170, h: 102 });
  } else if (kind === 'rupture') {
    // Lock to the platform below the target, so jumping never lifts the ground hazard.
    const region = REGIONS[ctx.save.currentRegion];
    const surfaces = region.platforms.filter(plat => targetX >= plat.x && targetX <= plat.x + plat.w &&
      plat.y >= target.bottomY - 10);
    const ground = surfaces.length ? Math.min(...surfaces.map(plat => plat.y)) : region.groundY;
    for (const offset of enraged ? [-144, 0, 144] : [0]) {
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
  e.aiTimer = ATAKHAN_SKILLS[kind].windup;
  e.atakhanAction = {
    kind, elapsed: 0, windup: e.aiTimer, facing, originX, originY,
    angle: Math.atan2(target.y - (originY - e.h / 2), targetX - originX),
    zones, enraged, resolved: false, targetRef,
  };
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
    const damageKind = a.kind === 'rupture' ? 'magic' : 'physical';
    const damage = getEnemyOffense(e, damageKind) * spec.power;
    const p = ctx.player;
    if (p.hp > 0 && a.zones.some(z => p.x + p.w > z.x && p.x < z.x + z.w &&
      p.y + p.h > z.y && p.y < z.y + z.h)) {
      const dealt = damagePlayer(ctx, damage, 'skill', e.name, 'normal', damageKind);
      if (a.kind === 'rupture' && dealt !== null && dealt > 0 && p.hp > 0) {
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
  }
}

/** Runs only after the bridge introduction has returned control to the player. */
export function updateAtakhanCombat(ctx: GameEngineContext, e: EnemyEntity, dt: number): void {
  if (e.dead || ctx.player.hp <= 0 || (ctx.dev.isDevMode && (ctx.dev.panelOpen || !ctx.dev.enemyAiActive))) {
    cancelAtakhanAttack(e);
    e.aggroAlert = false;
    e.vx = 0;
    return;
  }
  if ((e.atakhanDodgeCd ?? 0) > 0) {
    e.atakhanDodgeCd = Math.max(0, (e.atakhanDodgeCd ?? 0) - dt);
  }
  const enraged = e.hp <= e.maxHp * .5;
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
    if (!a.resolved && a.elapsed >= a.windup) {
      a.resolved = true;
      resolveAttack(ctx, e, a);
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
  const close = Math.abs(dx) <= 155 && Math.abs(dy) <= 100;
  const kind = close ? 'cleave' : RANGED_ROTATION[(e.atakhanMoveIndex ?? 0) % RANGED_ROTATION.length];
  const inRange = Math.abs(dx) < (kind === 'cleave' ? 155 : 460) && Math.abs(dy) < 240;
  if (inRange && e.attackCooldown <= 0) {
    beginAtakhanAttack(ctx, e, kind, target);
    if (!close) e.atakhanMoveIndex = (e.atakhanMoveIndex ?? 0) + 1;
  } else {
    const region = REGIONS[ctx.save.currentRegion];
    const wantsMove = Math.abs(dx) > (kind === 'cleave' ? 120 : 320);
    const canAdvance = wantsMove && canStepInDirection(region, e.x + e.w / 2, e.y + e.h, e.w, e.facing, 6);
    const speedScale = enraged ? 1.4 : 1.15;
    e.vx = canAdvance ? e.facing * ENEMY_TEMPLATES[e.kind].speed * speedScale : 0;
  }
}
