import { recordCampaignChampions } from './championTrial';
import { grantExp } from './quests';
import { atakhanPhaseAt, bridgeArenaBounds, bridgePhaseHpFloor, BRIDGE_PHASE_SCENE_SECONDS, BRIDGE_COLLAPSE_SECONDS, BRIDGE_INTEGRITY_LIMIT_SECONDS, BRIDGE_INTEGRITY_MAX, type AtakhanPhase } from './bridgeBossPhases';
import { soundFX } from '../audio';
import { shenRefugeProtects } from '../champions/shenKit';
import { makeKarmaEShieldVisual, type KarmaEShieldVisual } from '../champions/karmaShield';
import { getIreliaRMoveScale } from './ireliaRVisual';
import { IRELIA_BOT_BASIC_CAST_REACH } from '../worldData';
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
  if (hitType === 'basic' && ctx.getChampion() === 'shen' &&
      shenRefugeProtects(ctx.allyChampion,{...ally,x:ally.x-ally.w/2})) {
    spawnFloatingText(ctx, ally.x, ally.y - 13, 'BẢO HỘ · CHẶN', '#93c5fd', .65);
    return 0;
  }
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
    if (fight.allies) Object.values(fight.allies).forEach(ally => { ally.moving = false; });
    if (!bridgeCleared(ctx.save) && ctx.time - (fight.enemy.retreatTime ?? ctx.time) >= ATAKHAN_OUTRO_SEC) {
      ctx.save.bridgeAtakhanCleared = true;
      delete ctx.save.bridgeWaveKills;
      ctx.save.gold += BRIDGE_WIN_GOLD;
      grantExp(ctx, BRIDGE_WIN_EXP);
      ctx.showBanner(`Atakhan đã rút lui · +${BRIDGE_WIN_GOLD} vàng · +${BRIDGE_WIN_EXP} EXP. Cả nhóm, vào làng!`);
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
    if (fight.allies) for (const ally of Object.values(fight.allies)) ally.moving=false;
    enemy.atakhanAction = undefined;
    enemy.atakhanFlightPose = undefined;
    enemy.aiState = 'windup';
    enemy.aiTimer = BRIDGE_PHASE_SCENE_SECONDS;
    enemy.vx = enemy.vy = 0;
    p.vx = p.vy = p.dashVx = p.dashingTimer = 0;
    ctx.jumpBufferTimer = 0;
    ctx.projectiles = ctx.projectiles.filter(shot=>shot.owner!==enemy && shot.sourceName!==enemy.name);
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

const formation = {
  irelia: { range: IRELIA_BOT_BASIC_CAST_REACH, speed: 214, band: 24 },
  shen: { range: 135, speed: 182, band: 24 },
  karma: { range: 315, speed: 207, band: 44 },
} satisfies Record<BridgeAllyId, { range: number; speed: number; band: number }>;

function updateBridgeAllyTactics(ctx: GameEngineContext, fight: BridgeAssist, dt: number): void {
  const allies = fight.allies;
  if (!allies) return;
  const now = ctx.time, enemy = fight.enemy, player = ctx.player;
  const bossX = enemy.x + enemy.w / 2, bossY = enemy.y + enemy.h * .48;
  const playerX = player.x + player.w / 2;
  const living = (ally: BridgeAllyState) => !ally.defeated && ally.hp > 0;
  const deck = REGIONS.ionia_bridge.platforms.find(platform => platform.style === 'bridge');
  if (!deck) return;
  // Stay on the anchored deck even if Yasuo or Atakhan travels onto a bank.
  const arena=bridgeArenaBounds(fight);
  const clamp = (x: number, ally: BridgeAllyState) =>
    Math.max((arena?.left ?? deck.x) + ally.w / 2 + 10, Math.min((arena?.right ?? deck.x + deck.w) - ally.w / 2 - 10, x));
  const tactics = fight.tactics ??= { markedUntil: 0, nextIreliaE: fight.nextIreliaAt, nextShenE: fight.nextShenAt, nextKarmaE: fight.nextKarmaAt };
  const bossAtDeckHeight = Math.abs(enemy.y + enemy.h - deck.y) <= 96;
  const attack = enemy.atakhanAction;
  const meleeDanger = enemy.aiState === 'windup';
  const committed = attack && !attack.resolved;
  const predictedHit = (x:number,y:number,w:number,h:number,id?:BridgeAllyId):boolean => {
    if (!committed) return false;
    if (attack.kind === 'volley') {
      if (id ? attack.targetRef?.kind === 'ally' && attack.targetRef.id === id : attack.targetRef?.kind === 'player') return true;
      const fx = x-attack.originX, fy = y+h*.5-(attack.originY-enemy.h*.5);
      const angleDelta = Math.atan2(Math.sin(Math.atan2(fy,fx)-attack.angle),Math.cos(Math.atan2(fy,fx)-attack.angle));
      return Math.hypot(fx,fy)<275 && Math.abs(angleDelta)<(attack.enraged?.50:.33);
    }
    return attack.zones.some(z=>x+w/2+7>z.x && x-w/2-7<z.x+z.w && y+h>z.y && y<z.y+z.h);
  };
  const onMark = (ally:BridgeAllyState,x=ally.x) => predictedHit(x,ally.y,ally.w,ally.h,ally.id);
  const evasiveGoal=(ally:BridgeAllyState) => {
    if (!committed || !onMark(ally)) return;
    const width=ally.w*.5+17;
    const candidates=(attack.zones.length ? attack.zones.flatMap(z=>[z.x-width,z.x+z.w+width])
      : [ally.x-104,ally.x+104])
      .map(x=>clamp(x,ally))
      .filter(x=>!onMark(ally,x));
    candidates.sort((a,b)=>Math.abs(a-ally.x)-Math.abs(b-ally.x));
    return candidates[0];
  };
  const followup = !attack || attack.resolved;
  const move = (ally: BridgeAllyState) => {
    ally.moving = false;
    if (!living(ally)) return;
    const spec = formation[ally.id];
    const signed = bossX - ally.x;
    const distance = Math.abs(signed);
    ally.facing = signed < 0 ? -1 : 1;
    const evade=evasiveGoal(ally);
    const natural=clamp(bossX - ally.facing * spec.range, ally);
    const target=evade ?? natural;
    // Do not enter an announced hazard just to reach formation.
    if (evade===undefined && (Math.abs(distance-spec.range)<=spec.band || onMark(ally,natural))) return;
    const walkScale = getIreliaRMoveScale(ctx.slashArcs, ally, ally.x, ally.y + ally.h, true);
    const step = Math.sign(target - ally.x) * Math.min(Math.abs(target - ally.x), spec.speed * (evade===undefined ? 1 : 1.48) * walkScale * Math.max(0, Math.min(.05, dt)));
    ally.x = clamp(ally.x + step, ally);
    ally.moving = Math.abs(step) > .001;
  };
  Object.values(allies).forEach(move);

  const range = (ally: BridgeAllyState, gap: number) => living(ally) && bossAtDeckHeight && Math.abs(bossX - ally.x) <= gap;
  const impact = (damage: number, label: string, tint: string) => {
    // A Yasuo hit is still required, and an ally never forces the scripted retreat.
    const amount = Math.max(0, Math.min(damage, enemy.hp - Math.max(bridgePhaseHpFloor(fight)+1,fight.contributed ? BRIDGE_RETREAT_HP + 1 : 195)));
    if (amount > 0) {
      enemy.hp -= amount;
      enemy.hitFlashTimer = .13;
      ctx.hudVitalDirty = true;
    }
    spawnFloatingText(ctx, bossX, enemy.y - 20, label + (amount ? ' · ' + amount : ''), tint, .78);
    spawnBurst(ctx, bossX, bossY, tint, 10, 112);
  };
  const irelia = allies.irelia;
  if (range(irelia, 195) && now >= tactics.nextIreliaE && (!committed || !onMark(irelia))) {
    tactics.nextIreliaE = now + 5.2;
    tactics.markedUntil = now + 1.55;
    fight.nextIreliaAt = Math.max(fight.nextIreliaAt, now + .2);
    fight.ireliaAt = now;
    impact(16, 'IRELIA · E ĐÁNH DẤU', '#7dd3fc');
  } else if (range(irelia, tactics.markedUntil > now ? 228 : 133) && now >= fight.nextIreliaAt && !meleeDanger && followup) {
    const marked = tactics.markedUntil > now;
    tactics.markedUntil = 0;
    fight.ireliaAt = now;
    fight.nextIreliaAt = now + (marked ? 1.25 : 2.25);
    if (marked) {
      const flank=clamp(bossX+(irelia.facing??1)*87,irelia);
      if (!onMark(irelia,flank)) { irelia.x=flank; irelia.facing=flank<bossX?1:-1; }
    }
    impact(marked ? 47 : 31, 'IRELIA · Q ĐÂM KIẾM', '#a7e5ff');
  }

  const shen = allies.shen;
  const karma = allies.karma;
  const threatened = Object.values(allies).filter(ally => living(ally) &&
      (committed ? onMark(ally) : Math.abs(bossX-ally.x)<=185))
    .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp || Math.abs(bossX-a.x)-Math.abs(bossX-b.x));
  const playerThreatened = Math.abs(playerX - shen.x) <= 360 &&
    (committed ? predictedHit(playerX,player.y,player.w,player.h)
      : Math.abs(playerX-bossX)<=225 && Math.abs(player.y+player.h-deck.y)<=80);
  const shenCanShield = threatened.filter(ally => Math.abs(ally.x - shen.x) <= 285 &&
    !(ally.barrier && ally.barrier.amount>0 && ally.barrier.expiresAt>now));
  const shieldPlayer = playerThreatened && !(now<fight.guardUntil && fight.guardHp>0);
  if (living(shen) && now >= fight.nextShenAt && meleeDanger && (shieldPlayer || shenCanShield.length)) {
    fight.shenAt = now;
    fight.nextShenAt = now + 4.3;
    if (shieldPlayer && (!shenCanShield.length || player.hp/player.maxHp <= shenCanShield[0].hp/shenCanShield[0].maxHp)) {
      fight.guardUntil = now + 2.1;
      fight.guardHp = 85;
      fight.guardSource = 'shen';
      spawnFloatingText(ctx, playerX, player.y - 30, 'SHEN · R LÁ CHẮN', '#8ac8fc', .84);
    } else if (shenCanShield[0]) {
      const chosen = shenCanShield[0];
      grantBridgeAllyShield(chosen, 82, 2.1, now);
      spawnFloatingText(ctx,chosen.x,chosen.y-22,'SHEN · R TIẾP VIỆN','#8ac8fc',.8);
    }
  } else if (range(shen, 162) && now >= tactics.nextShenE && enemy.aiState === 'recover') {
    tactics.nextShenE = now + 4.5;
    fight.shenAt = now;
    shen.x = clamp(bossX - (shen.facing ?? 1) * 100, shen);
    impact(26, 'SHEN · E VÔ ẢNH BỘ', '#a5b4fc');
  }

  if (living(karma) && meleeDanger && now >= tactics.nextKarmaE) {
    const vulnerable = threatened.find(ally => ally !== karma && Math.abs(ally.x - karma.x) <= 370 &&
      !(ally.barrier && ally.barrier.amount > 0 && ally.barrier.expiresAt > now));
    if (vulnerable) {
      tactics.nextKarmaE = now + 5;
      fight.karmaShieldAt = now;
      grantBridgeAllyShield(vulnerable, 65, 2.25, now, true);
      spawnFloatingText(ctx, vulnerable.x, vulnerable.y - 22, 'KARMA · E LÁ CHẮN', '#aaf6be', .7);
      spawnBurst(ctx, vulnerable.x, vulnerable.y + vulnerable.h / 2, '#aaf6be', 8, 88);
      return;
    }
  }
  if (range(karma, 365) && now >= fight.nextKarmaAt && (!committed || !onMark(karma))) {
    fight.karmaAt = now;
    fight.nextKarmaAt = now + 3.1;
    fight.slowUntil = now + 1.45;
    impact(34, 'KARMA · Q LÀM CHẬM', '#aaf6be');
  }
}
