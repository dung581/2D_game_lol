import { bridgeCleared, bridgeWaveRemaining } from './bridgeWave';
import type { DamageKind, EnemyEntity } from '../types';
import type { GameEngineContext } from './context';
import { REGIONS, WIND_BRIDGE_EAST_SHIFT } from '../worldData';
import { executeEnemyAttack, spawnEnemyFromTemplate } from './enemies';
import { spawnBurst, spawnDamageText, spawnFloatingText } from './combat';
import { ATAKHAN_LEGACY_KIND, ATAKHAN_OUTRO_SEC } from './atakhanStory';

export const BRIDGE_FIGHT_X = 1425 + WIND_BRIDGE_EAST_SHIFT;
const ARENA_LEFT = 1240 + WIND_BRIDGE_EAST_SHIFT;
export const BRIDGE_RETREAT_HP = 100;
export const BRIDGE_RUN_IN_SEC = .66;
export const BRIDGE_LINE_SEC = 1.5;
export const BRIDGE_WINDUP_AT = BRIDGE_RUN_IN_SEC + BRIDGE_LINE_SEC * 4;
export const BRIDGE_ATTACK_AT = BRIDGE_WINDUP_AT + .65;
export const BRIDGE_LINES = [
  { speaker: 'Irelia', text: 'Yasuo, lùi khỏi mép cầu!' },
  { speaker: 'Shen', text: 'Đợi nó vung vuốt. Ta che cho.' },
  { speaker: 'Karma', text: 'Ta sẽ ghìm hắn lại.' },
  { speaker: 'Yasuo', text: 'Vậy ta sẽ mở đường.' },
] as const;

export type BridgeAllyId = 'irelia' | 'shen' | 'karma';

export interface BridgeAllyState {
  id: BridgeAllyId;
  name: string;
  /** Center X world coordinate. */
  x: number;
  /** Top Y world coordinate. */
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  hitFlashTimer: number;
  barrier?: { amount: number; expiresAt: number };
  defeated: boolean;
}

export interface BridgeAssist {
  enemy: EnemyEntity;
  startAt: number;
  ireliaAt: number;
  shenAt: number;
  karmaAt: number;
  nextKarmaAt: number;
  slowUntil: number;
  nextIreliaAt: number;
  nextShenAt: number;
  guardUntil: number;
  guardHp: number;
  contributed: boolean;
  opened: boolean;
  introX: number;
  allies?: Record<BridgeAllyId, BridgeAllyState>;
}

export function getBridgeAllyX(fight: BridgeAssist, id: BridgeAllyId, time: number): number {
  const elapsed = time - fight.startAt;
  const run = Math.min(1, Math.max(0, elapsed / BRIDGE_RUN_IN_SEC));
  const from = (1 - run) ** 1.3;
  if (id === 'irelia') {
    const atk = Math.max(0, 1 - (time - fight.ireliaAt) / .38);
    return fight.introX - 77 - from * 275 + 25 * atk;
  }
  if (id === 'shen') {
    return fight.introX - 162 - from * 315;
  }
  return fight.introX - 256 - from * 325;
}

export function createBridgeAllies(introX: number, floor: number, startAt: number): Record<BridgeAllyId, BridgeAllyState> {
  const dummy = { introX, startAt, ireliaAt: -Infinity } as BridgeAssist;
  return {
    irelia: {
      id: 'irelia',
      name: 'Irelia',
      x: getBridgeAllyX(dummy, 'irelia', startAt),
      y: floor - 72,
      w: 34,
      h: 72,
      hp: 520,
      maxHp: 520,
      hitFlashTimer: 0,
      defeated: false,
    },
    shen: {
      id: 'shen',
      name: 'Shen',
      x: getBridgeAllyX(dummy, 'shen', startAt),
      y: floor - 74,
      w: 36,
      h: 74,
      hp: 680,
      maxHp: 680,
      hitFlashTimer: 0,
      defeated: false,
    },
    karma: {
      id: 'karma',
      name: 'Karma',
      x: getBridgeAllyX(dummy, 'karma', startAt),
      y: floor - 74,
      w: 34,
      h: 74,
      hp: 440,
      maxHp: 440,
      hitFlashTimer: 0,
      defeated: false,
    },
  };
}

export function syncBridgeAllies(fight: BridgeAssist, time: number, floor: number, dt = 0): void {
  if (!fight.allies) return;
  for (const id of ['irelia', 'shen', 'karma'] as const) {
    const ally = fight.allies[id];
    ally.x = getBridgeAllyX(fight, id, time);
    ally.y = floor - ally.h;
    if (dt > 0 && ally.hitFlashTimer > 0) {
      ally.hitFlashTimer = Math.max(0, ally.hitFlashTimer - dt);
    }
  }
}

export function areAllBridgeAlliesDefeated(fight?: BridgeAssist): boolean {
  if (!fight?.allies) return false;
  const { irelia, shen, karma } = fight.allies;
  return (irelia.defeated || irelia.hp <= 0)
    && (shen.defeated || shen.hp <= 0)
    && (karma.defeated || karma.hp <= 0);
}

export function grantBridgeAllyShield(ally: BridgeAllyState, amount: number, duration: number, now: number): void {
  if (ally.defeated || ally.hp <= 0) return;
  const existing = (ally.barrier?.expiresAt ?? 0) > now ? ally.barrier : undefined;
  ally.barrier = {
    amount: Math.max(amount, existing?.amount ?? 0),
    expiresAt: Math.max(now + duration, existing?.expiresAt ?? 0),
  };
}

export function damageBridgeAlly(
  ctx: GameEngineContext,
  allyId: BridgeAllyId,
  rawAtk: number,
  kind: DamageKind = 'physical'
): number | null {
  const fight = ctx.bridgeAssist;
  const ally = fight?.allies?.[allyId];
  if (!fight || !fight.opened || !ally || ally.defeated || ally.hp <= 0) return null;
  let dmg = Math.max(1, Math.round(rawAtk));
  if (ally.barrier && ally.barrier.expiresAt > ctx.time && ally.barrier.amount > 0) {
    const absorbed = Math.min(ally.barrier.amount, dmg);
    ally.barrier.amount -= absorbed;
    dmg -= absorbed;
    spawnFloatingText(ctx, ally.x, ally.y - 13, `KHIÊN −${absorbed}`, '#a7f3d0', 0.65);
  }
  if (dmg === 0) return 0;
  ally.hp = Math.max(0, ally.hp - dmg);
  ally.hitFlashTimer = 0.16;
  spawnDamageText(ctx, ally.x, ally.y - 10, dmg, kind, true);
  spawnBurst(ctx, ally.x, ally.y + ally.h / 2, '#ef4444', 6, 110);
  if (ally.hp <= 0) {
    ally.defeated = true;
    if (allyId === 'shen') {
      fight.guardUntil = 0;
      fight.guardHp = 0;
    }
    spawnFloatingText(ctx, ally.x, ally.y - 26, `${ally.name} gục ngã!`, '#fca5a5', 0.88, false, 'status');
  }
  return dmg;
}

export function updateBridgeEncounter(ctx: GameEngineContext, dt = 0) {
  if (ctx.dev.isDevMode || ctx.save.currentRegion !== 'ionia_bridge') return;
  const p = ctx.player;
  const px = p.x + p.w / 2;
  const floor = REGIONS.ionia_bridge.groundY;
  const fight = ctx.bridgeAssist;
  if (fight) syncBridgeAllies(fight, ctx.time, floor, dt);
  if (fight?.enemy.dead) {
    if (!bridgeCleared(ctx.save) && ctx.time - (fight.enemy.retreatTime ?? ctx.time) >= ATAKHAN_OUTRO_SEC) {
      ctx.save.bridgeAtakhanCleared = true;
      delete ctx.save.bridgeWaveKills;
      ctx.showBanner('Atakhan đã rút lui. Irelia: Atakhan rút rồi. Cả nhóm, vào làng!');
      ctx.persistSave();
      ctx.emitHud();
    }
    return;
  }
  if (bridgeCleared(ctx.save) || p.hp <= 0) return;
  if (!fight && bridgeWaveRemaining(ctx.save) === 0 && px >= BRIDGE_FIGHT_X && ctx.save.level >= 3 && p.y + p.h > floor - 172) {
    spawnEnemyFromTemplate(ctx, -1, ATAKHAN_LEGACY_KIND, 1540 + WIND_BRIDGE_EAST_SHIFT, floor, ARENA_LEFT, 1635 + WIND_BRIDGE_EAST_SHIFT);
    const enemy = ctx.enemies.at(-1)!;
    // Keep scaled campaign boss HP and offense so Atakhan feels genuinely dangerous.
    const scaledMaxHp = Math.round(enemy.maxHp * 1.25);
    Object.assign(enemy, {
      maxHp: scaledMaxHp,
      hp: scaledMaxHp,
      atk: Math.max(enemy.atk, 92),
      attackCooldown: .85,
      expReward: 0,
      goldReward: 0,
      bridgeSkirmish: true,
    });
    ctx.bridgeAssist = {
      enemy, startAt: ctx.time, ireliaAt: -Infinity, shenAt: -Infinity, karmaAt: -Infinity, nextKarmaAt: Infinity, slowUntil: 0,
      nextIreliaAt: ctx.time + 1.1, nextShenAt: ctx.time + .65, guardUntil: 0, guardHp: 0, contributed: false, opened: false, introX: px,
      allies: createBridgeAllies(px, floor, ctx.time),
    };
    p.vx = 0;
    p.dashingTimer = 0;
    ctx.emitHud();
    return;
  }
  if (!fight) return;
  const enemy = fight.enemy;
  if (!fight.opened) {
    const elapsed = ctx.time - fight.startAt;
    p.vx = 0;
    if (elapsed >= BRIDGE_WINDUP_AT) {
      enemy.aiState = 'windup';
      enemy.aiTimer = Math.max(0, BRIDGE_ATTACK_AT - elapsed);
    }
    if (elapsed < BRIDGE_ATTACK_AT) return;
    // Shield the scripted opening strike before returning combat input.
    fight.shenAt = ctx.time;
    fight.guardUntil = ctx.time + 2.1;
    fight.guardHp = 85;
    enemy.facing = px >= enemy.x + enemy.w / 2 ? 1 : -1;
    executeEnemyAttack(ctx, enemy);
    enemy.aiState = 'recover';
    enemy.aiTimer = .42;
    enemy.attackCooldown = 1.15;
    fight.opened = true;
    fight.nextIreliaAt = ctx.time + .13;
    fight.nextKarmaAt = ctx.time + .42;
    fight.nextShenAt = ctx.time + 3.6;
    ctx.emitHud();
    return;
  }
  const allies = fight.allies;
  if ((!allies || !allies.irelia.defeated) && ctx.time >= fight.nextIreliaAt) {
    fight.ireliaAt = ctx.time;
    fight.nextIreliaAt = ctx.time + 2.0;
    // A first player strike is mandatory, and guests never deliver the final point.
    const minimum = fight.contributed ? BRIDGE_RETREAT_HP + 1 : 195;
    const amount = Math.max(0, Math.min(52, enemy.hp - minimum));
    if (amount > 0) {
      enemy.hp -= amount;
      enemy.hitFlashTimer = .13;
      ctx.hudVitalDirty = true;
      spawnFloatingText(ctx, enemy.x + enemy.w / 2, enemy.y - 14, `IRELIA · Q  ${amount}`, '#a7e5ff', .78);
      spawnBurst(ctx, enemy.x + enemy.w / 2, enemy.y + enemy.h * .45, '#a7e5ff', 10, 112);
    }
  }
  if ((!allies || !allies.karma.defeated) && ctx.time >= fight.nextKarmaAt) {
    fight.karmaAt = ctx.time;
    fight.nextKarmaAt = ctx.time + 3.1;
    fight.slowUntil = ctx.time + 1.45;
    const minimum = fight.contributed ? BRIDGE_RETREAT_HP + 1 : 195;
    const amount = Math.max(0, Math.min(34, enemy.hp - minimum));
    enemy.hp -= amount;
    ctx.hudVitalDirty = true;
    spawnFloatingText(ctx, enemy.x + enemy.w / 2, enemy.y - 27, 'KARMA · LÀM CHẬM', '#aaf6be', .7);
    spawnBurst(ctx, enemy.x + enemy.w / 2, enemy.y + enemy.h * .52, '#aaf6be', 11, 94);
  }
  if ((!allies || !allies.shen.defeated) && ctx.time >= fight.nextShenAt && (enemy.aiState === 'windup' || ctx.time - fight.startAt > 1.7)) {
    fight.shenAt = ctx.time;
    fight.nextShenAt = ctx.time + 3.6;
    fight.guardUntil = ctx.time + 2.1;
    fight.guardHp = 85;
    spawnFloatingText(ctx, px, p.y - 30, 'SHEN · LÁ CHẮN', '#8ac8fc', .84);
  }
}
