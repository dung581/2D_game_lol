import {getCampaignEnemyBaseLevel} from './encounterBalance';
import {grantBootKill} from './bootEffects';
import { updateBridgeAllyTactics, cancelBridgeAllyCasts, bridgeAllyBox, type BridgeAllyBrain } from './bridgeAllyCombat';
import { ireliaWGuardMultiplier } from '../champions/ireliaWBalance';
import { scytheKillGold, grantDarkSealKill } from './ioniaGear';
import { recordCampaignChampions } from './championTrial';
import { grantExp } from './quests';
import { atakhanPhaseAt, bridgeArenaBounds, bridgePhaseHpFloor, BRIDGE_PHASE_SCENE_SECONDS, BRIDGE_COLLAPSE_SECONDS, BRIDGE_INTEGRITY_LIMIT_SECONDS, BRIDGE_INTEGRITY_MAX, type AtakhanPhase } from './bridgeBossPhases';
import { soundFX } from '../audio';
import { shenRefugeProtects } from '../champions/shenKit';
import { makeKarmaEShieldVisual, type KarmaEShieldVisual } from '../champions/karmaShield';
import { bridgeCleared, bridgeWaveRemaining } from './bridgeWave';
import type { DamageKind, EnemyEntity } from '../types';
import type { GameEngineContext } from './context';
import { REGIONS, WIND_BRIDGE_EAST_SHIFT } from '../worldData';
import { spawnEnemyFromTemplate } from './enemies';
import { addShake, spawnBurst, spawnDamageText, spawnFloatingText } from './combat';
import { ATAKHAN_LEGACY_KIND, ATAKHAN_OUTRO_SEC } from './atakhanStory';

export const BRIDGE_FIGHT_X = 1425 + WIND_BRIDGE_EAST_SHIFT;
const ARENA_LEFT = 1240 + WIND_BRIDGE_EAST_SHIFT;
export const BRIDGE_RETREAT_HP = 100;
export const BRIDGE_WIN_GOLD = 200;
export const BRIDGE_WIN_EXP = 80;
export const BRIDGE_RUN_IN_SEC = .66;
export const BRIDGE_LINE_SEC = 1.5;
export const BRIDGE_WINDUP_AT = BRIDGE_RUN_IN_SEC + BRIDGE_LINE_SEC * 4;
export const BRIDGE_BLAST_AT = BRIDGE_WINDUP_AT + .65;
export const BRIDGE_PARTY_LAND_AT = BRIDGE_BLAST_AT + .72;
export const BRIDGE_BOSS_LIFT_AT = BRIDGE_BLAST_AT + .26;
export const BRIDGE_BOSS_LAND_AT = BRIDGE_BOSS_LIFT_AT + .90;
export const BRIDGE_ATTACK_AT = BRIDGE_BOSS_LAND_AT + .32;
const BRIDGE_INTRO_PARTY_OFFSETS = { player: -83, irelia: -4, shen: -153, karma: -223 } as const;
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
  karmaEShieldVisual?: KarmaEShieldVisual;
  defeated: boolean;
  facing?: 1 | -1;
  moving?: boolean;
  brain?: BridgeAllyBrain;
  defeatedAt?: number;
}

export interface BridgeAssist {
  enemy: EnemyEntity;
  startAt: number;
  ireliaAt: number;
  shenAt: number;
  karmaAt: number;
  karmaShieldAt?: number;
  nextKarmaAt: number;
  slowUntil: number;
  nextIreliaAt: number;
  nextShenAt: number;
  guardUntil: number;
  guardSource?: 'shen' | 'karma';
  playerKarmaShieldAt?: number;
  guardHp: number;
  contributed: boolean;
  opened: boolean;
  introX: number;
  phase?: AtakhanPhase;
  phaseScene?: { phase:2|3; startAt:number; cameraX:number };
  bridgeIntegrity?: number;
  collapse?: {startAt:number;playerY:number;bossY:number;allyY:Record<BridgeAllyId,number>;roared?:boolean};
  introBlastPlayed?: boolean;
  introLanded?: boolean;
  introImpactThisTick?: boolean;
  introBossStart?: number;
  introPartyStartFoot?: number;
  allies?: Record<BridgeAllyId, BridgeAllyState>;
  tactics?: { markedUntil: number; nextIreliaE: number; nextShenE: number; nextKarmaE: number };
}

export function getBridgeIntroCenter(): number {
  const deck = REGIONS.ionia_bridge.platforms.find(p => p.style === 'bridge');
  return deck ? deck.x + deck.w / 2 : BRIDGE_FIGHT_X - 300;
}

function introFraction(time:number,start:number,end:number):number {
  return Math.max(0,Math.min(1,(time-start)/(end-start)));
}

export function bridgePartyFlight(
  fromX:number, fromFoot:number, floor:number, elapsed:number, member:keyof typeof BRIDGE_INTRO_PARTY_OFFSETS,
) {
  const t=introFraction(elapsed,BRIDGE_BLAST_AT,BRIDGE_PARTY_LAND_AT);
  const slide=1-(1-t)**2.2;
  return { x:fromX+(getBridgeIntroCenter()+BRIDGE_INTRO_PARTY_OFFSETS[member]-fromX)*slide,
    footY:fromFoot+(floor-fromFoot)*t - 158*Math.sin(t*Math.PI),
    airborne:t>0 && t<1 };
}

export function bridgeBossFlight(fromX:number,floor:number,elapsed:number) {
  const t=introFraction(elapsed,BRIDGE_BOSS_LIFT_AT,BRIDGE_BOSS_LAND_AT);
  const slide=t*t*(3-2*t);
  return { x:fromX+(getBridgeIntroCenter()+128-fromX)*slide,
    footY:floor - 338*Math.sin(Math.PI * t**.78), airborne:t>0 && t<1 };
}

export function getBridgeAllyX(fight: BridgeAssist, id: BridgeAllyId, time: number): number {
  if (fight.opened && fight.allies) return fight.allies[id].x;
  const elapsed = time - fight.startAt;
  if (!fight.opened && elapsed >= BRIDGE_BLAST_AT) {
    const startOffset = id === 'irelia' ? 77 : id === 'shen' ? 162 : 256;
    return bridgePartyFlight(fight.introX-startOffset,0,0,elapsed,id).x;
  }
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
    if (!fight.opened) ally.x = getBridgeAllyX(fight, id, time);
    const elapsed = time-fight.startAt;
    ally.y = (!fight.opened && elapsed >= BRIDGE_BLAST_AT
      ? bridgePartyFlight(ally.x,floor,floor,elapsed,id).footY : floor) - ally.h;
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

export function grantBridgeAllyShield(ally: BridgeAllyState, amount: number, duration: number, now: number, fromKarma = false): void {
  if (ally.defeated || ally.hp <= 0) return;
  const existing = (ally.barrier?.expiresAt ?? 0) > now ? ally.barrier : undefined;
  ally.barrier = {
    amount: Math.max(amount, existing?.amount ?? 0),
    expiresAt: Math.max(now + duration, existing?.expiresAt ?? 0),
  };
  ally.karmaEShieldVisual = fromKarma ? makeKarmaEShieldVisual(now, ally.barrier.expiresAt - now) : undefined;
}

export function damageBridgeAlly(
  ctx: GameEngineContext,
  allyId: BridgeAllyId,
  rawAtk: number,
  kind: DamageKind = 'physical',
  hitType: 'basic' | 'skill' = 'skill'
): number | null {
  const fight = ctx.bridgeAssist;
  const ally = fight?.allies?.[allyId];
  if (!fight || !fight.opened || !ally || ally.defeated || ally.hp <= 0) return null;
  const friendlyShen=fight.allies?.shen;
  if (hitType === 'basic' && ((ctx.getChampion() === 'shen' && shenRefugeProtects(ctx.allyChampion,bridgeAllyBox(ally))) ||
      (friendlyShen&&!friendlyShen.defeated&&friendlyShen.brain&&shenRefugeProtects(friendlyShen.brain.visual,bridgeAllyBox(ally))))) {
    spawnFloatingText(ctx, ally.x, ally.y - 13, 'BẢO HỘ · CHẶN', '#93c5fd', .65);
    return 0;
  }
  const guarded=allyId==='irelia'&&ally.brain?.visual.ireliaWHold!==undefined;
  let dmg = Math.max(1, Math.round(rawAtk*(guarded?ireliaWGuardMultiplier(kind):1)));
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
    ally.defeatedAt=ctx.time;
    if (ally.brain) {ally.brain.cast=undefined;ally.brain.tether=undefined;ally.brain.visual.actionTimer=0;ally.brain.visual.ireliaWHold=undefined;ally.brain.visual.beamEffect=null;}
    if (allyId === 'shen' && fight.guardSource!=='karma') {
      fight.guardUntil = 0;
      fight.guardHp = 0;
    }
    spawnFloatingText(ctx, ally.x, ally.y - 26, `${ally.name} gục ngã!`, '#fca5a5', 0.88, false, 'status');
  }
  return dmg;
}

export function startBridgeCollapse(ctx:GameEngineContext):boolean {
  const fight=ctx.bridgeAssist;
  if (!fight?.phase || !fight.opened || fight.enemy.dead || fight.collapse) return false;
  const p=ctx.player, enemy=fight.enemy, floor=REGIONS.ionia_bridge.groundY;
  fight.bridgeIntegrity=0;
  fight.collapse={startAt:ctx.time,playerY:Math.min(p.y,floor-p.h+85),bossY:enemy.y,allyY:{
    irelia:fight.allies?.irelia.y ?? floor-72,shen:fight.allies?.shen.y ?? floor-74,karma:fight.allies?.karma.y ?? floor-74
  }};
  fight.phaseScene=undefined;
  enemy.atakhanAction=undefined;
  ctx.projectiles=[];
  ctx.tornadoes=[];
  ctx.windWalls=[];
  p.vx=p.vy=p.dashVx=p.dashingTimer=0;
  enemy.vx=enemy.vy=0;
  addShake(ctx,16,.47);
  soundFX.playHit(true);
  ctx.showBanner('CẦU GÃY!');
  ctx.emitHud();
  return true;
}

export function updateBridgeEncounter(ctx: GameEngineContext, dt = 0) {
  if (ctx.dev.isDevMode || ctx.save.currentRegion !== 'ionia_bridge') return;
  const p = ctx.player;
  const px = p.x + p.w / 2;
  const floor = REGIONS.ionia_bridge.groundY;
  const fight = ctx.bridgeAssist;
  if (fight && !fight.collapse) syncBridgeAllies(fight, ctx.time, floor, dt);
  if (fight?.enemy.dead) {
    cancelBridgeAllyCasts(fight);
    if (fight.allies) Object.values(fight.allies).forEach(ally => { ally.moving = false; });
    if (!bridgeCleared(ctx.save) && ctx.time - (fight.enemy.retreatTime ?? ctx.time) >= ATAKHAN_OUTRO_SEC) {
      ctx.save.bridgeAtakhanCleared = true;
      delete ctx.save.bridgeWaveKills;
      const scytheBonus=scytheKillGold(ctx.save.ioniaGear,true,ctx.save.level,Math.min(fight.enemy.level??Infinity,getCampaignEnemyBaseLevel('ionia_bridge',fight.enemy.kind)));
      const winGold = BRIDGE_WIN_GOLD + scytheBonus;
      if(scytheBonus>0)ctx.scytheProc={gold:scytheBonus,until:ctx.time+1.5};
      ctx.save.gold += winGold;
      grantDarkSealKill(ctx.save,true);
      grantBootKill(ctx,true);
      grantExp(ctx, BRIDGE_WIN_EXP);
      ctx.showBanner(`Atakhan đã rút lui · +${winGold} vàng · +${BRIDGE_WIN_EXP} EXP. Cả nhóm, vào làng!`);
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
      nextIreliaAt: ctx.time + 1.1, nextShenAt: ctx.time + .65, guardUntil: 0, guardHp: 0, contributed: false, opened: false, introX: px, phase:1, bridgeIntegrity:BRIDGE_INTEGRITY_MAX, introBossStart: enemy.x + enemy.w/2,
      allies: createBridgeAllies(px, floor, ctx.time),
    };
    p.vx = 0;
    p.dashingTimer = 0;
    ctx.emitHud();
    return;
  }
  if (!fight) return;
  fight.introImpactThisTick = false;
  const enemy = fight.enemy;
  if (fight.collapse) {
    const elapsed = Math.max(0,ctx.time-fight.collapse.startAt);
    const fall = 550 * elapsed * elapsed;
    p.vx = p.vy = p.dashingTimer = 0;
    p.y = fight.collapse.playerY + fall;
    p.onGround = false;
    enemy.vx = enemy.vy = 0;
    enemy.y = fight.collapse.bossY + fall * 1.08;
    enemy.onGround = false;
    if (fight.allies) for (const ally of Object.values(fight.allies)) {
      ally.y = fight.collapse.allyY[ally.id]+fall;
      ally.moving = false;
    }
    if (elapsed >= .31 && !fight.collapse.roared) {
      fight.collapse.roared=true;
      soundFX.playAtakhanCollapseRoar();
      spawnFloatingText(ctx,enemy.x+enemy.w/2,enemy.y-18,'GRAAAH!', '#fecdd3',.65,true,'status');
    }
    if (elapsed >= BRIDGE_COLLAPSE_SECONDS) {
      p.hp = 0;
      ctx.showBanner('Cầu Gió đã sập. Cả đội rơi xuống vực.');
      ctx.setGameState('GAME_OVER');
    }
    return;
  }
  if (!fight.opened) {
    const elapsed = ctx.time - fight.startAt;
    p.vx = 0;
    if (elapsed >= BRIDGE_WINDUP_AT && elapsed < BRIDGE_BLAST_AT) {
      enemy.aiState = 'windup';
      enemy.aiTimer = Math.max(0, BRIDGE_BLAST_AT - elapsed);
    }
    if (elapsed < BRIDGE_BLAST_AT) return;
    if (!fight.introBlastPlayed) {
      fight.introBlastPlayed = true;
      fight.introPartyStartFoot = Math.min(floor,p.y + p.h);
      addShake(ctx,8,.24);
      soundFX.playTornado();
      spawnBurst(ctx,enemy.x + enemy.w/2,floor - 62,'#fb7185',26,265);
    }
    const flight = bridgePartyFlight(fight.introX,fight.introPartyStartFoot ?? floor,floor,elapsed,'player');
    p.x = flight.x - p.w/2;
    p.y = flight.footY - p.h;
    p.vx = p.vy = p.dashVx = p.dashingTimer = 0;
    p.dropThroughTimer = 0;
    p.onGround = !flight.airborne;
    p.facing = 1;
    const boss = bridgeBossFlight(fight.introBossStart ?? enemy.x+enemy.w/2,floor,elapsed);
    enemy.x = boss.x - enemy.w/2;
    enemy.y = boss.footY - enemy.h;
    enemy.vx = enemy.vy = 0;
    enemy.onGround = !boss.airborne;
    enemy.atakhanFlightPose = !boss.airborne ? undefined
      : elapsed < BRIDGE_BOSS_LIFT_AT + .30 ? 'lift' : elapsed < BRIDGE_BOSS_LIFT_AT + .57 ? 'glide' : 'dive';
    enemy.facing = -1;
    delete enemy.atakhanAction;
    if (elapsed < BRIDGE_BOSS_LAND_AT) {
      enemy.aiState = 'windup';
      enemy.aiTimer = Math.max(0,BRIDGE_BOSS_LAND_AT - elapsed);
      return;
    }
    if (!fight.introLanded) {
      fight.introLanded = true;
      fight.introImpactThisTick = true;
      addShake(ctx,15,.38);
      soundFX.playHit(true);
      spawnBurst(ctx,boss.x,floor - 5,'#fb7185',28,258);
      spawnBurst(ctx,boss.x,floor - 5,'#eac8a3',18,158);
    }
    enemy.aiState = 'recover';
    enemy.aiTimer = Math.max(0,BRIDGE_ATTACK_AT-elapsed);
    if (elapsed < BRIDGE_ATTACK_AT) return;
    enemy.aiTimer = 0;
    enemy.aiState = 'chase';
    enemy.attackCooldown = .4;
    fight.opened = true;
    recordCampaignChampions(ctx, 'karma', 'shen', 'irelia');
    fight.nextIreliaAt = ctx.time + .13;
    fight.nextKarmaAt = ctx.time + .42;
    fight.nextShenAt = ctx.time + 3.6;
    ctx.emitHud();
    return;
  }
  if (fight.phaseScene) {
    p.vx = p.vy = p.dashingTimer = 0;
    enemy.vx = enemy.vy = 0;
    if (ctx.time < fight.phaseScene.startAt + BRIDGE_PHASE_SCENE_SECONDS) return;
    fight.phaseScene = undefined;
    enemy.attackCooldown = .45;
    enemy.aiState = 'chase';
    ctx.emitHud();
    return;
  }
  const hpPhase = atakhanPhaseAt(enemy.hp,enemy.maxHp);
  if (fight.phase && fight.phase<3 && hpPhase>fight.phase) {
    const next = (fight.phase + 1) as 2|3;
    fight.phase = next;
    fight.phaseScene = {phase:next,startAt:ctx.time,cameraX:(px+enemy.x+enemy.w/2)/2};
    cancelBridgeAllyCasts(fight);
    enemy.atakhanAction = undefined;
    enemy.atakhanFlightPose = undefined;
    enemy.aiState = 'windup';
    enemy.aiTimer = BRIDGE_PHASE_SCENE_SECONDS;
    enemy.vx = enemy.vy = 0;
    p.vx = p.vy = p.dashVx = p.dashingTimer = 0;
    ctx.jumpBufferTimer = 0;
    ctx.projectiles = ctx.projectiles.filter(shot=>!shot.bridgeAlly && shot.owner!==enemy && shot.sourceName!==enemy.name);
    addShake(ctx,next===3?9:6,.27);
    soundFX.playHit(true);
    spawnBurst(ctx,enemy.x+enemy.w/2,enemy.y+enemy.h/2,'#fb7185',next===3?24:15,190);
    ctx.emitHud();
    return;
  }
  if (fight.bridgeIntegrity !== undefined) {
    fight.bridgeIntegrity = Math.max(0,fight.bridgeIntegrity-Math.max(0,dt)*BRIDGE_INTEGRITY_MAX/BRIDGE_INTEGRITY_LIMIT_SECONDS);
    if (fight.bridgeIntegrity <= 1e-6) {
      startBridgeCollapse(ctx);
      return;
    }
  }

  updateBridgeAllyTactics(ctx, fight, dt);
}
