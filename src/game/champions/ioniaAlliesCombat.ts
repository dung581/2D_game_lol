import { karmaHandOrigin, karmaProjectileFlight } from '../systems/karmaProjectileOrigin';
import {botCrowdControlScale} from '../systems/devBotGear';
import { limitSkillTravelX, safeSkillDestination } from '../systems/skillTerrain';
import { findShenSoloLandingFor, shenSoloRecovery } from '../systems/shenSoloRecall';
import { beginShenQ, beginShenW, getShenBlade, refreshShenPassive, refundShenEnergy, shenCenter, shenEDamage, shenQDamage, shenQSpeed, shenRefugeProtects, shenRShield, tickShenKit, triggerShenPassive,
  SHEN_E_TAUNT_SECONDS, SHEN_Q_SLOW_SECONDS, SHEN_R_CHANNEL_SECONDS, SHEN_R_SHIELD_SECONDS, type ShenKitState } from './shenKit';
import type { BridgeAllyId } from '../systems/bridgeEncounter';
import { canSpendResource, championSkillCost, spendResource } from '../systems/combatResource';
import { IRELIA_E_MAGIC_RATIO, IRELIA_Q_ATTACK_RATIO, IRELIA_R_BLADE_ATTACK_RATIO } from './ireliaSkillBalance';
import { IRELIA_R_BLADE_LAYOUT, IRELIA_R_FLIGHT_SECONDS, IRELIA_R_FLIGHT_SPEED, IRELIA_R_PLAYER_WINDUP, newIreliaRVolleyVisual } from '../systems/ireliaRVisual';
import { karmaWireBlocked } from '../systems/karmaWindWall';
import { IRELIA_E_CUT_DELAY_SECONDS, IRELIA_E_STUN_SECONDS, endIreliaE, ireliaECutHits, ireliaELineBounds, placeIreliaE, type IreliaECut, type IreliaEPlacement } from '../systems/ireliaE';
import { IRELIA_MARK_SECONDS, ireliaPassiveAttackBonus, ireliaPassiveAttackSpeedMultiplier, newIreliaPassiveCast, tickIreliaPassive, type IreliaPassiveCast } from './ireliaPassive';
import { IRELIA_W_COOLDOWN, IRELIA_W_MAX_HOLD, ireliaWStrikeRatio } from './ireliaWBalance';
import type { IreliaWFinish } from '../systems/ireliaWFinish';
import { IRELIA_W_ORBIT_SECONDS } from '../systems/ireliaWOrbit';
import { recordIreliaBasicVisual, type IreliaBasicSwing, type IreliaBasicVisual } from '../systems/ireliaBasicVisual';
import { getIreliaQFacingAtLanding, getIreliaQLandingX, healIreliaQKill, IRELIA_Q_KILL_HEAL_CAP, IRELIA_Q_KILL_HEAL_RATIO, IRELIA_Q_MISS_DISTANCE, IRELIA_Q_RANGE_X } from './ireliaQ';
import { beginIreliaQVisual, sampleIreliaQVisual, type IreliaQVisual } from '../systems/ireliaQVisual';
import { aimMeleeBasicAttack, getLockedBasicTarget, isBasicTargetable } from '../systems/meleeTargeting';
import { grantBridgeAllyShield } from '../systems/bridgeEncounter';
import { KARMA_BLAST_POWER } from './karmaMantraBlast';
import { makeKarmaEShieldVisual, type KarmaEShieldVisual, healFromKarmaE, KARMA_E, KARMA_MANTRA_E_RADIUS, KARMA_MANTRA_E } from './karmaShield';
import { advanceKarmaW, KARMA_MANTRA_HOLD_SECONDS, KARMA_MANTRA_W_BURST_RATIO, KARMA_MANTRA_W_STUN_SECONDS, KARMA_MANTRA_W_TICK_RATIO, KARMA_W_BURST_RATIO, KARMA_W_LINK_SECONDS, KARMA_W_STUN_SECONDS, KARMA_W_TICK_RATIO, refundKarmaMantraOnHit, tickKarmaMantra, type KarmaWTimeline } from './karmaPassive';
import { KARMA_BASIC_BOLT_SPEED,KARMA_BASIC_BOLT_LIFETIME,KARMA_TARGET_RANGE, RANGED_BASIC_TURN_RATE, selectRangedBasicTarget } from '../systems/rangedBasicTarget';
import { soundFX } from '../audio';
import type { ChampionKind, CombatSkill, EnemyEntity } from '../types';
import { getChampionBasicAttackTime, getChampionQCooldown, IRELIA_BASIC_REACH, IRELIA_ICONS, KARMA_ICONS, REGIONS, SHEN_ICONS } from '../worldData';
import {
  addShake,
  computeChampionStats,
  combatTargetMaxHp,
  damageEnemy,
  getChampionCritChance,
  knockupEnemy,
  spawnBurst,
  spawnFloatingText,
} from '../systems/combat';
import type { GameEngineContext } from '../systems/context';
import { handleEnemyDeath } from '../systems/quests';

export const KARMA_MANTRA_W_RADIUS = 360;

export const SHEN_Q_EMPOWER_STACKS = 3;
export { IRELIA_W_MAX_HOLD };
const IRELIA_W_RECOVERY = .42;

export type PlayableIonianAlly = 'karma' | 'shen' | 'irelia';

export interface AllyChampionState extends ShenKitState {
  shenR?: { target: BridgeAllyId; until: number; soloRoll?: never } | { target?: never; until: number; soloRoll: number };
  shenRBot?: { uid: number; until: number; soloRoll?: never } | { uid?: never; until: number; soloRoll: number };
  actionTimer: number;
  actionDuration: number;
  actionKind: 'none' | 'basic' | 'q' | 'w' | 'e' | 'r';
  hurtAnimTimer: number;
  karmaMantra: boolean;
  karmaMantraTimer: number;
  karmaWTether: (KarmaWTimeline & { uid: number; magicPower: number; critical: boolean; refunded?: boolean }) | null;
  karmaMantraTether: (KarmaWTimeline & { uids: number[]; magicPower: number; critical: boolean }) | null;
  karmaEShieldVisual?: KarmaEShieldVisual;
  shenEmpowerStacks: number;
  shenBasicEmpowered?: boolean;
  shenLandingTimer: number;
  shenRunDistance: number;
  shenDomeTimer: number;
  moveBoostTimer: number;
  ireliaPassiveStacks: number;
  ireliaPassiveRemaining: number;
  ireliaDashTimer: number;
  ireliaQVisual?: IreliaQVisual;
  ireliaEPlacement?: IreliaEPlacement;
  ireliaECut?: IreliaECut;
  ireliaECutDelay?: number;
  ireliaWHold?: number;
  ireliaWReleased?: boolean;
  ireliaWFinish?: IreliaWFinish;
  ireliaRLaunch?: { remaining: number; facing: 1 | -1; attack: number };
  ireliaNextBasic?: IreliaBasicSwing;
  ireliaBasicVisual?: IreliaBasicVisual;
  dashHitIds: Set<number>;
  beamEffect: { x1: number; y1: number; x2: number; y2: number; color: string; life: number; maxLife: number } | null;
  ringEffect: { x: number; y: number; radius: number; maxRadius: number; color: string; life: number; maxLife: number } | null;
}

export function createInitialAllyChampionState(): AllyChampionState {
  return {
    actionTimer: 0,
    actionDuration: 0.4,
    actionKind: 'none',
    hurtAnimTimer: 0,
    karmaMantra: false,
    karmaMantraTimer: 0,
    karmaWTether: null,
    karmaMantraTether: null,
    shenEmpowerStacks: 0,
    shenLandingTimer: 0,
    shenRunDistance: 0,
    shenDomeTimer: 0,
    moveBoostTimer: 0,
    ireliaPassiveStacks: 0,
    ireliaPassiveRemaining: 0,
    ireliaDashTimer: 0,
    dashHitIds: new Set<number>(),
    beamEffect: null,
    ringEffect: null,
  };
}

export function resetAllyChampionState(state: AllyChampionState): void {
  state.actionTimer = 0;
  state.actionDuration = 0.4;
  state.actionKind = 'none';
  state.hurtAnimTimer = 0;
  state.karmaMantra = false;
  state.karmaMantraTimer = 0;
  state.karmaWTether = null;
  state.karmaMantraTether = null;
  state.karmaEShieldVisual = undefined;
  state.shenEmpowerStacks = 0;
  state.shenBasicEmpowered = undefined;
  state.shenBlade = state.shenQStrong = state.shenQUntil = state.shenWArming = state.shenPassiveCd = state.shenERefunded = undefined;
  state.shenR = state.shenRBot = undefined;
  state.shenLandingTimer = 0;
  state.shenRunDistance = 0;
  state.shenDomeTimer = 0;
  state.moveBoostTimer = 0;
  state.ireliaPassiveStacks = state.ireliaPassiveRemaining = 0;
  state.ireliaDashTimer = 0;
  state.ireliaQVisual = undefined;
  state.ireliaEPlacement = state.ireliaECut = state.ireliaECutDelay = undefined;
  state.ireliaWHold = undefined;
  state.ireliaWReleased = undefined;
  state.ireliaWFinish = undefined;
  state.ireliaRLaunch = undefined;
  state.ireliaNextBasic = undefined;
  state.ireliaBasicVisual = undefined;
  state.dashHitIds.clear();
  state.beamEffect = null;
  state.ringEffect = null;
}

export function isPlayableIonianAlly(champion: string): champion is PlayableIonianAlly {
  return champion === 'karma' || champion === 'shen' || champion === 'irelia';
}

export const ALLY_CHAMPION_COOLDOWNS: Record<PlayableIonianAlly, Record<CombatSkill, number>> = {
  karma: { Q: 3.2, W: 6.5, E: 5.5, R: 10 },
  shen: { Q: 4.2, W: 7.5, E: 6.5, R: 14 },
  irelia: { Q: 3.8, W: IRELIA_W_COOLDOWN, E: 7.5, R: 14 },
};

export interface AllySkillMeta {
  key: CombatSkill;
  name: string;
  label: string;
  icon: string;
  detail: string;
  mantraDetail?: string;
}

export const ALLY_CHAMPION_SKILLS: Record<PlayableIonianAlly, {
  passiveDetail: string;
  accent: string;
  skills: AllySkillMeta[];
}> = {
  karma: {
    accent: '#4ade80',
    passiveDetail: 'Q hoặc W thường trúng địch giảm 0,75 giây hồi Kinh Mantra, tối đa một lần mỗi lần tung chiêu. Đánh thường, E và chiêu cường hóa không tính.',
    skills: [
      { key: 'Q', name: 'Nội Hỏa', label: 'Nội Hỏa', icon: KARMA_ICONS.q,
        detail: 'Ngắm vị trí hiện tại của địch trong tầm rồi phóng thẳng, không bám đuổi. Nếu không có mục tiêu hợp lệ, phóng theo hướng đang nhìn. Khi trúng, nổ và gây sát thương phép quanh điểm chạm.',
        mantraDetail: 'Lần nổ đầu mạnh và rộng hơn. Sau 0,75 giây, nổ thêm một lần ngay tại điểm chạm; địch ra khỏi vòng sẽ né được.' },
      { key: 'W', name: 'Chuyên Tâm', label: 'Chuyên Tâm', icon: KARMA_ICONS.w,
        detail: 'Nối dây với một địch trong 1,75 giây, gây sát thương phép theo nhịp. Giữ đến hết để dây nổ và làm choáng 0,75 giây. Địch vượt ra ngoài vòng sẽ đứt dây.',
        mantraDetail: 'Nối dây với mọi địch trong vùng. Dây gây sát thương ở 0,45 / 0,90 / 1,35 giây như W thường (12% Sức mạnh phép mỗi nhịp), rồi nổ 69% sau 1,75 giây và làm choáng 1,5 giây nếu còn nối. W thường gây tối đa 85%; Mantra W gây tối đa 105%. Không hồi máu.' },
      { key: 'E', name: 'Linh Giáp', label: 'Linh Giáp', icon: KARMA_ICONS.e,
        detail: 'Chỉ tự tạo khiên bằng 10% máu tối đa trong 2,25 giây.',
        mantraDetail: `Karma và đồng minh trong vùng nhận khiên bằng 15% máu tối đa trong 2,25 giây và hồi 6% máu tối đa của từng người.` },
      { key: 'R', name: 'Kinh Mantra', label: 'Mantra', icon: KARMA_ICONS.r,
        detail: `Bấm R để tích một lượt Cường hóa trong ${KARMA_MANTRA_HOLD_SECONDS} giây. R bắt đầu hồi khi tung thành công Q/W/E cường hóa hoặc khi hết thời gian. Thiếu mục tiêu không làm mất lượt.` },
    ],
  },
  shen: {
    accent: '#818cf8',
    passiveDetail: 'Lá Chắn Kiếm Khí: dùng kỹ năng tạo khiên bằng 25 + 5% máu tối đa trong 2 giây, hồi 10 giây. Kỹ năng tác động lên tướng giúp giảm 4 giây hồi nội tại.',
    skills: [
      { key: 'Q', name: 'Công Kích Hoàng Hôn', label: 'Kiếm Hồn', icon: SHEN_ICONS.q, detail: 'Kéo Kiếm Hồn về, cường hóa 3 đòn: thêm 4% máu tối đa mục tiêu + 20% Sức mạnh phép. Chỉ mục tiêu bị kiếm xuyên mới chịu 6,5% + 30%; xuyên tướng địch còn tăng tốc đánh. Kẻ địch bị kiếm xuyên chậm 90% trong 0,25 giây.' },
      { key: 'W', name: 'Bảo Hộ Linh Hồn', label: 'Bảo Hộ', icon: SHEN_ICONS.w, detail: 'Dựng vùng quanh Kiếm Hồn chặn đòn đánh thường cho Shen và đồng minh trong 1,75 giây. Vùng kích hoạt khi đồng minh vào, hoặc sau 2 giây.' },
      { key: 'E', name: 'Vô Ảnh Bộ', label: 'Vô Ảnh Bộ', icon: SHEN_ICONS.e, detail: 'Lướt thẳng theo hướng đang quay mặt, gây sát thương phép (35 + 9% phần máu tối đa vượt 700 + 15% Sức mạnh phép) và khiêu khích 1,5 giây. Đòn Q cường hóa hoặc E gây sát thương giúp hồi 10 nội năng.' },
      { key: 'R', name: 'Nhất Thống', label: 'Nhất Thống', icon: SHEN_ICONS.r, detail: 'Tạo khiên cho đồng minh trong 5 giây: 20% máu tối đa + 22% máu đã mất của đồng minh + 5% Sức mạnh phép của Shen. Vận sức 3 giây rồi cùng Kiếm Hồn dịch chuyển đến họ. Khi solo, dịch chuyển đến điểm an toàn xa nhất trên toàn bản đồ hiện tại (xa địch ít nhất 250 px, không vượt cổng khóa) rồi nhận khiên bằng 5% máu tối đa và hồi 15% máu đã mất. Không gây sát thương.' },
    ],
  },
  irelia: {
    accent: '#38bdf8',
    passiveDetail: 'Kỹ năng gây sát thương cho 1 cộng dồn mỗi lần tung, tối đa 4. Mỗi cộng dồn cho +6 Công và +5% tốc đánh trong 6 giây. Kỹ năng hoặc đòn đánh thường gây sát thương lên boss, tướng hoặc bù nhìn làm mới 6 giây.',
    skills: [
      { key: 'Q', name: 'Đâm Kiếm', label: 'Đâm Kiếm', icon: IRELIA_ICONS.q, detail: `Lao nhanh tới mục tiêu, gây sát thương vật lý. Kết liễu hồi ${Math.round(IRELIA_Q_KILL_HEAL_RATIO * 100)}% sát thương Q sau giảm trừ, tối đa ${IRELIA_Q_KILL_HEAL_CAP} máu. Trúng mục tiêu có dấu Đâm Xuyên thì tiêu dấu và đặt lại Q. Hạ gục cũng đặt lại Q; mục tiêu không dấu sống sót hoặc lao hụt vẫn tính hồi chiêu.` },
      { key: 'W', name: 'Vũ Điệu Thách Thức', label: 'Thách Thức', icon: IRELIA_ICONS.w, detail: 'Giữ tối đa 2,75 giây. Khi gồng giảm 80% sát thương vật lý và phép, 40% sát thương chuẩn; không tạo khiên. Nhát chém tăng từ 55% đến 135% Công theo thời gian giữ. Hồi 10 giây sau khi W kết thúc.' },
      { key: 'E', name: 'Bước Nhảy Hoàn Vũ', label: 'Hoàn Vũ', icon: IRELIA_ICONS.e, detail: 'Dao đầu đặt cách 200 px theo hướng đang nhìn, dao hai cách 170 px theo hướng lúc kích hoạt. Dao hai tự đặt sau 2 giây nếu không bấm lại. Đường nối hai dao gây sát thương phép, choáng 1 giây và đặt dấu Đâm Xuyên riêng lên từng mục tiêu trúng.' },
      { key: 'R', name: 'Thanh Kiếm Tiên Phong', label: 'Tiên Phong', icon: IRELIA_ICONS.r, detail: 'Phóng 4 lưỡi kiếm cùng hướng, gây sát thương phép và đặt dấu Đâm Xuyên lên mục tiêu đầu tiên trúng. Mục tiêu bị làm chậm 90% trong 0,5 giây; địch trong tường kiếm chữ U bị làm chậm 50%. Tường tồn tại 2 giây; hai mức không cộng dồn.' },
    ],
  },
};

export function getAllyChampionCooldowns(champion: PlayableIonianAlly, level: number): Record<CombatSkill, number> {
  const base = ALLY_CHAMPION_COOLDOWNS[champion];
  return {
    Q: getChampionQCooldown(champion, level),
    W: base.W,
    E: base.E,
    R: base.R,
  };
}

function getEffectiveCd(ctx: GameEngineContext, baseCd: number): number {
  return ctx.dev.isDevMode && ctx.dev.noCooldown ? 0 : baseCd;
}

function findIreliaQTarget(ctx: GameEngineContext, rangeX: number, rangeY: number) {
  const p = ctx.player;
  const px = p.x + p.w / 2, py = p.y + p.h / 2;
  let marked: EnemyEntity | null = null, markedDist = Infinity;
  let ordinary: EnemyEntity | null = null, ordinaryDist = Infinity;
  let distantMark: EnemyEntity | null = null, distantDist = Infinity;
  let continuing: EnemyEntity | null = null, continuingDist = Infinity;
  const visual = ctx.allyChampion.ireliaQVisual;
  const resumeDirection = visual && ctx.allyChampion.actionKind === 'q' && sampleIreliaQVisual(visual, ctx.time)
    ? visual.direction : undefined;
  for (const enemy of ctx.enemies) {
    if (!isBasicTargetable(ctx, enemy)) continue;
    const dx = enemy.x + enemy.w / 2 - px, dy = enemy.y + enemy.h / 2 - py;
    const dist = Math.hypot(dx, dy);
    const hasMark = (enemy.ireliaMarkTimer ?? 0) > 0;
    if (Math.abs(dx) > rangeX || Math.abs(dy) > rangeY) {
      if (hasMark && dist < distantDist) { distantMark = enemy; distantDist = dist; }
      continue;
    }
    if (hasMark) {
      if (dist < markedDist) { marked = enemy; markedDist = dist; }
    } else {
      if (resumeDirection && dx * resumeDirection > 0 && dist < continuingDist) {
        continuing = enemy; continuingDist = dist;
      }
      if (dx * p.facing >= -48 && dist < ordinaryDist) {
        ordinary = enemy; ordinaryDist = dist;
      }
    }
  }
  if (marked) return { target: marked, missAim: null };
  const focus = getLockedBasicTarget(ctx);
  if (focus) {
    const x = focus.x + focus.w / 2 - px, y = focus.y + focus.h / 2 - py;
    const reachable = Math.abs(x) <= rangeX && Math.abs(y) <= rangeY;
    return { target: reachable ? focus : null, missAim: reachable ? null : focus };
  }
  return { target: continuing ?? ordinary, missAim: distantMark };
}

function hitEnemiesInRadius(
  ctx: GameEngineContext,
  centerX: number,
  centerY: number,
  radius: number,
  rawDamage: number,
  label: string,
  kind: 'physical' | 'magic',
  hitType: 'basic' | 'skill' = 'skill',
  opts: { heavy?: boolean; knockup?: boolean; suspendSec?: number } = {}
): EnemyEntity[] {
  const hit: EnemyEntity[] = [];
  for (const e of ctx.enemies) {
    if (e.dead) continue;
    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;
    if (Math.hypot(ex - centerX, ey - centerY) <= radius + Math.max(e.w, e.h) * 0.35) {
      hit.push(e);
      // Yasuo E marks belong only to Yasuo dash resolution.
      damageEnemy(ctx, e, rawDamage, false, Boolean(opts.heavy), label, hitType, kind, (dead) => handleEnemyDeath(ctx, dead));
      if (!e.dead && opts.knockup) knockupEnemy(ctx, e);
      if (!e.dead && opts.suspendSec) {
        if(opts.suspendSec>=e.suspendedTimer)e.suspendedMaxDuration=opts.suspendSec;
        e.suspendedTimer = Math.max(e.suspendedTimer, opts.suspendSec);
        e.vx = 0;
      }
    }
  }
  return hit;
}

function hitEnemiesInBox(
  ctx: GameEngineContext,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  rawDamage: number,
  label: string,
  kind: 'physical' | 'magic',
  hitType: 'basic' | 'skill' = 'skill',
  opts: { onlyUid?: number; heavy?: boolean; knockup?: boolean; suspendSec?: number; ireliaMark?: boolean; stunSec?: number; filter?: (enemy: EnemyEntity) => boolean; fixedRatio?: boolean; ireliaPassive?: IreliaPassiveCast | 'basic' } = {}
): EnemyEntity[] {
  const hit: EnemyEntity[] = [];
  for (const e of ctx.enemies) {
    if (!isBasicTargetable(ctx, e) || (opts.onlyUid !== undefined && e.uid !== opts.onlyUid)) continue;
    if (e.x + e.w >= minX && e.x <= maxX && e.y + e.h >= minY && e.y <= maxY && (!opts.filter || opts.filter(e))) {
      hit.push(e);
      if (opts.ireliaMark) e.ireliaMarkTimer = IRELIA_MARK_SECONDS;
      damageEnemy(ctx, e, rawDamage, false, Boolean(opts.heavy), label, hitType, kind, (dead) => handleEnemyDeath(ctx, dead),
        false, {ireliaPassive: opts.ireliaPassive, ...(opts.fixedRatio ? {allowRandomCrit:false,applyArmorPenBonus:false} : {})});
      if (!e.dead && opts.stunSec) stunEnemy(e,opts.stunSec);
      if (!e.dead && opts.knockup) knockupEnemy(ctx, e);
      if (!e.dead && opts.suspendSec) {
        if(opts.suspendSec>=e.suspendedTimer)e.suspendedMaxDuration=opts.suspendSec;
        e.suspendedTimer = Math.max(e.suspendedTimer, opts.suspendSec);
        e.vx = 0;
      }
    }
  }
  return hit;
}

export function tryBasicAttackAllyChampion(ctx: GameEngineContext): void {
  const champ = ctx.getChampion();
  if (!isPlayableIonianAlly(champ)) return;
  const p = ctx.player;
  const state = ctx.allyChampion;
  if (p.basicAttackCooldown > 0 || p.hp <= 0 || state.ireliaWHold !== undefined || state.ireliaRLaunch !== undefined || state.shenR !== undefined) return;

  const target = selectRangedBasicTarget(champ, p, ctx.enemies, ctx.rangedBasicTargetUid, undefined, true);
  if (champ === 'karma' && !target) return;
  const onlyUid = champ !== 'karma' ? aimMeleeBasicAttack(ctx) : undefined;

  const stats = computeChampionStats(ctx.save.level, champ, ctx.save.ioniaGear,ctx.save.darkSealStacks);
  const attackSpeed = champ === 'irelia' ? ireliaPassiveAttackSpeedMultiplier(state.ireliaPassiveStacks) : champ === 'shen' ? shenQSpeed(state) : 1;
  p.basicAttackCooldown = getChampionBasicAttackTime(champ,ctx.save.level,attackSpeed);
  const effectiveSpeed=getChampionBasicAttackTime(champ,ctx.save.level)/p.basicAttackCooldown;
  const basicDur = Math.min(p.basicAttackCooldown,(champ === 'karma' ? 0.5 : 0.3) / effectiveSpeed);
  p.attackAnimTimer = basicDur;
  p.attackAnimKind = 'basic';
  state.actionTimer = basicDur;
  state.actionDuration = basicDur;
  state.actionKind = 'basic';

  const px = p.x + p.w / 2;
  const py = p.y + p.h * 0.44;

  if (champ === 'karma' && target) {
    p.facing = target.x + target.w / 2 < px ? -1 : 1;
    soundFX.playIonianCue(champ, 'basic', () => soundFX.playSlash());
    const {x,y} = karmaHandOrigin(p,p.facing);
    const angle = Math.atan2(target.y + target.h / 2 - y, target.x + target.w / 2 - x);
    ctx.projectiles.push({
      x, y,
      vx: Math.cos(angle) * KARMA_BASIC_BOLT_SPEED,
      vy: Math.sin(angle) * KARMA_BASIC_BOLT_SPEED,
      homing: { target: { kind: 'enemy', uid: target.uid }, turnRate: RANGED_BASIC_TURN_RATE },
      lockedTargetOnly: true,
      radius: 9,
      damage: stats.attack * 0.78,
      color: '#bbf7d0',
      glowColor: 'rgba(74, 222, 128, 0.75)',
      fromPlayer: true,
      life: KARMA_BASIC_BOLT_LIFETIME,
      karmaQVisual: 'basic',
      karmaFlight: karmaProjectileFlight(p,{x,y},target),
      style: 'orb',
      isSkill: false,
      sourceName: 'Đánh thường',
      damageKind: 'physical',
      hitIds: new Set<number>(),
    });
    spawnBurst(ctx, x, y, '#86efac', 5, 90);
    return;
  }

  if (champ === 'shen') {
    const empowered = state.shenEmpowerStacks > 0;
    state.shenBasicEmpowered = empowered;
    soundFX.playIonianCue(champ, empowered ? 'empoweredBasic' : 'basic', () => soundFX.playSlash());
    if (empowered) state.shenEmpowerStacks -= 1;
    const minX = p.facing === 1 ? px - 14 : px - 92;
    const maxX = p.facing === 1 ? px + 92 : px + 14;
    const hits = hitEnemiesInBox(
      ctx, minX, maxX, p.y - 16, p.y + p.h + 10,
      stats.attack * 0.85,
      'Đánh thường',
      'physical',
      'basic',
      { heavy: empowered, onlyUid }
    );
    ctx.slashArcs.push({
      x: px + p.facing * 24,
      y: py,
      facing: p.facing,
      angle: 0,
      radius: empowered ? 64 : 46,
      life: 0.2,
      maxLife: 0.2,
      color: empowered ? '#818cf8' : '#cbd5e1',
      kind: 'q_thrust',
    });
    if (empowered && hits.length > 0) {
      let dealt = false;
      for (const enemy of hits) {
        if (enemy.dead || ctx.enemies.some(guard => !guard.dead && guard.bot?.champion === 'shen' && guard.bot.ionian && shenRefugeProtects(guard.bot.ionian.visual, enemy))) continue;
        const bonus = shenQDamage(combatTargetMaxHp(enemy), stats.magicPower, state.shenBlade?.hits.has(enemy) ?? false);
        dealt = damageEnemy(ctx, enemy, bonus, false, false, 'Q Kiếm Hồn', 'skill', 'magic',
          dead => handleEnemyDeath(ctx, dead), false, { allowRandomCrit: false }) > 0 || dealt;
      }
      if (dealt) refundShenEnergy(p.resource);
      spawnBurst(ctx, px + p.facing * 56, py, '#93c5fd', 10, 140);
    }
    return;
  }

  // Irelia
  soundFX.playIonianCue(champ, 'basic', () => soundFX.playSlash());
  const minX = p.facing === 1 ? px - 16 : px - IRELIA_BASIC_REACH;
  const maxX = p.facing === 1 ? px + IRELIA_BASIC_REACH : px + 16;
  const hits = hitEnemiesInBox(
    ctx, minX, maxX, p.y - 18, p.y + p.h + 12,
    (stats.attack + ireliaPassiveAttackBonus(state.ireliaPassiveStacks)) * 0.88,
    'Đánh thường',
    'physical',
    'basic',
    { onlyUid, ireliaPassive: 'basic' }
  );
  const struck = hits.reduce<EnemyEntity | undefined>((closest, e) =>
    !closest || Math.abs(e.x + e.w / 2 - px) < Math.abs(closest.x + closest.w / 2 - px) ? e : closest, undefined);
  recordIreliaBasicVisual(state, ctx.time, p.facing,
    struck ? { x: struck.x + struck.w / 2, y: struck.y + struck.h * .45 } : { x: px + p.facing * 76, y: py },
    struck !== undefined);
}

export function tryCastAllyChampionSkill(ctx: GameEngineContext, skill: CombatSkill, holdIreliaW = false): void {
  const champ = ctx.getChampion();
  if (!isPlayableIonianAlly(champ)) return;
  const p = ctx.player;
  const state = ctx.allyChampion;
  if (p.hp <= 0 || state.ireliaWHold !== undefined || state.ireliaRLaunch !== undefined || state.shenR !== undefined) return;

  const stats = computeChampionStats(ctx.save.level, champ, ctx.save.ioniaGear,ctx.save.darkSealStacks);
  const px = p.x + p.w / 2;
  const py = p.y + p.h * 0.44;
  const cds = getAllyChampionCooldowns(champ, ctx.save.level);

  if (skill === 'Q' && p.cdQ > 0) return;
  if (skill === 'W' && p.cdW > 0) return;
  if (skill === 'E' && (p.cdE > 0 || state.ireliaECutDelay !== undefined)) return;
  if (skill === 'R' && p.cdR > 0) return;

  const cost = championSkillCost(champ, skill, Boolean(state.ireliaEPlacement));
  if (!canSpendResource(p.resource, cost)) {
    spawnFloatingText(ctx, px, p.y - 24, champ === 'shen' ? 'THIẾU NỘI NĂNG' : 'THIẾU MANA', champ === 'shen' ? '#facc15' : '#7dd3fc', .65, false, 'status');
    return;
  }
  const spend = () => spendResource(p.resource, cost);

  // --- KARMA ---
  if (champ === 'karma') {
    if (skill === 'R') {
      if (state.karmaMantra) return;
      spend();
      state.karmaMantra = true;
      state.karmaMantraTimer = KARMA_MANTRA_HOLD_SECONDS;
      state.actionTimer = 0.56;
      state.actionDuration = 0.56;
      state.actionKind = 'r';
      soundFX.playIonianCue(champ, 'r', () => soundFX.playLevelUp());
      spawnBurst(ctx, px, py, '#4ade80', 18, 170);
      spawnFloatingText(ctx, px, p.y - 24, 'KINH MANTRA!', '#86efac', 1.0, false, 'status');
      ctx.emitHud();
      return;
    }

    const mantra = state.karmaMantra;
    const consumeMantra = () => {
      if (!state.karmaMantra) return;
      state.karmaMantra = false;
      state.karmaMantraTimer = 0;
      p.cdR = getEffectiveCd(ctx, cds.R);
    };
    if (skill === 'Q') {
      const target = selectRangedBasicTarget(champ, p, ctx.enemies, ctx.rangedBasicTargetUid, KARMA_TARGET_RANGE.q, true);
      spend();
      if (target) p.facing = target.x + target.w / 2 < px ? -1 : 1;
      const {x,y} = karmaHandOrigin(p,p.facing);
      const muzzleOffset = Math.abs(x-px);
      const angle = target ? Math.atan2(target.y + target.h / 2 - y, target.x + target.w / 2 - x) : 0;
      const speed = mantra ? 580 : 620;
      const freeAimLife = (KARMA_TARGET_RANGE.q - muzzleOffset) / speed;
      consumeMantra();
      p.cdQ = getEffectiveCd(ctx, cds.Q);
      state.actionTimer = 0.6;
      state.actionDuration = 0.6;
      state.actionKind = 'q';
      soundFX.playIonianCue(champ, mantra ? 'mantraQ' : 'q', () => soundFX.playSlash());
      ctx.projectiles.push({
        x, y,
        vx: target ? Math.cos(angle) * speed : p.facing * speed,
        vy: target ? Math.sin(angle) * speed : 0,
        lockedTargetOnly: false,
        radius: mantra ? 20 : 13,
        damage: stats.magicPower * (mantra ? 2.1 : 1.3),
        color: mantra ? '#d9f99d' : '#86efac',
        glowColor: mantra ? 'rgba(74, 222, 128, 0.95)' : 'rgba(52, 211, 153, 0.8)',
        fromPlayer: true,
        life: target ? 0.9 : freeAimLife,
        style: 'orb',
        isSkill: true,
        sourceName: mantra ? 'Q Nội Hỏa (Mantra)' : 'Q Nội Hỏa',
        karmaQVisual: mantra ? 'mantra' : 'normal',
        karmaFlight: karmaProjectileFlight(p,{x,y},target),
        damageKind: 'magic',
        splashRadius: mantra ? 125 : 74,
        karmaMantraBlastDamage: mantra ? stats.magicPower * KARMA_BLAST_POWER : undefined,
        refundKarmaMantraOnHit: !mantra,
        hitIds: new Set<number>(),
      });
      if (mantra) {
        addShake(ctx, 5, 0.14);
        spawnFloatingText(ctx, px, p.y - 22, 'LINH HỎA!', '#bef264', 0.95, false, 'status');
      }
      ctx.emitHud();
      return;
    }

    if (skill === 'W') {
      if (mantra) {
        const uids = getKarmaTetherTargets(ctx).map(enemy => enemy.uid);
        if (uids.length === 0) return;
        spend();
        consumeMantra();
        state.karmaMantraTether = {
          uids, remaining: KARMA_W_LINK_SECONDS, ticks: 0, magicPower: stats.magicPower,
          critical: Math.random() < getChampionCritChance(ctx.save.level),
        };
        state.beamEffect = null;
        state.actionTimer = state.actionDuration = 0.6;
        state.actionKind = 'w';
        p.cdW = getEffectiveCd(ctx, cds.W);
        soundFX.playIonianCue(champ, 'w', () => soundFX.playBlockProjectile());
        ctx.emitHud();
        return;
      }
      const target = selectRangedBasicTarget(champ, p, ctx.enemies, ctx.rangedBasicTargetUid, KARMA_TARGET_RANGE.w, true);
      if (!target) return;
      spend();
      p.facing = target.x + target.w / 2 < px ? -1 : 1;
      consumeMantra();
      p.cdW = getEffectiveCd(ctx, cds.W);
      state.actionTimer = 0.6;
      state.actionDuration = 0.6;
      state.actionKind = 'w';
      soundFX.playIonianCue(champ, 'w', () => soundFX.playBlockProjectile());
      const endX = target.x + target.w / 2;
      const endY = target.y + target.h * 0.45;
      state.beamEffect = {
        x1: px,
        y1: py - 6,
        x2: endX,
        y2: endY,
        color: '#34d399',
        life: 0.45,
        maxLife: 0.45,
      };
      state.karmaWTether = !target.dead && (!target.bridgeSkirmish || ctx.bridgeAssist?.opened)
        ? {
            uid: target.uid, remaining: KARMA_W_LINK_SECONDS, ticks: 0, magicPower: stats.magicPower,
            critical: Math.random() < getChampionCritChance(ctx.save.level),
          } : null;
      if (!state.karmaWTether) state.beamEffect = null;
      spawnBurst(ctx, endX, endY, '#4ade80', 9, 140);
      ctx.emitHud();
      return;
    }

    if (skill === 'E') {
      spend();
      consumeMantra();
      p.cdE = getEffectiveCd(ctx, cds.E);
      state.actionTimer = 0.52;
      state.actionDuration = 0.52;
      state.actionKind = 'e';
      const effect = mantra ? KARMA_MANTRA_E : KARMA_E;
      const shieldAmt = Math.round(p.maxHp * effect.shieldRatio);
      ctx.yone.shield = Math.max(ctx.yone.shield, shieldAmt);
      ctx.yone.shieldTimer = Math.max(ctx.yone.shieldTimer, effect.shieldSeconds);
      state.karmaEShieldVisual = makeKarmaEShieldVisual(ctx.time, ctx.yone.shieldTimer);
      state.moveBoostTimer = effect.boostSeconds;
      soundFX.playIonianCue(champ, mantra ? 'mantraE' : 'e', () => soundFX.playBlockProjectile());
      state.ringEffect = {
        x: px,
        y: py,
        radius: 20,
        maxRadius: mantra ? KARMA_MANTRA_E_RADIUS : 84,
        color: mantra ? '#bef264' : '#6ee7b7',
        life: 0.42,
        maxLife: 0.42,
      };
      spawnBurst(ctx, px, py, '#6ee7b7', mantra ? 20 : 12, 150);
      spawnFloatingText(ctx, px, p.y - 20, `KHIÊN +${shieldAmt}`, '#6ee7b7', 0.92);
      const selfHeal = healFromKarmaE(p, effect.healRatio);
      if (selfHeal > 0) spawnFloatingText(ctx, px, p.y - 38, `+${Math.round(selfHeal)} HP`, '#4ade80', 0.85);
      // Only living bridge companions are allied to the player. Dev enemies are opponents.
      if (mantra && ctx.bridgeAssist?.opened) {
        for (const ally of Object.values(ctx.bridgeAssist.allies ?? {})) {
          if (ally.defeated || ally.hp <= 0 || Math.hypot(ally.x - px, ally.y + ally.h / 2 - (p.y + p.h / 2)) > KARMA_MANTRA_E_RADIUS) continue;
          const amount = Math.round(ally.maxHp * effect.shieldRatio);
          grantBridgeAllyShield(ally, amount, effect.shieldSeconds, ctx.time, true);
          spawnFloatingText(ctx, ally.x, ally.y - 20, `KHIÊN +${amount}`, '#a7f3d0', 0.8, false, 'status');
          const heal = healFromKarmaE(ally, effect.healRatio);
          if (heal > 0) spawnFloatingText(ctx, ally.x, ally.y - 38, `+${Math.round(heal)} HP`, '#4ade80', 0.85);
        }
      }
      ctx.emitHud();
      return;
    }
  }

  // --- SHEN ---
  if (champ === 'shen') {
    const passive = () => triggerShenPassive(state, p.maxHp, (amount, seconds) => {
      ctx.yone.shield = Math.max(ctx.yone.shield, amount);
      ctx.yone.shieldTimer = Math.max(ctx.yone.shieldTimer, seconds);
    });
    if (skill === 'Q') {
      spend();
      passive();
      p.cdQ = getEffectiveCd(ctx, cds.Q);
      beginShenQ(state, p, ctx.time);
      p.basicAttackCooldown = Math.min(p.basicAttackCooldown, 0.08);
      state.actionTimer = state.actionDuration = 0.36;
      state.actionKind = 'q';
      soundFX.playIonianCue(champ, 'q', () => soundFX.playSlash());
      spawnFloatingText(ctx, px, p.y - 22, 'KIẾM HỒN x3', '#a5b4fc', 0.9, false, 'status');
      ctx.emitHud();
      return;
    }

    if (skill === 'W') {
      spend();
      passive();
      p.cdW = getEffectiveCd(ctx, cds.W);
      const allies = shenPlayerAllies(ctx);
      beginShenW(state, p, allies.map(bridgeAllyBox));
      state.actionTimer = state.actionDuration = 0.38;
      state.actionKind = 'w';
      soundFX.playIonianCue(champ, 'w', () => soundFX.playBlockProjectile());
      ctx.emitHud();
      return;
    }

    if (skill === 'E') {
      p.cdE = getEffectiveCd(ctx, cds.E);
      state.actionTimer = state.actionDuration = 0.38;
      state.actionKind = 'e';
      spend();
      passive();
      state.shenERefunded = false;
      state.dashHitIds.clear();
      p.dashingTimer = 0.24;
      p.dashVx = p.facing * 640;
      p.vx = p.dashVx;
      p.vy = 0;
      soundFX.playIonianCue(champ, 'e', () => soundFX.playDash());
      ctx.slashArcs.push({
        x: px,
        y: py,
        facing: p.facing,
        angle: 0,
        radius: 62,
        life: 0.28,
        maxLife: 0.28,
        color: '#818cf8',
        kind: 'e_dash',
      });
      spawnBurst(ctx, px, py, '#818cf8', 12, 130);
      ctx.emitHud();
      return;
    }

    if (skill === 'R') {
      const target = shenPlayerAllies(ctx).sort((a,b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      const until = ctx.time + SHEN_R_CHANNEL_SECONDS;
      if (target) {
        grantBridgeAllyShield(target, shenRShield(target,stats.magicPower), SHEN_R_SHIELD_SECONDS, ctx.time);
        state.shenR = {target:target.id,until};
      } else {
        const soloRoll = 0; // Solo R always chooses the farthest safe landing.
        if (!findShenSoloLandingFor(ctx,p,soloRoll)) {
          spawnFloatingText(ctx, px, p.y - 22, 'KHÔNG CÓ CHỖ ĐÁP AN TOÀN', '#bfdbfe', .8, false, 'status');
          return;
        }
        state.shenR = {until,soloRoll};
      }
      spend();
      p.cdR = getEffectiveCd(ctx, cds.R);
      state.actionTimer = state.actionDuration = SHEN_R_CHANNEL_SECONDS;
      state.actionKind = 'r';
      p.vx = 0;
      p.dashingTimer = 0;
      soundFX.playIonianCue(champ, 'r', () => soundFX.playLevelUp());
      ctx.emitHud();
      return;
    }
  }

  // --- IRELIA ---
  if (champ === 'irelia') {
    const attack = stats.attack + ireliaPassiveAttackBonus(state.ireliaPassiveStacks);
    if (skill === 'Q') {
      spend();
      let { target, missAim } = findIreliaQTarget(ctx, IRELIA_Q_RANGE_X, 140);
      const cooldown = getEffectiveCd(ctx, cds.Q);
      const wasMarked = (target?.ireliaMarkTimer ?? 0) > 0;
      const previousDash = state.ireliaQVisual && sampleIreliaQVisual(state.ireliaQVisual, ctx.time);
      const chained = previousDash !== undefined && state.actionKind === 'q';
      const startX = px + (chained ? previousDash.offsetX : 0);
      const aim = target ?? missAim;
      const gap = aim ? aim.x + aim.w / 2 - px : 0;
      const travelFacing = gap === 0 ? p.facing : gap > 0 ? 1 : -1;
      const landingX = target ? getIreliaQLandingX(p, target, travelFacing) : p.x + travelFacing * IRELIA_Q_MISS_DISTANCE;
      p.x = limitSkillTravelX(ctx,p,landingX,30);
      // A target beyond a wall is not hit just because it was selected before the dash.
      if (target && (travelFacing===1 ? p.x+p.w < target.x-1 : p.x > target.x+target.w+1) &&
          Math.abs(p.x-landingX)>1e-6) target=null;
      const landingFacing = target ? getIreliaQFacingAtLanding(p, target, travelFacing) : travelFacing;
      state.actionTimer = 0.3;
      state.actionKind = 'q';
      soundFX.playIonianCue(champ, 'q', () => soundFX.playDash());
      state.ireliaQVisual = beginIreliaQVisual(ctx.time, startX, p.x + p.w / 2, p.y + p.h, travelFacing,
        target ? { x: target.x + target.w / 2, y: target.y + target.h / 2 } : undefined, landingFacing, chained);
      if (!target) {
        p.facing = travelFacing;
        p.cdQ = cooldown;
        ctx.emitHud();
        return;
      }
      const dealt = damageEnemy(ctx, target, attack * IRELIA_Q_ATTACK_RATIO, wasMarked, false, 'Q Đâm Kiếm', 'skill', 'physical', (dead) => handleEnemyDeath(ctx, dead), false, {ireliaPassive:newIreliaPassiveCast()});
      const resetCd = wasMarked || target.dead;
      if (wasMarked) target.ireliaMarkTimer = 0;
      const heal = target.dead ? healIreliaQKill(p, dealt) : 0;
      if (heal > 0) spawnFloatingText(ctx, p.x + p.w / 2, p.y - 16, `+${heal} HP`, '#4ade80', 0.8);
      spawnBurst(ctx, target.x + target.w / 2, target.y + target.h / 2, '#7dd3fc', 12, 160);
      p.cdQ = resetCd ? 0 : cooldown;
      p.facing = landingFacing;
      ctx.emitHud();
      return;
    }

    if (skill === 'W') {
      spend();
      state.actionKind = 'w';
      state.ireliaWFinish = undefined;
      if (holdIreliaW) {
        soundFX.playIreliaWCharge();
        state.ireliaWHold = 0;
        state.ireliaWReleased = false;
        state.actionTimer = state.actionDuration = IRELIA_W_MAX_HOLD;
        p.vx = 0;
        ctx.jumpBufferTimer = 0;
        ctx.emitHud();
      } else releaseIreliaW(ctx);
      return;
    }

    if (skill === 'E') {
      spend();
      state.actionTimer = state.actionDuration = .42;
      state.actionKind = 'e';
      if (state.ireliaEPlacement) {
        placeSecondIreliaE(ctx,state.ireliaEPlacement);
      } else {
        soundFX.playIonianCue('irelia', 'eplace', () => soundFX.playDash());
        state.ireliaEPlacement = placeIreliaE(px,py,p.facing);
        ctx.emitHud();
      }
      return;
    }

    if (skill === 'R') {
      spend();
      p.cdR = getEffectiveCd(ctx, cds.R);
      state.actionTimer = state.actionDuration = .50;
      state.actionKind = 'r';
      state.ireliaRLaunch = { remaining: IRELIA_R_PLAYER_WINDUP, facing: p.facing, attack };
      spawnFloatingText(ctx, px, p.y - 26, 'THANH KIẾM TIÊN PHONG!', '#bae6fd', 0.95, false, 'status');
      ctx.emitHud();
    }
  }
}

function tickIreliaRLaunch(ctx: GameEngineContext, dt: number): void {
  const state = ctx.allyChampion, p = ctx.player, launch = state.ireliaRLaunch;
  if (!launch) return;
  if (p.hp <= 0 || ctx.duelKnockup > 0 || ctx.duelStunnedUntilLanding || (ctx.duelStunTimer ?? 0) > 0 || (ctx.duelRoot ?? 0) > 0) {
    state.ireliaRLaunch = undefined;
    if (state.actionKind === 'r') { state.actionTimer = 0; state.actionKind = 'none'; }
    return;
  }
  launch.remaining -= dt;
  if (launch.remaining > 1e-8) return;
  state.ireliaRLaunch = undefined;
  const { facing, attack } = launch;
  p.facing = facing;
  const px = p.x + p.w / 2, py = p.y + p.h * .44;
  soundFX.playIonianCue('irelia', 'r', () => soundFX.playLevelUp());
  addShake(ctx, 6, 0.16);
  const ireliaRVolleyVisual = newIreliaRVolleyVisual(facing);
  const ireliaPassiveCast = newIreliaPassiveCast();
  for (const blade of IRELIA_R_BLADE_LAYOUT) {
    ctx.projectiles.push({
      x: px + facing * (24 + blade.x),
      y: py + blade.y,
      vx: IRELIA_R_FLIGHT_SPEED * facing,
      vy: 0,
      ireliaRBladeId: blade.id,
      radius: 11,
      damage: attack * IRELIA_R_BLADE_ATTACK_RATIO,
      ireliaPassiveCast, ireliaRVolleyVisual,
      color: '#e0f2fe',
      glowColor: 'rgba(56, 189, 248, 0.9)',
      fromPlayer: true,
      life: IRELIA_R_FLIGHT_SECONDS,
      style: 'arrow',
      isSkill: true,
      sourceName: 'R Thanh Kiếm Tiên Phong',
      damageKind: 'magic',
      piercing: false,
      markOnHit: true,
      hitIds: new Set<number>(),
    });
  }
  spawnBurst(ctx, px + facing * 26, py, '#7dd3fc', 20, 190);
}


function getKarmaTetherTargets(ctx: GameEngineContext): EnemyEntity[] {
  const p = ctx.player;
  return ctx.enemies.filter(e => !e.dead && (!e.bridgeSkirmish || ctx.bridgeAssist?.opened) &&
    Math.hypot(e.x + e.w / 2 - (p.x + p.w / 2), e.y + e.h / 2 - (p.y + p.h / 2)) <= KARMA_MANTRA_W_RADIUS);
}

function stunEnemy(target: EnemyEntity, seconds: number): void {
  const duration=seconds*botCrowdControlScale(target);
  if(duration >= (target.stunTimer??0))target.stunMaxDuration=duration;
  target.stunTimer = Math.max(target.stunTimer ?? 0, duration);
  target.vx = 0;
  if (target.aiState === 'windup') { target.aiState = 'patrol'; target.aiTimer = 0; }
}

function recordIreliaWFinish(ctx: GameEngineContext, candidates?: EnemyEntity[]): void {
  const p = ctx.player, state = ctx.allyChampion;
  const px = p.x + p.w / 2, py = p.y + p.h * .50;
  const nearest = (candidates ?? ctx.enemies.filter(e => isBasicTargetable(ctx, e) &&
    (e.x + e.w / 2 - px) * p.facing >= -24 && Math.abs(e.x + e.w / 2 - px) <= 205 &&
    Math.abs(e.y + e.h / 2 - py) <= 76))
    .reduce<EnemyEntity | undefined>((best, e) => !best ||
      Math.hypot(e.x + e.w / 2 - px, e.y + e.h / 2 - py) < Math.hypot(best.x + best.w / 2 - px, best.y + best.h / 2 - py) ? e : best, undefined);
  state.ireliaWFinish = {
    at: ctx.time, facing: p.facing, origin: { x: px, y: p.y + p.h },
    aim: nearest ? {x:nearest.x + nearest.w / 2, y:nearest.y + nearest.h / 2} : {x:px + p.facing * 108, y:py},
    turns: (state.ireliaWHold ?? 0) / IRELIA_W_ORBIT_SECONDS,
  };
}

export function cancelIreliaW(ctx: GameEngineContext, showFinish = false): void {
  const state = ctx.allyChampion;
  if (state.ireliaWHold === undefined) return;
  if (showFinish) {
    recordIreliaWFinish(ctx);
    soundFX.playIonianCue('irelia', 'w', () => soundFX.playSlash());
  }
  state.ireliaWHold = undefined;
  ctx.player.cdW = getEffectiveCd(ctx, IRELIA_W_COOLDOWN);
  state.actionKind = 'none';
  state.actionTimer = 0;
  ctx.emitHud();
}

function releaseIreliaW(ctx: GameEngineContext, heldSeconds = 0): void {
  const state = ctx.allyChampion;
  const p = ctx.player;
  p.cdW = getEffectiveCd(ctx, IRELIA_W_COOLDOWN);
  state.ireliaWReleased = true;
  state.actionKind = 'w';
  state.actionDuration = state.actionTimer = IRELIA_W_RECOVERY;
  const stats = computeChampionStats(ctx.save.level, 'irelia', ctx.save.ioniaGear,ctx.save.darkSealStacks);
  const px = p.x + p.w / 2;
  const py = p.y + p.h * .44;
  soundFX.playIonianCue('irelia', 'w', () => soundFX.playSlash());
  const minX = p.facing === 1 ? px - 24 : px - 205;
  const maxX = p.facing === 1 ? px + 205 : px + 24;
  const hits = hitEnemiesInBox(ctx, minX, maxX, p.y - 24, p.y + p.h + 16, Math.floor((stats.attack + ireliaPassiveAttackBonus(state.ireliaPassiveStacks)) * ireliaWStrikeRatio(heldSeconds)), 'W Vũ Điệu Thách Thức', 'physical', 'skill', { heavy: true, fixedRatio: true, ireliaMark: true, ireliaPassive: newIreliaPassiveCast() });
  recordIreliaWFinish(ctx, hits);
  state.ireliaWHold = undefined;
  spawnBurst(ctx, px + p.facing * 90, py, '#7dd3fc', 14, 150);
  ctx.emitHud();
}

function placeSecondIreliaE(ctx: GameEngineContext, first: IreliaEPlacement): void {
  const state = ctx.allyChampion;
  state.ireliaEPlacement = undefined;
  const p = ctx.player;
  state.ireliaECut = endIreliaE(first, p.x + p.w / 2, p.y + p.h * .44, p.facing, ctx.time + IRELIA_E_CUT_DELAY_SECONDS);
  state.ireliaECutDelay = IRELIA_E_CUT_DELAY_SECONDS;
  p.cdE = getEffectiveCd(ctx, ALLY_CHAMPION_COOLDOWNS.irelia.E);
  ctx.emitHud();
}

function tickIreliaECut(ctx: GameEngineContext, dt: number): void {
  const state = ctx.allyChampion;
  const cut = state.ireliaECut;
  if (state.ireliaECutDelay === undefined || !cut) return;
  state.ireliaECutDelay -= dt;
  if (state.ireliaECutDelay > 1e-8) return;
  state.ireliaECutDelay = undefined;
  cut.at = ctx.time;
  const {left,right,top,bottom} = ireliaELineBounds(cut);
  const {magicPower} = computeChampionStats(ctx.save.level,'irelia',ctx.save.ioniaGear,ctx.save.darkSealStacks);
  soundFX.playIonianCue('irelia','e',()=>soundFX.playBlockProjectile());
  hitEnemiesInBox(ctx,left,right,top,bottom,magicPower * IRELIA_E_MAGIC_RATIO,
    'E Bước Nhảy Hoàn Vũ','magic','skill',
    {heavy:true,stunSec:IRELIA_E_STUN_SECONDS,ireliaMark:true,filter: enemy => ireliaECutHits(cut, enemy),ireliaPassive:newIreliaPassiveCast()});
  ctx.emitHud();
}

export function updateAllyChampionCombat(ctx: GameEngineContext, dt: number, ireliaWHeld = false): void {
  const champ = ctx.getChampion();
  const state = ctx.allyChampion;
  if (champ === 'irelia') {
    tickIreliaPassive(state,dt);
    tickIreliaRLaunch(ctx, dt);
    if (state.ireliaECutDelay !== undefined) tickIreliaECut(ctx, dt);
    else if (state.ireliaEPlacement && (state.ireliaEPlacement.remaining -= dt) <= 1e-8) {
      const first = state.ireliaEPlacement;
      const overshoot = Math.max(0, -first.remaining);
      placeSecondIreliaE(ctx, first);
      if (overshoot > 0) tickIreliaECut(ctx, overshoot);
    }
  }
  const holdingW = state.ireliaWHold !== undefined;
  if (champ === 'irelia' && holdingW) {
    if (ctx.player.hp <= 0) {
      cancelIreliaW(ctx);
    } else if (ctx.duelKnockup > 0 || ctx.duelStunnedUntilLanding || (ctx.duelStunTimer ?? 0) > 0 || (ctx.duelRoot ?? 0) > 0) {
      cancelIreliaW(ctx, true);
    } else {
      const elapsed = (state.ireliaWHold ?? 0) + dt;
      if (!ireliaWHeld) releaseIreliaW(ctx, state.ireliaWHold);
      else if (elapsed >= IRELIA_W_MAX_HOLD - 1e-8) releaseIreliaW(ctx, IRELIA_W_MAX_HOLD);
      else {
        state.ireliaWHold = elapsed;
        state.actionTimer = IRELIA_W_MAX_HOLD - elapsed;
        ctx.player.vx = 0;
      }
    }
  } else if (state.actionTimer > 0) {
    state.actionTimer = Math.max(0, state.actionTimer - dt);
    if (state.actionTimer === 0) state.actionKind = 'none';
  }
  if (state.shenLandingTimer > 0) state.shenLandingTimer = Math.max(0, state.shenLandingTimer - dt);
  if (state.hurtAnimTimer > 0) state.hurtAnimTimer = Math.max(0, state.hurtAnimTimer - dt);
  if (state.shenDomeTimer > 0) state.shenDomeTimer = Math.max(0, state.shenDomeTimer - dt);
  if (state.moveBoostTimer > 0) state.moveBoostTimer = Math.max(0, state.moveBoostTimer - dt);
  if (state.beamEffect) {
    state.beamEffect.life -= dt;
    if (state.beamEffect.life <= 0) state.beamEffect = null;
  }
  if (state.ringEffect) {
    state.ringEffect.life -= dt;
    if (state.ringEffect.life <= 0) state.ringEffect = null;
  }

  if (champ === 'karma') {
    const overshoot = tickKarmaMantra(state, dt);
    if (overshoot !== null) {
      ctx.player.cdR = Math.max(0, getEffectiveCd(ctx, getAllyChampionCooldowns('karma', ctx.save.level).R) - overshoot);
      ctx.hudVitalDirty = true;
    }
  }

  const normalTether = state.karmaWTether;
  if (champ === 'karma' && normalTether) {
    const p = ctx.player;
    const target = ctx.enemies.find(e => e.uid === normalTether.uid && !e.dead &&
      (!e.bridgeSkirmish || ctx.bridgeAssist?.opened));
    const x = p.x + p.w / 2, y = p.y + p.h / 2;
    const ex = target ? target.x + target.w / 2 : x;
    const ey = target ? target.y + target.h * .45 : y;
    if (p.hp <= 0 || !target || Math.hypot(ex - x, target.y + target.h / 2 - y) > KARMA_TARGET_RANGE.w) {
      state.karmaWTether = null;
      state.beamEffect = null;
    } else {
      const blocked = karmaWireBlocked(ctx.windWalls, {x, y:y - 6}, {x:ex, y:ey}, true);
      const due = advanceKarmaW(normalTether, dt);
      const deal = (ratio: number, phase: string) => damageEnemy(
        ctx, target, normalTether.magicPower * ratio, normalTether.critical, false,
        `W Chuyên Tâm · ${phase}`, 'skill', 'magic',
        (dead) => handleEnemyDeath(ctx, dead), false, { allowRandomCrit: false, hitAudio: false },
      );
      for (let i = 0; !blocked && i < due && !target.dead; i++) {
        deal(KARMA_W_TICK_RATIO, 'Dây');
        if (!normalTether.refunded) {
          normalTether.refunded = true;
          refundKarmaMantraOnHit(ctx);
        }
      }
      if (target.dead) {
        state.karmaWTether = null;
        state.beamEffect = null;
      } else if (normalTether.remaining <= 1e-9) {
        state.karmaWTether = null;
        state.beamEffect = null;
        if (!blocked) {
          deal(KARMA_W_BURST_RATIO, 'Nổ');
          if (target.dead) return;
          stunEnemy(target, KARMA_W_STUN_SECONDS);
          if (!soundFX.playIonianImpact('karma', 'wHit')) soundFX.playBlockProjectile();
          ctx.hudVitalDirty = true;
        }
      } else {
        state.beamEffect = { x1: x, y1: y - 6, x2: ex, y2: ey, color: blocked ? '#708d85' : '#34d399', life: .45, maxLife: .45 };
      }
    }
  }

  const tether = state.karmaMantraTether;
  if (champ === 'karma' && tether) {
    const linked = getKarmaTetherTargets(ctx).filter(enemy => tether.uids.includes(enemy.uid));
    const p = ctx.player;
    if (!linked.length || p.hp <= 0) state.karmaMantraTether = null;
    else {
      const due = advanceKarmaW(tether, dt);
      const finished = tether.remaining <= 1e-9;
      if (finished) state.karmaMantraTether = null;
      const from = {x:p.x+p.w/2,y:p.y+p.h*.44};
      let burstHit = false;
      for (const enemy of linked) {
        if (enemy.dead) continue;
        const to = {x:enemy.x+enemy.w/2,y:enemy.y+enemy.h*.45};
        if (karmaWireBlocked(ctx.windWalls, from, to, true)) continue;
        const deal = (ratio: number, phase: string) => damageEnemy(
          ctx, enemy, tether.magicPower * ratio, tether.critical, false,
          `W Chuyên Tâm (Mantra) · ${phase}`, 'skill', 'magic',
          dead => handleEnemyDeath(ctx, dead), false, { allowRandomCrit: false, hitAudio: false },
        );
        for (let i = 0; i < due && !enemy.dead; i++) deal(KARMA_MANTRA_W_TICK_RATIO, 'Dây');
        if (finished && !enemy.dead) {
          deal(KARMA_MANTRA_W_BURST_RATIO, 'Nổ');
          if (!enemy.dead) stunEnemy(enemy, KARMA_MANTRA_W_STUN_SECONDS);
          burstHit = true;
        }
      }
      tether.uids = linked.filter(enemy => !enemy.dead).map(enemy => enemy.uid);
      if (!tether.uids.length) state.karmaMantraTether = null;
      if (burstHit && !soundFX.playIonianImpact('karma', 'wHit')) soundFX.playBlockProjectile();
    }
  }

  if (champ === 'shen') {
    const p = ctx.player;
    const allies = shenPlayerAllies(ctx);
    tickShenKit(state, p, ctx.time, dt, ctx.enemies.filter(e => isBasicTargetable(ctx,e)), enemy => {
      enemy.shenQSlowUntil = Math.max(enemy.shenQSlowUntil ?? 0, ctx.time + SHEN_Q_SLOW_SECONDS*botCrowdControlScale(enemy));
      return !!enemy.bot;
    }, allies.map(bridgeAllyBox));
    if (state.shenR) {
      const cast = state.shenR;
      const target = allies.find(a => a.id === cast.target);
      const solo = cast.soloRoll !== undefined;
      if ((!solo && !target) || p.hp <= 0 || ctx.duelKnockup > 0 || ctx.duelStunnedUntilLanding ||
          (ctx.duelStunTimer ?? 0) > 0 || (ctx.duelRoot ?? 0) > 0 ||
          (ctx.shenTaunt?.until ?? 0) > ctx.time) {
        state.shenR = undefined;
        state.actionTimer = 0;
        state.actionKind = 'none';
      } else if (ctx.time + 1e-8 >= cast.until) {
        state.shenR = undefined;
        if (solo) {
          const site = findShenSoloLandingFor(ctx,p,cast.soloRoll);
          if (!site) {
            p.cdR = 0;
            spawnFloatingText(ctx,p.x+p.w/2,p.y-22,'KHÔNG CÓ CHỖ ĐÁP AN TOÀN','#bfdbfe',.8,false,'status');
            ctx.emitHud();
          } else {
            p.x = site.x;
            p.y = site.footY - p.h;
            p.vx = p.vy = p.dashVx = p.dashingTimer = 0;
            p.dropThroughTimer = 0;
            p.onGround = true;
            state.shenBlade = { ...shenCenter(p), hits: new Set() };
            const {heal,shield} = shenSoloRecovery(p);
            p.hp = Math.min(p.maxHp,p.hp + heal);
            ctx.yone.shield = Math.max(ctx.yone.shield,shield);
            ctx.yone.shieldTimer = Math.max(ctx.yone.shieldTimer,2);
            if (heal > 0) spawnFloatingText(ctx,p.x+p.w/2,p.y-22,`+${heal} HP`,'#4ade80',.8);
            ctx.emitHud();
          }
        } else if (target) {
          Object.assign(p,safeSkillDestination(ctx,p,target.x-p.w/2-p.facing*24,target.y+target.h-p.h));
          p.vy = 0;
          p.onGround = false;
          state.shenBlade = { ...shenCenter(p), hits: new Set() };
          refreshShenPassive(state);
          triggerShenPassive(state, p.maxHp, (amount, seconds) => {
            ctx.yone.shield = Math.max(ctx.yone.shield, amount);
            ctx.yone.shieldTimer = Math.max(ctx.yone.shieldTimer, seconds);
          });
          ctx.emitHud();
        }
      }
    }
  }

  // Shen E shadow dash collision while dashing
  if (champ === 'shen' && state.actionKind === 'e' && ctx.player.dashingTimer > 0) {
    const p = ctx.player;
    const ap = computeChampionStats(ctx.save.level, 'shen', ctx.save.ioniaGear,ctx.save.darkSealStacks).magicPower;
    for (const e of ctx.enemies) {
      if (!isBasicTargetable(ctx,e) || state.dashHitIds.has(e.uid)) continue;
      if (e.x + e.w >= p.x - 10 && e.x <= p.x + p.w + 10 && e.y + e.h >= p.y - 10 && e.y <= p.y + p.h + 10) {
        state.dashHitIds.add(e.uid);
        const dealt = damageEnemy(ctx, e, shenEDamage(p.maxHp, ap), false, true, 'E Vô Ảnh Bộ', 'skill', 'magic', (dead) => handleEnemyDeath(ctx, dead));
        if (dealt > 0 && !state.shenERefunded) { state.shenERefunded = true; refundShenEnergy(p.resource); }
        if (e.bot) refreshShenPassive(state);
        if (!e.dead && !e.isDummy) {
          e.shenTauntMaxDuration = SHEN_E_TAUNT_SECONDS*botCrowdControlScale(e);
          e.shenTauntedUntil = ctx.time + e.shenTauntMaxDuration;
          ctx.hudVitalDirty=true;
          e.facing = e.x + e.w / 2 < p.x + p.w / 2 ? 1 : -1;
          // The active taunt label is drawn once above the enemy.
        }
      }
    }
  }
}

function shenPlayerAllies(ctx: GameEngineContext) {
  if (!ctx.bridgeAssist?.opened) return [];
  return Object.values(ctx.bridgeAssist.allies ?? {}).filter(a => a.id !== 'shen' && !a.defeated && a.hp > 0);
}
function bridgeAllyBox(a: {x:number;y:number;w:number;h:number}) {
  return {...a,x:a.x-a.w/2};
}
