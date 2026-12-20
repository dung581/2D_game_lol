import { bridgeCleared, bridgeWaveRemaining } from './bridgeWave';
import type { EnemyEntity } from '../types';
import type { GameEngineContext } from './context';
import { REGIONS, WIND_BRIDGE_EAST_SHIFT } from '../worldData';
import { executeEnemyAttack, spawnEnemyFromTemplate } from './enemies';
import { spawnBurst, spawnFloatingText } from './combat';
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
}

export function updateBridgeEncounter(ctx: GameEngineContext) {
  if (ctx.dev.isDevMode || ctx.save.currentRegion !== 'ionia_bridge') return;
  const p = ctx.player;
  const px = p.x + p.w / 2;
  const floor = REGIONS.ionia_bridge.groundY;
  const fight = ctx.bridgeAssist;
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
    // Keep the HP snapshot assigned by campaign boss scaling.
    Object.assign(enemy, { atk: 32, level: 3, attackCooldown: .95, expReward: 0, goldReward: 0,
      bridgeSkirmish: true });
    ctx.bridgeAssist = { enemy, startAt: ctx.time, ireliaAt: -Infinity, shenAt: -Infinity, karmaAt: -Infinity, nextKarmaAt: Infinity, slowUntil: 0,
      nextIreliaAt: ctx.time + 1.1, nextShenAt: ctx.time + .65, guardUntil: 0, guardHp: 0, contributed: false, opened: false, introX: px };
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
    fight.guardUntil = ctx.time + 1.65;
    fight.guardHp = 38;
    enemy.facing = px >= enemy.x + enemy.w / 2 ? 1 : -1;
    executeEnemyAttack(ctx, enemy);
    enemy.aiState = 'recover';
    enemy.aiTimer = .42;
    enemy.attackCooldown = 1.45;
    fight.opened = true;
    fight.nextIreliaAt = ctx.time + .13;
    fight.nextKarmaAt = ctx.time + .42;
    fight.nextShenAt = ctx.time + 4.1;
    ctx.emitHud();
    return;
  }
  if (px < ARENA_LEFT - 150 || px > 1785 + WIND_BRIDGE_EAST_SHIFT) return;
  if (ctx.time >= fight.nextIreliaAt) {
    fight.ireliaAt = ctx.time;
    fight.nextIreliaAt = ctx.time + 2.4;
    // A first player strike is mandatory, and guests never deliver the final point.
    const minimum = fight.contributed ? BRIDGE_RETREAT_HP + 1 : 195;
    const amount = Math.max(0, Math.min(33, enemy.hp - minimum));
    if (amount > 0) {
      enemy.hp -= amount;
      enemy.hitFlashTimer = .13;
      ctx.hudVitalDirty = true;
      spawnFloatingText(ctx, enemy.x + enemy.w / 2, enemy.y - 14, `IRELIA · Q  ${amount}`, '#a7e5ff', .78);
      spawnBurst(ctx, enemy.x + enemy.w / 2, enemy.y + enemy.h * .45, '#a7e5ff', 10, 112);
    }
  }
  if (ctx.time >= fight.nextKarmaAt) {
    fight.karmaAt = ctx.time;
    fight.nextKarmaAt = ctx.time + 3.6;
    fight.slowUntil = ctx.time + 1.1;
    const minimum = fight.contributed ? BRIDGE_RETREAT_HP + 1 : 195;
    const amount = Math.max(0, Math.min(17, enemy.hp - minimum));
    enemy.hp -= amount;
    ctx.hudVitalDirty = true;
    spawnFloatingText(ctx, enemy.x + enemy.w / 2, enemy.y - 27, 'KARMA · LÀM CHẬM', '#aaf6be', .7);
    spawnBurst(ctx, enemy.x + enemy.w / 2, enemy.y + enemy.h * .52, '#aaf6be', 11, 94);
  }
  if (ctx.time >= fight.nextShenAt && (enemy.aiState === 'windup' || ctx.time - fight.startAt > 1.7)) {
    fight.shenAt = ctx.time;
    fight.nextShenAt = ctx.time + 4.1;
    fight.guardUntil = ctx.time + 1.65;
    fight.guardHp = 38;
    spawnFloatingText(ctx, px, p.y - 30, 'SHEN · LÁ CHẮN', '#8ac8fc', .84);
  }
}
