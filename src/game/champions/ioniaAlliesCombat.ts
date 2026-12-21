import { aimMeleeBasicAttack, isBasicTargetable } from '../systems/meleeTargeting';
import { grantBridgeAllyShield } from '../systems/bridgeEncounter';
import { KARMA_BLAST_POWER } from './karmaMantraBlast';
import { healFromKarmaE, KARMA_E, KARMA_MANTRA_E_RADIUS, KARMA_MANTRA_E } from './karmaShield';
import { advanceKarmaW, KARMA_MANTRA_HOLD_SECONDS, KARMA_MANTRA_W_STUN_SECONDS, KARMA_W_BURST_RATIO, KARMA_W_LINK_SECONDS, KARMA_W_STUN_SECONDS, KARMA_W_TICK_RATIO, refundKarmaMantraOnHit, tickKarmaMantra, type KarmaWTimeline } from './karmaPassive';
import { KARMA_TARGET_RANGE, RANGED_BASIC_TURN_RATE, selectRangedBasicTarget } from '../systems/rangedBasicTarget';
import { soundFX } from '../audio';
import type { ChampionKind, CombatSkill, EnemyEntity } from '../types';
import { getChampionBasicAttackTime, getChampionQCooldown, KARMA_ICONS, REGIONS, SHEN_ICONS } from '../worldData';
import {
  addShake,
  computeChampionStats,
  damageEnemy,
  getChampionCritChance,
  knockupEnemy,
  spawnBurst,
  spawnFloatingText,
} from '../systems/combat';
import type { GameEngineContext } from '../systems/context';
import { handleEnemyDeath } from '../systems/quests';

export const KARMA_MANTRA_W_RADIUS = 360;
export const KARMA_MANTRA_W_DELAY = 0.75;

export const SHEN_Q_EMPOWER_STACKS = 3;

export type PlayableIonianAlly = 'karma' | 'shen' | 'irelia';

export interface AllyChampionState {
  actionTimer: number;
  actionDuration: number;
  actionKind: 'none' | 'basic' | 'q' | 'w' | 'e' | 'r';
  hurtAnimTimer: number;
  karmaMantra: boolean;
  karmaMantraTimer: number;
  karmaWTether: (KarmaWTimeline & { uid: number; magicPower: number; critical: boolean }) | null;
  karmaMantraTether: { uids: number[]; remaining: number } | null;
  shenEmpowerStacks: number;
  shenLandingTimer: number;
  shenRunDistance: number;
  shenDomeTimer: number;
  moveBoostTimer: number;
  ireliaDashTimer: number;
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
  state.shenEmpowerStacks = 0;
  state.shenLandingTimer = 0;
  state.shenRunDistance = 0;
  state.shenDomeTimer = 0;
  state.moveBoostTimer = 0;
  state.ireliaDashTimer = 0;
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
  irelia: { Q: 3.8, W: 6.5, E: 7.0, R: 12 },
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
        detail: 'Phóng cầu bám địch trong tầm; ưu tiên mục tiêu đã chọn. Khi trúng, nổ và gây sát thương phép quanh điểm chạm.',
        mantraDetail: 'Lần nổ đầu mạnh và rộng hơn. Sau 0,75 giây, nổ thêm một lần ngay tại điểm chạm; địch ra khỏi vòng sẽ né được.' },
      { key: 'W', name: 'Chuyên Tâm', label: 'Chuyên Tâm', icon: KARMA_ICONS.w,
        detail: 'Nối dây với một địch trong 1,75 giây, gây sát thương phép theo nhịp. Giữ đến hết để dây nổ và làm choáng 0,75 giây. Địch vượt ra ngoài vòng sẽ đứt dây.',
        mantraDetail: 'Nối dây với mọi địch trong vùng. Sau 0,75 giây, những địch còn giữ dây bị choáng 1,5 giây. Không gây sát thương hay hồi máu.' },
      { key: 'E', name: 'Linh Giáp', label: 'Linh Giáp', icon: KARMA_ICONS.e,
        detail: 'Chỉ tự tạo khiên bằng 10% máu tối đa trong 2,25 giây.',
        mantraDetail: `Karma và đồng minh trong vùng nhận khiên bằng 15% máu tối đa trong 2,25 giây và hồi 6% máu tối đa của từng người.` },
      { key: 'R', name: 'Kinh Mantra', label: 'Mantra', icon: KARMA_ICONS.r,
        detail: `Bấm R để tích một lượt Cường hóa trong ${KARMA_MANTRA_HOLD_SECONDS} giây. R bắt đầu hồi khi tung thành công Q/W/E cường hóa hoặc khi hết thời gian. Thiếu mục tiêu không làm mất lượt.` },
    ],
  },
  shen: {
    accent: '#818cf8',
    passiveDetail: 'Đấu sĩ Kiếm Hồn bền bỉ: Q cường hóa 3 đòn đánh phép, W dựng vòm chặn đạn và đòn đánh thường.',
    skills: [
      { key: 'Q', name: 'Công Kích Hoàng Hôn', label: 'Kiếm Hồn', icon: SHEN_ICONS.q, detail: 'Phát sóng phép quanh người và cường hóa 3 đòn đánh thường kế tiếp gây thêm sát thương phép.' },
      { key: 'W', name: 'Bảo Hộ Linh Hồn', label: 'Bảo Hộ', icon: SHEN_ICONS.w, detail: 'Dựng vòm linh hồn chặn đạn và đòn đánh thường của địch trong 2,6 giây kèm khiên.' },
      { key: 'E', name: 'Vô Ảnh Bộ', label: 'Vô Ảnh Bộ', icon: SHEN_ICONS.e, detail: 'Lướt mạnh xuyên mục tiêu phía trước, gây sát thương vật lý và hất tung kẻ địch trúng phải.' },
      { key: 'R', name: 'Nhất Thống', label: 'Nhất Thống', icon: SHEN_ICONS.r, detail: 'Nhận khiên khổng lồ trong 3,6 giây và phóng nổ linh lực AoE gây sát thương phép.' },
    ],
  },
  irelia: {
    accent: '#38bdf8',
    passiveDetail: 'Kiếm vũ cơ động: đánh dấu mục tiêu bằng E/R để đặt lại hồi chiêu Q (Đâm Kiếm) và hồi máu.',
    skills: [
      { key: 'Q', name: 'Đâm Kiếm', label: 'Đâm Kiếm', icon: '/assets/aistudio/image_a3e267bf.png', detail: 'Lao nhanh tới mục tiêu phía trước, gây sát thương vật lý và hồi 6% máu tối đa. Reset CD nếu hạ gục hoặc trúng mục tiêu bị đánh dấu.' },
      { key: 'W', name: 'Vũ Điệu Thách Thức', label: 'Thách Thức', icon: '/assets/aistudio/image_a3e267bf.png', detail: 'Nhận khiên giảm thương ngắn và chém ra làn sóng kiếm dài phía trước.' },
      { key: 'E', name: 'Bước Nhảy Hoàn Vũ', label: 'Hoàn Vũ', icon: '/assets/aistudio/image_a3e267bf.png', detail: 'Đôi lưỡi kiếm giao nhau gây sát thương phép, đánh dấu và khống chế kẻ địch.' },
      { key: 'R', name: 'Thanh Kiếm Tiên Phong', label: 'Tiên Phong', icon: '/assets/aistudio/image_a3e267bf.png', detail: 'Phóng loạt 5 lưỡi kiếm băng xuyên phá hình quạt, gây sát thương phép và đánh dấu toàn bộ mục tiêu.' },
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

function findNearestEnemyAhead(
  ctx: GameEngineContext,
  rangeX: number,
  rangeY = 120
): EnemyEntity | null {
  const p = ctx.player;
  const px = p.x + p.w / 2;
  const py = p.y + p.h / 2;
  let best: EnemyEntity | null = null;
  let bestDist = Infinity;

  for (const e of ctx.enemies) {
    if (e.dead) continue;
    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;
    const dx = (ex - px) * p.facing;
    if (dx < -48 || dx > rangeX) continue;
    if (Math.abs(ey - py) > rangeY) continue;
    const dist = Math.hypot(ex - px, ey - py);
    if (dist < bestDist) {
      bestDist = dist;
      best = e;
    }
  }
  return best;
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
  opts: { heavy?: boolean; knockup?: boolean; suspendSec?: number; markSec?: number } = {}
): EnemyEntity[] {
  const hit: EnemyEntity[] = [];
  for (const e of ctx.enemies) {
    if (e.dead) continue;
    const ex = e.x + e.w / 2;
    const ey = e.y + e.h / 2;
    if (Math.hypot(ex - centerX, ey - centerY) <= radius + Math.max(e.w, e.h) * 0.35) {
      hit.push(e);
      if (opts.markSec) e.markedByETimer = Math.max(e.markedByETimer, opts.markSec);
      damageEnemy(ctx, e, rawDamage, false, Boolean(opts.heavy), label, hitType, kind, (dead) => handleEnemyDeath(ctx, dead));
      if (!e.dead && opts.knockup) knockupEnemy(ctx, e);
      if (!e.dead && opts.suspendSec) {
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
  opts: { onlyUid?: number; heavy?: boolean; knockup?: boolean; suspendSec?: number; markSec?: number } = {}
): EnemyEntity[] {
  const hit: EnemyEntity[] = [];
  for (const e of ctx.enemies) {
    if (!isBasicTargetable(ctx, e) || (opts.onlyUid !== undefined && e.uid !== opts.onlyUid)) continue;
    if (e.x + e.w >= minX && e.x <= maxX && e.y + e.h >= minY && e.y <= maxY) {
      hit.push(e);
      if (opts.markSec) e.markedByETimer = Math.max(e.markedByETimer, opts.markSec);
      damageEnemy(ctx, e, rawDamage, false, Boolean(opts.heavy), label, hitType, kind, (dead) => handleEnemyDeath(ctx, dead));
      if (!e.dead && opts.knockup) knockupEnemy(ctx, e);
      if (!e.dead && opts.suspendSec) {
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
  if (p.basicAttackCooldown > 0 || p.hp <= 0) return;

  const target = selectRangedBasicTarget(champ, p, ctx.enemies, ctx.rangedBasicTargetUid, undefined, true);
  if (champ === 'karma' && !target) return;
  const onlyUid = champ !== 'karma' ? aimMeleeBasicAttack(ctx) : undefined;

  const stats = computeChampionStats(ctx.save.level, champ, ctx.save.ioniaGear);
  p.basicAttackCooldown = getChampionBasicAttackTime(champ, ctx.save.level);
  const basicDur = champ === 'karma' ? 0.5 : 0.3;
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
    const x = px + p.facing * 26;
    const y = py - 4;
    const angle = Math.atan2(target.y + target.h / 2 - y, target.x + target.w / 2 - x);
    ctx.projectiles.push({
      x, y,
      vx: Math.cos(angle) * 640,
      vy: Math.sin(angle) * 640,
      homing: { target: { kind: 'enemy', uid: target.uid }, turnRate: RANGED_BASIC_TURN_RATE },
      lockedTargetOnly: true,
      radius: 9,
      damage: stats.attack * 0.78,
      color: '#bbf7d0',
      glowColor: 'rgba(74, 222, 128, 0.75)',
      fromPlayer: true,
      life: 0.75,
      style: 'orb',
      isSkill: false,
      sourceName: 'Đánh thường',
      damageKind: 'magic',
      hitIds: new Set<number>(),
    });
    spawnBurst(ctx, px + p.facing * 24, py - 4, '#86efac', 5, 90);
    return;
  }

  if (champ === 'shen') {
    const empowered = state.shenEmpowerStacks > 0;
    soundFX.playIonianCue(champ, empowered ? 'empoweredBasic' : 'basic', () => soundFX.playSlash());
    if (empowered) state.shenEmpowerStacks -= 1;
    const minX = p.facing === 1 ? px - 14 : px - 92;
    const maxX = p.facing === 1 ? px + 92 : px + 14;
    const hits = hitEnemiesInBox(
      ctx, minX, maxX, p.y - 16, p.y + p.h + 10,
      (empowered ? stats.magicPower * 1.55 : stats.attack * 0.85),
      empowered ? 'Q Kiếm Hồn' : 'Đánh thường',
      empowered ? 'magic' : 'physical',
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
      spawnBurst(ctx, px + p.facing * 56, py, '#93c5fd', 10, 140);
    }
    return;
  }

  // Irelia
  soundFX.playIonianCue(champ, 'basic', () => soundFX.playSlash());
  const minX = p.facing === 1 ? px - 16 : px - 110;
  const maxX = p.facing === 1 ? px + 110 : px + 16;
  hitEnemiesInBox(
    ctx, minX, maxX, p.y - 18, p.y + p.h + 12,
    stats.attack * 0.88,
    'Đánh thường',
    'physical',
    'basic',
    { onlyUid }
  );
  ctx.slashArcs.push({
    x: px + p.facing * 32,
    y: py,
    facing: p.facing,
    angle: (Math.random() - 0.5) * 0.5,
    radius: 56,
    life: 0.18,
    maxLife: 0.18,
    color: '#7dd3fc',
    kind: 'e_dash',
  });
}

export function tryCastAllyChampionSkill(ctx: GameEngineContext, skill: CombatSkill): void {
  const champ = ctx.getChampion();
  if (!isPlayableIonianAlly(champ)) return;
  const p = ctx.player;
  const state = ctx.allyChampion;
  if (p.hp <= 0) return;

  const stats = computeChampionStats(ctx.save.level, champ, ctx.save.ioniaGear);
  const px = p.x + p.w / 2;
  const py = p.y + p.h * 0.44;
  const cds = getAllyChampionCooldowns(champ, ctx.save.level);

  if (skill === 'Q' && p.cdQ > 0) return;
  if (skill === 'W' && p.cdW > 0) return;
  if (skill === 'E' && p.cdE > 0) return;
  if (skill === 'R' && p.cdR > 0) return;

  // --- KARMA ---
  if (champ === 'karma') {
    if (skill === 'R') {
      if (state.karmaMantra) return;
      state.karmaMantra = true;
      state.karmaMantraTimer = KARMA_MANTRA_HOLD_SECONDS;
      state.actionTimer = 0.56;
      state.actionDuration = 0.56;
      state.actionKind = 'r';
      soundFX.playIonianCue(champ, 'r', () => soundFX.playLevelUp());
      state.ringEffect = { x: px, y: py, radius: 18, maxRadius: 112, color: '#4ade80', life: 0.45, maxLife: 0.45 };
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
      if (!target) return;
      p.facing = target.x + target.w / 2 < px ? -1 : 1;
      const x = px + p.facing * 26;
      const y = py - 4;
      const angle = Math.atan2(target.y + target.h / 2 - y, target.x + target.w / 2 - x);
      const speed = mantra ? 580 : 620;
      consumeMantra();
      p.cdQ = getEffectiveCd(ctx, cds.Q);
      state.actionTimer = 0.6;
      state.actionDuration = 0.6;
      state.actionKind = 'q';
      soundFX.playIonianCue(champ, mantra ? 'mantraQ' : 'q', () => soundFX.playSlash());
      ctx.projectiles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        homing: { target: { kind: 'enemy', uid: target.uid }, turnRate: RANGED_BASIC_TURN_RATE },
        lockedTargetOnly: true,
        radius: mantra ? 20 : 13,
        damage: stats.magicPower * (mantra ? 2.1 : 1.3),
        color: mantra ? '#d9f99d' : '#86efac',
        glowColor: mantra ? 'rgba(74, 222, 128, 0.95)' : 'rgba(52, 211, 153, 0.8)',
        fromPlayer: true,
        life: 0.9,
        style: 'orb',
        isSkill: true,
        sourceName: mantra ? 'Q Nội Hỏa (Mantra)' : 'Q Nội Hỏa',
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
        consumeMantra();
        state.karmaMantraTether = { uids, remaining: KARMA_MANTRA_W_DELAY };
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
      consumeMantra();
      p.cdE = getEffectiveCd(ctx, cds.E);
      state.actionTimer = 0.52;
      state.actionDuration = 0.52;
      state.actionKind = 'e';
      const effect = mantra ? KARMA_MANTRA_E : KARMA_E;
      const shieldAmt = Math.round(p.maxHp * effect.shieldRatio);
      ctx.yone.shield = Math.max(ctx.yone.shield, shieldAmt);
      ctx.yone.shieldTimer = Math.max(ctx.yone.shieldTimer, effect.shieldSeconds);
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
          grantBridgeAllyShield(ally, amount, effect.shieldSeconds, ctx.time);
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
    if (skill === 'Q') {
      p.cdQ = getEffectiveCd(ctx, cds.Q);
      state.shenEmpowerStacks = SHEN_Q_EMPOWER_STACKS;
      p.basicAttackCooldown = Math.min(p.basicAttackCooldown, 0.08);
      state.actionTimer = state.actionDuration = 0.36;
      state.actionKind = 'q';
      soundFX.playIonianCue(champ, 'q', () => soundFX.playSlash());
      state.ringEffect = { x: px, y: py, radius: 18, maxRadius: 118, color: '#818cf8', life: 0.35, maxLife: 0.35 };
      hitEnemiesInRadius(ctx, px, py, 118, stats.magicPower * 0.85, 'Q Công Kích Hoàng Hôn', 'magic', 'skill');
      spawnFloatingText(ctx, px, p.y - 22, 'KIẾM HỒN x3', '#a5b4fc', 0.9, false, 'status');
      ctx.emitHud();
      return;
    }

    if (skill === 'W') {
      p.cdW = getEffectiveCd(ctx, cds.W);
      state.shenDomeTimer = 2.6;
      const shieldAmt = Math.round(p.maxHp * 0.16);
      ctx.yone.shield = Math.max(ctx.yone.shield, shieldAmt);
      ctx.yone.shieldTimer = Math.max(ctx.yone.shieldTimer, 2.6);
      state.actionTimer = state.actionDuration = 0.38;
      state.actionKind = 'w';
      soundFX.playIonianCue(champ, 'w', () => soundFX.playBlockProjectile());
      spawnBurst(ctx, px, py, '#93c5fd', 14, 130);
      spawnFloatingText(ctx, px, p.y - 22, 'BẢO HỘ LINH HỒN', '#93c5fd', 0.9, false, 'status');
      ctx.emitHud();
      return;
    }

    if (skill === 'E') {
      p.cdE = getEffectiveCd(ctx, cds.E);
      state.actionTimer = state.actionDuration = 0.38;
      state.actionKind = 'e';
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
      p.cdR = getEffectiveCd(ctx, cds.R);
      const shieldAmt = Math.round(p.maxHp * 0.32);
      ctx.yone.shield = Math.max(ctx.yone.shield, shieldAmt);
      ctx.yone.shieldTimer = Math.max(ctx.yone.shieldTimer, 3.6);
      state.actionTimer = state.actionDuration = 0.55;
      state.actionKind = 'r';
      soundFX.playIonianCue(champ, 'r', () => soundFX.playLevelUp());
      addShake(ctx, 6.5, 0.2);
      state.ringEffect = { x: px, y: py, radius: 26, maxRadius: 215, color: '#60a5fa', life: 0.55, maxLife: 0.55 };
      hitEnemiesInRadius(ctx, px, py, 215, stats.magicPower * 1.65, 'R Nhất Thống', 'magic', 'skill', { heavy: true, knockup: true });
      spawnBurst(ctx, px, py, '#93c5fd', 24, 210);
      spawnFloatingText(ctx, px, p.y - 26, `NHẤT THỐNG +${shieldAmt}`, '#bfdbfe', 1.0, false, 'status');
      ctx.emitHud();
      return;
    }
  }

  // --- IRELIA ---
  if (champ === 'irelia') {
    if (skill === 'Q') {
      const target = findNearestEnemyAhead(ctx, 310, 140);
      const startX = px;
      const destX = target
        ? Math.max(30, Math.min(REGIONS[ctx.save.currentRegion].width - 30 - p.w, target.x + target.w / 2 - p.w / 2 + p.facing * 18))
        : Math.max(30, Math.min(REGIONS[ctx.save.currentRegion].width - 30 - p.w, p.x + p.facing * 180));
      p.x = destX;
      state.actionTimer = 0.3;
      state.actionKind = 'q';
      soundFX.playIonianCue(champ, 'q', () => soundFX.playDash());
      ctx.slashArcs.push({
        x: (startX + p.x + p.w / 2) / 2,
        y: py,
        facing: p.facing,
        angle: 0,
        radius: Math.max(54, Math.abs(destX + p.w / 2 - startX) * 0.5),
        life: 0.22,
        maxLife: 0.22,
        color: '#38bdf8',
        kind: 'q_thrust',
      });
      let resetCd = false;
      if (target) {
        const wasMarked = target.markedByETimer > 0;
        damageEnemy(ctx, target, stats.attack * 1.3, wasMarked, true, 'Q Đâm Kiếm', 'skill', 'physical', (dead) => handleEnemyDeath(ctx, dead));
        if (wasMarked || target.dead) {
          target.markedByETimer = 0;
          resetCd = true;
        }
        const heal = Math.round(p.maxHp * 0.06);
        p.hp = Math.min(p.maxHp, p.hp + heal);
        spawnFloatingText(ctx, p.x + p.w / 2, p.y - 16, `+${heal} HP`, '#7dd3fc', 0.8);
        spawnBurst(ctx, target.x + target.w / 2, target.y + target.h / 2, '#7dd3fc', 12, 160);
      }
      p.cdQ = resetCd ? 0 : getEffectiveCd(ctx, cds.Q);
      if (resetCd) spawnFloatingText(ctx, p.x + p.w / 2, p.y - 32, 'ĐẶT LẠI Q!', '#38bdf8', 0.9, false, 'status');
      ctx.emitHud();
      return;
    }

    if (skill === 'W') {
      p.cdW = getEffectiveCd(ctx, cds.W);
      state.actionTimer = 0.42;
      state.actionKind = 'w';
      const shieldAmt = Math.round(p.maxHp * 0.14);
      ctx.yone.shield = Math.max(ctx.yone.shield, shieldAmt);
      ctx.yone.shieldTimer = Math.max(ctx.yone.shieldTimer, 1.2);
      soundFX.playIonianCue(champ, 'w', () => soundFX.playSlash());
      const minX = p.facing === 1 ? px - 24 : px - 205;
      const maxX = p.facing === 1 ? px + 205 : px + 24;
      hitEnemiesInBox(ctx, minX, maxX, p.y - 24, p.y + p.h + 16, stats.attack * 1.2, 'W Vũ Điệu Thách Thức', 'physical', 'skill', { heavy: true });
      ctx.slashArcs.push({
        x: px + p.facing * 92,
        y: py,
        facing: p.facing,
        angle: 0,
        radius: 108,
        life: 0.28,
        maxLife: 0.28,
        color: '#bae6fd',
        kind: 'q_thrust',
      });
      spawnBurst(ctx, px + p.facing * 90, py, '#7dd3fc', 14, 150);
      ctx.emitHud();
      return;
    }

    if (skill === 'E') {
      p.cdE = getEffectiveCd(ctx, cds.E);
      state.actionTimer = 0.42;
      state.actionKind = 'e';
      soundFX.playIonianCue(champ, 'e', () => soundFX.playBlockProjectile());
      const centerX = px + p.facing * 155;
      state.beamEffect = {
        x1: centerX - 95,
        y1: py - 24,
        x2: centerX + 95,
        y2: py + 18,
        color: '#38bdf8',
        life: 0.4,
        maxLife: 0.4,
      };
      hitEnemiesInBox(
        ctx, centerX - 110, centerX + 110, p.y - 38, p.y + p.h + 24,
        stats.magicPower * 1.15, 'E Bước Nhảy Hoàn Vũ', 'magic', 'skill',
        { heavy: true, suspendSec: 0.85, markSec: 3.0 }
      );
      spawnBurst(ctx, centerX, py, '#38bdf8', 16, 170);
      ctx.emitHud();
      return;
    }

    if (skill === 'R') {
      p.cdR = getEffectiveCd(ctx, cds.R);
      state.actionTimer = 0.5;
      state.actionKind = 'r';
      soundFX.playIonianCue(champ, 'r', () => soundFX.playLevelUp());
      addShake(ctx, 6, 0.16);
      const angles = [-0.26, -0.13, 0, 0.13, 0.26];
      for (const ang of angles) {
        const speed = 740;
        ctx.projectiles.push({
          x: px + p.facing * 24,
          y: py,
          vx: Math.cos(ang) * speed * p.facing,
          vy: Math.sin(ang) * speed,
          radius: 11,
          damage: stats.attack * 0.95,
          color: '#e0f2fe',
          glowColor: 'rgba(56, 189, 248, 0.9)',
          fromPlayer: true,
          life: 0.72,
          style: 'arrow',
          isSkill: true,
          sourceName: 'R Thanh Kiếm Tiên Phong',
          damageKind: 'magic',
          piercing: true,
          markOnHit: true,
          hitIds: new Set<number>(),
        });
      }
      spawnBurst(ctx, px + p.facing * 26, py, '#7dd3fc', 20, 190);
      spawnFloatingText(ctx, px, p.y - 26, 'THANH KIẾM TIÊN PHONG!', '#bae6fd', 0.95, false, 'status');
      ctx.emitHud();
    }
  }
}

function getKarmaTetherTargets(ctx: GameEngineContext): EnemyEntity[] {
  const p = ctx.player;
  return ctx.enemies.filter(e => !e.dead && (!e.bridgeSkirmish || ctx.bridgeAssist?.opened) &&
    Math.hypot(e.x + e.w / 2 - (p.x + p.w / 2), e.y + e.h / 2 - (p.y + p.h / 2)) <= KARMA_MANTRA_W_RADIUS);
}

function stunKarmaWTarget(target: EnemyEntity, seconds: number): void {
  target.stunTimer = Math.max(target.stunTimer ?? 0, seconds);
  target.vx = 0;
  if (target.aiState === 'windup') { target.aiState = 'patrol'; target.aiTimer = 0; }
}

export function updateAllyChampionCombat(ctx: GameEngineContext, dt: number): void {
  const champ = ctx.getChampion();
  const state = ctx.allyChampion;
  if (state.actionTimer > 0) {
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
      const previousTicks = normalTether.ticks;
      const due = advanceKarmaW(normalTether, dt);
      const deal = (ratio: number, phase: string) => damageEnemy(
        ctx, target, normalTether.magicPower * ratio, normalTether.critical, false,
        `W Chuyên Tâm · ${phase}`, 'skill', 'magic',
        (dead) => handleEnemyDeath(ctx, dead), false, { allowRandomCrit: false, hitAudio: false },
      );
      for (let i = 0; i < due && !target.dead; i++) {
        deal(KARMA_W_TICK_RATIO, 'Dây');
        if (previousTicks === 0 && i === 0) refundKarmaMantraOnHit(ctx);
      }
      if (target.dead) {
        state.karmaWTether = null;
        state.beamEffect = null;
      } else if (normalTether.remaining <= 1e-9) {
        state.karmaWTether = null;
        state.beamEffect = null;
        deal(KARMA_W_BURST_RATIO, 'Nổ');
        if (target.dead) return;
        stunKarmaWTarget(target, KARMA_W_STUN_SECONDS);
        if (!soundFX.playIonianImpact('karma', 'wHit')) soundFX.playBlockProjectile();
        ctx.hudVitalDirty = true;
      } else {
        state.beamEffect = { x1: x, y1: y - 6, x2: ex, y2: ey, color: '#34d399', life: .45, maxLife: .45 };
      }
    }
  }

  const tether = state.karmaMantraTether;
  if (champ === 'karma' && tether) {
    const linked = getKarmaTetherTargets(ctx).filter(enemy => tether.uids.includes(enemy.uid));
    tether.uids = linked.map(enemy => enemy.uid);
    tether.remaining -= dt;
    if (linked.length === 0 || ctx.player.hp <= 0) state.karmaMantraTether = null;
    else if (tether.remaining <= 1e-9) {
      state.karmaMantraTether = null;
      for (const enemy of linked) {
        stunKarmaWTarget(enemy, KARMA_MANTRA_W_STUN_SECONDS);
      }
      if (!soundFX.playIonianImpact('karma', 'wHit')) soundFX.playBlockProjectile();
    }
  }

  // Shen E shadow dash collision while dashing
  if (champ === 'shen' && state.actionKind === 'e' && ctx.player.dashingTimer > 0) {
    const p = ctx.player;
    const stats = computeChampionStats(ctx.save.level, 'shen', ctx.save.ioniaGear);
    for (const e of ctx.enemies) {
      if (e.dead || state.dashHitIds.has(e.uid)) continue;
      if (e.x + e.w >= p.x - 10 && e.x <= p.x + p.w + 10 && e.y + e.h >= p.y - 10 && e.y <= p.y + p.h + 10) {
        state.dashHitIds.add(e.uid);
        damageEnemy(ctx, e, stats.attack * 1.15, false, true, 'E Vô Ảnh Bộ', 'skill', 'physical', (dead) => handleEnemyDeath(ctx, dead));
        if (!e.dead) {
          knockupEnemy(ctx, e);
          spawnFloatingText(ctx, e.x + e.w / 2, e.y - 30, 'KHIÊU KHÍCH!', '#a5b4fc', 0.85, false, 'status');
        }
      }
    }
  }
}
