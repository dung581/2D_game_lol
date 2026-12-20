import type { AtakhanAction, EnemyEntity } from '../types';
import { ENEMY_TEMPLATES, REGIONS } from '../worldData';
import { damagePlayer, spawnBurst } from './combat';
import type { GameEngineContext } from './context';

export const ATAKHAN_SKILLS = {
  cleave: { name: 'VUỐT HỦY DIỆT', windup: .7, power: 1.3 },
  volley: { name: 'HẮC CẦU', windup: .85, power: .9 },
  rupture: { name: 'GAI HUYẾT SẮC', windup: 1.05, power: 1.5 },
} as const;
const RANGED_ROTATION = ['volley', 'rupture'] as const;
const RECOVERY = .65;

export function cancelAtakhanAttack(e: EnemyEntity): void {
  if (!e.atakhanAction) return;
  e.atakhanAction = undefined;
  e.aiState = 'recover';
  e.aiTimer = RECOVERY;
  e.attackCooldown = Math.max(e.attackCooldown, RECOVERY);
  e.vx = 0;
}

export function beginAtakhanAttack(ctx: GameEngineContext, e: EnemyEntity, kind: AtakhanAction['kind']): void {
  const p = ctx.player;
  const originX = e.x + e.w / 2;
  const originY = e.y + e.h;
  const targetX = p.x + p.w / 2;
  const facing = targetX >= originX ? 1 : -1;
  const enraged = e.hp <= e.maxHp * .5;
  const zones: AtakhanAction['zones'] = [];
  if (kind === 'cleave') {
    zones.push({ x: originX + (facing > 0 ? 0 : -170), y: originY - 102, w: 170, h: 102 });
  } else if (kind === 'rupture') {
    // Lock to the platform below the target, so jumping never lifts the ground hazard.
    const region = REGIONS[ctx.save.currentRegion];
    const surfaces = region.platforms.filter(plat => targetX >= plat.x && targetX <= plat.x + plat.w &&
      plat.y >= p.y + p.h - 10);
    const ground = surfaces.length ? Math.min(...surfaces.map(plat => plat.y)) : region.groundY;
    for (const offset of enraged ? [-144, 0, 144] : [0]) {
      const x = Math.max(0, Math.min(region.width - 84, targetX + offset - 42));
      zones.push({ x, y: ground - 80, w: 84, h: 80 });
    }
  }
  e.facing = facing;
  e.vx = 0;
  e.aiState = 'windup';
  e.aiTimer = ATAKHAN_SKILLS[kind].windup;
  e.atakhanAction = {
    kind, elapsed: 0, windup: e.aiTimer, facing, originX, originY,
    angle: Math.atan2(p.y + p.h / 2 - (originY - e.h / 2), targetX - originX),
    zones, enraged, resolved: false,
  };
}

function resolveAttack(ctx: GameEngineContext, e: EnemyEntity, a: AtakhanAction): void {
  const spec = ATAKHAN_SKILLS[a.kind];
  if (a.kind === 'volley') {
    const count = a.enraged ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const angle = a.angle + (i - (count - 1) / 2) * .25;
      ctx.projectiles.push({
        x: a.originX, y: a.originY - e.h / 2,
        vx: Math.cos(angle) * 320, vy: Math.sin(angle) * 320,
        radius: 9, damage: e.atk * spec.power, color: '#fb7185', glowColor: '#be123c',
        fromPlayer: false, life: 2.2, style: 'orb', isSkill: true,
        homing: { target: { kind: 'player' }, turnRate: 1.6 },
        sourceName: e.name,
      });
    }
  } else {
    const p = ctx.player;
    if (a.zones.some(z => p.x + p.w > z.x && p.x < z.x + z.w &&
      p.y + p.h > z.y && p.y < z.y + z.h)) {
      damagePlayer(ctx, e.atk * spec.power, 'skill', e.name,
        'normal', a.kind === 'rupture' ? 'magic' : 'physical');
    }
    for (const z of a.zones) spawnBurst(ctx, z.x + z.w / 2, z.y + z.h - 10, '#fb7185', 12, 145);
  }
}

/** Runs only after the bridge introduction has returned control to the player. */
export function updateAtakhanCombat(ctx: GameEngineContext, e: EnemyEntity, dt: number): void {
  if (e.dead || ctx.player.hp <= 0 || (ctx.dev.isDevMode && (ctx.dev.panelOpen || !ctx.dev.enemyAiActive))) {
    cancelAtakhanAttack(e);
    e.vx = 0;
    return;
  }
  const a = e.atakhanAction;
  if (a) {
    e.vx = 0;
    e.facing = a.facing;
    a.elapsed += dt;
    if (!a.resolved && a.elapsed >= a.windup) {
      a.resolved = true;
      resolveAttack(ctx, e, a);
      e.attackCooldown = a.enraged ? 1.45 : 1.9;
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
  const dx = ctx.player.x + ctx.player.w / 2 - (e.x + e.w / 2);
  const dy = ctx.player.y + ctx.player.h / 2 - (e.y + e.h / 2);
  e.facing = dx >= 0 ? 1 : -1;
  e.aiState = 'chase';
  if (Math.hypot(dx, dy) > 560 || !e.onGround) { e.vx = 0; return; }
  if (!ctx.dev.isDevMode) e.bossEngaged = true;
  const close = Math.abs(dx) <= 155 && Math.abs(dy) <= 100;
  const kind = close ? 'cleave' : RANGED_ROTATION[(e.atakhanMoveIndex ?? 0) % RANGED_ROTATION.length];
  const inRange = Math.abs(dx) < (kind === 'cleave' ? 155 : 460) && Math.abs(dy) < 240;
  if (inRange && e.attackCooldown <= 0) {
    beginAtakhanAttack(ctx, e, kind);
    if (!close) e.atakhanMoveIndex = (e.atakhanMoveIndex ?? 0) + 1;
  } else {
    e.vx = Math.abs(dx) > (kind === 'cleave' ? 120 : 320) ? e.facing * ENEMY_TEMPLATES[e.kind].speed : 0;
  }
}
