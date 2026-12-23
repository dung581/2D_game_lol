import {botGearDefense,botGearShield,botHelmetHit,botResolvedHit,botSkillDamageScale} from './devBotGear';
import { helmetDefense, recordHelmetHit } from './doranHelmet';
import {isYoneBotUntargetable,isYonePlayerUntargetable} from '../yone';
import { YASUO_FLOW_SHIELD_RATIO, YASUO_FLOW_SHIELD_WINDOW } from './yasuoFlow';
import { bridgeCinematicLocked, bridgePhaseHpFloor } from './bridgeBossPhases';
import { shenRefugeProtects } from '../champions/shenKit';
import { isChampionTarget } from './targetKind';
import { recordIreliaPassiveHit, type IreliaPassiveCast } from '../champions/ireliaPassive';
import { ireliaWGuardMultiplier } from '../champions/ireliaWBalance';
import { ionianImpactCue, isIonianAudioChampion, type IonianAudioChampion, type IonianImpactCue } from '../ionianGameAudio';
import { yasuoImpactCue } from '../yasuoGameAudio';
import { ATAKHAN_LEGACY_KIND } from './atakhanStory';
import { SHEN_HURT_DURATION } from './shenSprites';
import { soundFX } from '../audio';
import type { ChampionKind, DamageKind, DevDamageLogEntry, EnemyEntity, PlayerSaveData, PhysicalMagicDamageSplit } from '../types';
import {
  CHAMPION_BASE_STATS,
  CHAMPION_NAMES,
  Q3_MIN_COOLDOWN,
  getChampionQCooldown,
} from '../worldData';
import {bootOmnivamp,bootSkillDamageScale} from './bootEffects';
import { ioniaGearBonus, getDoranShieldReduction, getOmnivampHeal, DORAN_RING_RESTORE, DORAN_RING_INTERVAL, isIoniaGearEquipped, loseDarkSealStacks } from './ioniaGear';
import { changeResource } from './combatResource';
import { resetAllyChampionState } from '../champions/ioniaAlliesCombat';
import type { GameEngineContext } from './context';

export const CRITICAL_DAMAGE_MULTIPLIER = 1.3;

export function getChampionCritChance(level: number): number {
  return Math.min(1, 0.05 + (Math.max(1, level) - 1) * 0.0025);
}

export const Q3_KNOCKUP_SPEED = 320;
export const Q3_STUN_DURATION = 0.75;
export const DAMAGE_COLORS: Record<DamageKind, string> = {
  physical: '#ffffff',
  magic: '#5ab9ff',
  crit: '#ff643c',
  true: '#e9e3ff',
};

export interface ChampionComputedStats {
  maxHp: number;
  attack: number;
  magicPower: number;
  armor: number;
  magicResist: number;
  maxCdQ: number;
  omnivamp: number;
}

export function computeChampionStats(level: number, champion: ChampionKind, gear?: PlayerSaveData['ioniaGear'], darkSealStacks=0): ChampionComputedStats {
  const safeLevel = Math.max(1, level);
  const delta = safeLevel - 1;
  const bonus = ioniaGearBonus(gear,darkSealStacks);
  return {
    maxHp: Math.round(CHAMPION_BASE_STATS.hp + delta * CHAMPION_BASE_STATS.hpPerLevel) + bonus.maxHp,
    attack: Math.round(CHAMPION_BASE_STATS.attack + delta * CHAMPION_BASE_STATS.attackPerLevel) + bonus.attack,
    magicPower: Math.round(CHAMPION_BASE_STATS.magicPower + delta * CHAMPION_BASE_STATS.magicPowerPerLevel) + bonus.magicPower,
    armor: computePlayerDefense(safeLevel, 'physical', champion) + bonus.defense,
    magicResist: computePlayerDefense(safeLevel, 'magic', champion) + bonus.defense,
    omnivamp: bonus.omnivamp,
    maxCdQ: Math.max(Q3_MIN_COOLDOWN, getChampionQCooldown(champion, safeLevel)),
  };
}

export function computePlayerDefense(level: number, kind: DamageKind = 'physical', champion: ChampionKind = 'yasuo'): number {
  if (kind === 'true') return 0;
  const safeLevel = Math.max(1, level);
  // Karma is the current ranged mage on the playable roster. Her range
  // trades off against both base resistance and resistance growth.
  if (champion === 'karma') return Math.round(16 + (safeLevel - 1) * 0.75);
  const magic = kind === 'magic';
  const base = magic ? CHAMPION_BASE_STATS.magicResist : CHAMPION_BASE_STATS.armor;
  const perLevel = magic ? CHAMPION_BASE_STATS.magicResistPerLevel : CHAMPION_BASE_STATS.armorPerLevel;
  return base + (safeLevel - 1) * perLevel;
}

export interface OutgoingDamageInput {
  rawDamage: number;
  forceCrit: boolean;
  hitType: 'basic' | 'skill' | 'echo';
  kind?: DamageKind;
  armorPenActive: boolean;
  attackerLevel?: number;
  allowRandomCrit?: boolean;
  splitPhysicalMagic?: boolean;
  randomValue?: number;
  bot?: {
    champion: ChampionKind;
    level: number;
    passiveCd: number;
    shield: number;
    shieldTimer?: number;
    maxHp?: number;
    ireliaWHolding?: boolean;
    gearDefense?:number;
    doranShield?:boolean;
    currentHp?:number;
  };
  bypassShield?: boolean;
}

export interface OutgoingDamageResult {
  finalDamage: number;
  isCrit: boolean;
  damageSplit?: PhysicalMagicDamageSplit;
  shieldAbsorbed: number;
  note: string;
}

export function computeOutgoingDamage(input: OutgoingDamageInput): OutgoingDamageResult {
  const {
    rawDamage,
    forceCrit,
    hitType,
    kind = 'physical',
    armorPenActive,
    attackerLevel = 1,
    allowRandomCrit = true,
    splitPhysicalMagic = false,
    randomValue,
    bot,
    bypassShield = false,
  } = input;

  const critChance = armorPenActive ? 0.5 : getChampionCritChance(attackerLevel);
  const critRoll = allowRandomCrit ? (randomValue ?? Math.random()) : 1;
  const isCrit = kind !== 'true' && (forceCrit || (allowRandomCrit && hitType !== 'echo' && critRoll < critChance));
  let incoming = Math.round(rawDamage * (isCrit ? CRITICAL_DAMAGE_MULTIPLIER : 1) * (armorPenActive && kind !== 'true' ? 1.2 : 1));

  if (bot && kind !== 'true') {
    // Mixed R keeps the same one-hit magic mitigation budget as the old R.
    const resistanceKind = splitPhysicalMagic ? 'magic' : kind;
    const botResistance = computePlayerDefense(bot.level, resistanceKind, bot.champion)+(bot.gearDefense??0);
    incoming = Math.max(1, Math.round(incoming - botResistance * 0.55));
  }

  if (bot?.champion === 'irelia' && bot.ireliaWHolding && !(hitType === 'echo' && bypassShield)) {
    incoming = Math.round(incoming * ireliaWGuardMultiplier(hitType === 'echo' ? 'true' : kind));
  }

  if(bot?.doranShield&&!(hitType==='echo'&&bypassShield))incoming=Math.max(0,incoming-getDoranShieldReduction(incoming,bot.currentHp??0,bot.maxHp??0,kind==='true'));
  const shieldAbsorbed = bypassShield ? 0 : Math.min(incoming, bot?.shield ?? 0);
  const finalDamage = incoming - shieldAbsorbed;
  // Split only after resistance, rounding and the single shield resolution.
  const damageSplit = splitPhysicalMagic
    ? { physical: Math.ceil(finalDamage / 2), magic: Math.floor(finalDamage / 2) }
    : undefined;

  return {
    finalDamage,
    isCrit,
    ...(damageSplit ? { damageSplit } : {}),
    shieldAbsorbed,
    note: shieldAbsorbed > 0 ? `Khiên chặn ${shieldAbsorbed}` : isCrit ? 'Chí mạng' : 'Thường',
  };
}

export interface IncomingDamageInput {
  rawAtk: number;
  hitType: 'basic' | 'skill';
  mode?: 'normal' | 'echo' | 'execute';
  kind?: DamageKind;
  defense: number;
  champion: ChampionKind;
  passiveCd: number;
  yoneShield: number;
  shieldTimer?: number;
  maxHp?: number;
  ireliaWHolding?: boolean;
  doranShield?: boolean;
  currentHp?: number;
  bridgeShield?: number;
}

export interface IncomingDamageResult {
  mitigated: number;
  finalDamage: number;
  shieldAbsorbed: number;
  note: string;
  bridgeShieldAbsorbed?: number;
}

export function computeIncomingDamage(input: IncomingDamageInput): IncomingDamageResult {
  const {
    rawAtk,
    mode = 'normal',
    kind = 'physical',
    defense,
    champion,
    yoneShield,
    ireliaWHolding = false,
  } = input;

  let mitigated = mode === 'normal' && kind !== 'true'
    ? Math.max(4, Math.round(rawAtk - defense * 0.55))
    : Math.round(rawAtk);
  if (champion === 'irelia' && ireliaWHolding && mode !== 'execute') {
    mitigated = Math.round(mitigated * ireliaWGuardMultiplier(mode === 'echo' ? 'true' : kind));
  }

  let remaining = mitigated;
  let note = mode === 'execute' ? 'Kết liễu' : kind === 'crit' ? 'Chí mạng' : 'Trúng trực tiếp';
  let shieldAbsorbed = 0;
  let bridgeShieldAbsorbed = 0;
  const doranReduction = input.doranShield && mode !== 'execute'
    ? getDoranShieldReduction(remaining,input.currentHp ?? input.maxHp ?? 0,input.maxHp ?? 0,kind==='true'||mode==='echo')
    : 0;
  if (doranReduction > 0) {
    remaining -= doranReduction;
    note = `Khiên Doran -${doranReduction}`;
  }
  if (mode !== 'execute' && (input.bridgeShield ?? 0) > 0) {
    bridgeShieldAbsorbed = Math.min(remaining,input.bridgeShield!);
    remaining -= bridgeShieldAbsorbed;
  }
  const activeShield = yoneShield;
  if (mode !== 'execute' && activeShield > 0) {
    shieldAbsorbed = Math.min(remaining, activeShield);
    remaining -= shieldAbsorbed;
    note = doranReduction ? `${note} · Khiên -${shieldAbsorbed}` : `Khiên -${shieldAbsorbed}`;
  }

  return {
    mitigated,
    finalDamage: remaining,
    shieldAbsorbed,
    note,
    ...(bridgeShieldAbsorbed>0 ? {bridgeShieldAbsorbed} : {}),
  };
}

export function tickChampionShield(
  shield: number, shieldTimer: number, passiveCd: number, dt: number,
  yasuoCooldown: number,
  preparedYasuoMaxHp?: number
): { shield: number; shieldTimer: number; passiveCd: number } {
  if (shieldTimer > 0) {
    if (shieldTimer > dt + 1e-9) return { shield, shieldTimer: shieldTimer - dt, passiveCd };
    // An unused R shield loses only the temporary bonus, not the prepared Flow.
    if (shield > 0 && preparedYasuoMaxHp !== undefined) return { shield: Math.max(1,Math.round(preparedYasuoMaxHp*YASUO_FLOW_SHIELD_RATIO)), shieldTimer: 0, passiveCd: 0 };
    return { shield: 0, shieldTimer: 0, passiveCd: Math.max(0, yasuoCooldown - Math.max(0, dt - shieldTimer)) };
  }
  return { shield, shieldTimer, passiveCd: Math.max(0, passiveCd - dt) };
}

export function pushDevLog(ctx: GameEngineContext, entry: Omit<DevDamageLogEntry, 'id' | 'timeSec'>): void {
  if (!ctx.dev.isDevMode) return;
  ctx.dev.damageLogs.unshift({
    ...entry,
    id: ctx.dev.logUid++,
    timeSec: Number(ctx.time.toFixed(1)),
  });
  if (ctx.dev.damageLogs.length > 8) {
    ctx.dev.damageLogs.length = 8;
  }
}

export function addShake(ctx: GameEngineContext, intensity: number, duration: number): void {
  ctx.shakeIntensity = Math.max(ctx.shakeIntensity, intensity);
  ctx.shakeTimer = Math.max(ctx.shakeTimer, duration);
}

export function spawnBurst(ctx: GameEngineContext, x: number, y: number, color: string, count: number, speed: number): void {
  const visualOffsetY=ctx.effectOffsetAt?.(x,y)??0;
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = speed * (0.35 + Math.random() * 0.65);
    const maxLife = 0.28 + Math.random() * 0.25;
    ctx.particles.push({
      x,
      y,
      visualOffsetY,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      size: 2.2 + Math.random() * 2.8,
      color,
      alpha: 0.9,
      life: maxLife,
      maxLife,
      gravity: 280,
    });
  }
}

export function spawnFloatingText(
  ctx: GameEngineContext,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1,
  critical = false,
  category: 'damage' | 'status' | 'info' = 'info'
): void {
  ctx.floatingTexts.push({
    x,
    y,
    visualOffsetY:ctx.effectOffsetAt?.(x,y)??0,
    vy: -52,
    text,
    color,
    scale,
    critical,
    category,
    life: 0.85,
    maxLife: 0.85,
  });
}

export function spawnDamageText(
  ctx: GameEngineContext,
  x: number,
  y: number,
  amount: number,
  kind: DamageKind,
  taken = false,
  critical = kind === 'crit'
): void {
  const scale = Math.min(1.95, 0.78 + Math.sqrt(amount) * 0.065);
  spawnFloatingText(ctx, x, y, `${taken ? '-' : ''}${amount}`, DAMAGE_COLORS[kind], scale, critical, 'damage');
}

export function knockupEnemy(ctx: GameEngineContext, e: EnemyEntity): void {
  if (e.dead || e.suspendedTimer > 0 || isYoneBotUntargetable(e)) return;

  e.knockedUpAt = ctx.time;
  e.airborneTimer = Math.max(e.airborneTimer, Q3_STUN_DURATION);
  e.vx = 0;
  // On its support Atakhan's smoke tail stays anchored. The knock-up
  // window still counts for interruption and Yasuo's follow-up.
  if (e.kind === ATAKHAN_LEGACY_KIND && e.onGround) e.vy = 0;
  else {
    e.vy = -Q3_KNOCKUP_SPEED;
    e.onGround = false;
  }
  e.aiState = 'patrol';
  e.aiTimer = 0;

  if (e.isDummy) {
    e.hitFlashTimer = 0.46;
  }
}

export function knockupDuelPlayer(ctx: GameEngineContext): void {
  const p = ctx.player;
  const unstoppable = ctx.getChampion() === 'yone' && (ctx.yone.action?.kind === 'r' || ctx.yone.action?.kind === 'eBack');
  if (p.hp <= 0 || unstoppable) return;
  ctx.yone.action = null;
  p.dashingTimer = p.attackAnimTimer = p.wAnimTimer = 0;
  p.onGround = false;
  p.vx = 0;
  p.vy = -Q3_KNOCKUP_SPEED;
  ctx.duelKnockup = Math.max(ctx.duelKnockup, Q3_STUN_DURATION);
  spawnFloatingText(ctx, p.x + p.w / 2, p.y - 44, 'HẤT TUNG!', '#a5f3fc', 0.92, false, 'status');
}

/** Percentage-health skills must use the finite practice HP pool, not the dummy's immortal sentinel. */
export function combatTargetMaxHp(target: Pick<EnemyEntity,'isDummy'|'maxHp'|'dummyHealth'>): number {
  const hp = target.isDummy ? target.dummyHealth?.maxHp ?? target.maxHp : target.maxHp;
  return Number.isFinite(hp) ? Math.max(0,hp) : 0;
}

export function damageEnemy(
  ctx: GameEngineContext,
  e: EnemyEntity,
  rawDamage: number,
  forceCrit: boolean,
  heavyImpact: boolean,
  skillLabel = 'Đánh',
  hitType: 'basic' | 'skill' | 'echo' = 'skill',
  kind: DamageKind = 'physical',
  onDeath?: (enemy: EnemyEntity) => void,
  bypassShield = false,
  { allowRandomCrit = true, splitPhysicalMagic = false, hitAudio = true, applyArmorPenBonus = true, ireliaPassive }:
    { allowRandomCrit?: boolean; splitPhysicalMagic?: boolean; hitAudio?: boolean; applyArmorPenBonus?: boolean; ireliaPassive?: IreliaPassiveCast | 'basic' } = {}
): number {
  // Reject invalid damage rather than contaminating stats, health, or damage text.
  if (!Number.isFinite(rawDamage) || isYoneBotUntargetable(e)) return 0;
  if (e.bridgeSkirmish && (!ctx.bridgeAssist?.opened || bridgeCinematicLocked(ctx.bridgeAssist))) return 0;
  if (hitType === 'basic' && !!e.bot && ctx.enemies.some(guard => !guard.dead && guard.bot?.champion === 'shen' &&
      guard.bot.ionian && shenRefugeProtects(guard.bot.ionian.visual,e))) {
    if (!soundFX.playIonianImpact('shen', 'wHit')) soundFX.playBlockProjectile();
    spawnFloatingText(ctx, e.x + e.w / 2, e.y - 14, 'BẢO HỘ · CHẶN', '#93c5fd', .75);
    return 0;
  }
  const result = computeOutgoingDamage({
    rawDamage:hitType==='skill'?rawDamage*bootSkillDamageScale(ctx,e.isBoss):rawDamage,
    forceCrit,
    hitType,
    kind,
    armorPenActive: applyArmorPenBonus && ctx.player.armorPenTimer > 0,
    attackerLevel: ctx.save.level,
    allowRandomCrit,
    splitPhysicalMagic,
    bot: e.bot ? { ...e.bot, maxHp: e.maxHp,currentHp:e.hp,gearDefense:botGearDefense(e,ctx.time),doranShield:botGearShield(e), ireliaWHolding: e.bot.ionian?.visual.ireliaWHold !== undefined &&
      !(e.airborneTimer > 0 || e.suspendedTimer > 0 || e.stunnedUntilLanding || (e.stunTimer ?? 0) > 0) } : undefined,
    bypassShield,
  });

  if (!Number.isFinite(result.finalDamage) || !Number.isFinite(result.shieldAbsorbed)) return 0;
  if (e.bot) {
    if (e.bot.champion === 'yasuo' && result.shieldAbsorbed > 0) {
      if (e.resource?.kind==='rage') e.resource.current=0;
      if (e.bot.shieldTimer <= 0) e.bot.shieldTimer = YASUO_FLOW_SHIELD_WINDOW;
    }
    e.bot.shield -= result.shieldAbsorbed;
  }
  const hpFloor = e.bridgeSkirmish && ctx.bridgeAssist?.enemy === e ? bridgePhaseHpFloor(ctx.bridgeAssist) : 0;
  const dmg = hpFloor > 0 ? Math.min(result.finalDamage, Math.max(0,e.hp-hpFloor)) : result.finalDamage;
  if (dmg > 0 && ireliaPassive && ctx.getChampion() === 'irelia' && ctx.allyChampion) {
    recordIreliaPassiveHit(ctx.allyChampion,ireliaPassive,e.isBoss || isChampionTarget(e));
  }
  if (!e.isDummy && !e.dead && (dmg > 0 || result.shieldAbsorbed > 0) &&
      (!ctx.dev.isDevMode || ctx.dev.enemyAiActive)) {
    if (e.isBoss) e.bossEngaged = true;
    if (e.bot) e.botEngaged = true;
  }
  // Shield absorption was applied once above.
  if (ctx.getChampion() === 'zed' && e.zedMark && dmg > 0) e.zedMark.recordedDamage += e.isDummy ? dmg : Math.min(dmg, e.hp);
  if (e.isBoss && !ctx.dev.isDevMode && (dmg > 0 || result.shieldAbsorbed > 0)) e.bossEngaged = true;
  if (!e.isDummy && (dmg > 0 || result.shieldAbsorbed > 0)) ctx.hudVitalDirty = true;
  if (ctx.yone.spirit) {
    const dealt = e.isDummy ? dmg : Math.min(dmg, e.hp);
    const totals = ctx.yone.spirit.damage;
    if (dealt > 0 && !totals.has(e)) soundFX.playYoneGameSfx('eMark');
    totals.set(e, (totals.get(e) ?? 0) + dealt);
  }

  if (ctx.dev.isDevMode) {
    ctx.dev.lastDamageDealt = dmg;
    ctx.dev.totalDamageDealt += dmg;
    pushDevLog(ctx, {
      sourceName: `${CHAMPION_NAMES[ctx.getChampion()]} (${skillLabel})`,
      targetName: e.name,
      hitType: hitType === 'basic' ? 'basic' : 'skill',
      rawDamage: Math.round(rawDamage),
      finalDamage: dmg,
      ...(result.damageSplit ? { damageSplit: result.damageSplit } : {}),
      note: result.damageSplit
        ? `${result.isCrit ? 'Chí mạng' : 'Thường'} · ${result.damageSplit.physical} vật lý + ${result.damageSplit.magic} phép` +
          (result.shieldAbsorbed > 0 ? ` · ${result.note}` : '')
        : result.note,
    });
  }

  e.hitFlashTimer = e.isDummy ? 0.46 : 0.12;
  if (hitAudio) {
    const cue = ctx.getChampion() === 'yasuo' ? yasuoImpactCue(skillLabel, hitType, result.isCrit,
      e.kind === 'sand_sentinel' ? 'stone' : e.kind === 'noxus_trooper' ? 'metal' : 'flesh') : undefined;
    const champion = ctx.getChampion();
    const impact = isIonianAudioChampion(champion) && hitType !== 'echo'
      ? ionianImpactCue(skillLabel, hitType === 'basic') : undefined;
    if (!(impact && isIonianAudioChampion(champion) && soundFX.playIonianImpact(champion, impact)) &&
        (!cue || !soundFX.playYasuoSfx(cue))) soundFX.playHit(heavyImpact || result.isCrit);
  }

  if (dmg > 0) {
    const x = e.x + e.w / 2 + (Math.random() - 0.5) * 20;
    if (result.damageSplit) {
      const { physical, magic } = result.damageSplit;
      spawnDamageText(ctx, magic > 0 ? x - 22 : x, e.y - 6, physical, 'physical', false, result.isCrit);
      if (magic > 0) spawnDamageText(ctx, x + 22, e.y - 16, magic, 'magic', false, result.isCrit);
    } else {
      spawnDamageText(ctx, x, e.y - 6, dmg, result.isCrit && kind !== 'magic' ? 'crit' : kind, false, result.isCrit);
    }
  }
  spawnBurst(ctx, e.x + e.w / 2, e.y + e.h * 0.45, result.isCrit ? '#5eead4' : '#e2e8f0', result.isCrit ? 10 : 6, 150);

  // Omnivamp uses the full post-mitigation strike before the target's shield.
  // A training dummy, absorbed damage and overkill still count; instant executes do not.
  if (!e.dead && !(hitType==='echo' && bypassShield)) {
    if (result.finalDamage+result.shieldAbsorbed>0) armDoranRing(ctx);
    const heal=getOmnivampHeal(result.finalDamage+result.shieldAbsorbed,ctx.player.hp,ctx.player.maxHp,ioniaGearBonus(ctx.save.ioniaGear).omnivamp+bootOmnivamp(ctx));
    if (heal>0) {ctx.player.hp=Math.min(ctx.player.maxHp,ctx.player.hp+heal);ctx.hudVitalDirty=true;}
  }
  if (e.isDummy) {
    if (e.dummyHealth && dmg > 0) {
      e.dummyHealth.hp = Math.max(0, e.dummyHealth.hp - dmg);
      e.dummyHealth.recoveryTimer = 1;
    }
    return dmg;
  }

  if (ctx.dev.isDevMode && ctx.dev.godMode && e.bot) {
    const before=e.hp;
    e.hp = Math.max(1, e.hp - dmg);
    botHelmetHit(e,ctx.time,before-e.hp);
    return dmg;
  }

  if (e.bridgeSkirmish && dmg > 0 && ctx.bridgeAssist) ctx.bridgeAssist.contributed = true;
  e.hp -= dmg;
  botHelmetHit(e,ctx.time,dmg);
  if (heavyImpact) {
    ctx.hitstopTimer = Math.max(ctx.hitstopTimer, 0.042);
    addShake(ctx, 5.5, 0.15);
  }

  if ((e.hp <= 0 || (e.bridgeSkirmish && e.hp <= 100)) && onDeath) {
    onDeath(e);
  }
  return dmg;
}

/** A hit starts one non-refreshing 5s recovery interval. */
export function armDoranRing(ctx:GameEngineContext):void {
  const resource=ctx.player.resource;
  if(!isIoniaGearEquipped(ctx.save.ioniaGear,'doranRing')||ctx.player.hp<=0||!resource||
     resource.kind!=='mana'||ctx.doranRingRecovery)return;
  ctx.doranRingRecovery={remaining:DORAN_RING_INTERVAL,kind:resource.kind};
}

export function tickDoranRing(ctx:GameEngineContext,dt:number):void {
  const pending=ctx.doranRingRecovery,resource=ctx.player.resource;
  if(!pending)return;
  if(!isIoniaGearEquipped(ctx.save.ioniaGear,'doranRing')||ctx.player.hp<=0||!resource||resource.kind!==pending.kind){
    ctx.doranRingRecovery=undefined;return;
  }
  pending.remaining-=Math.max(0,dt);
  if(pending.remaining>1e-8)return;
  ctx.doranRingRecovery=undefined;
  const before=resource.current;
  changeResource(resource,DORAN_RING_RESTORE);
  if(resource.current>before)ctx.hudVitalDirty=true;
}

export function resetPlayerCombatState(
  ctx: GameEngineContext,
  { keepVy = false, keepDefeatTimer = false }: { keepVy?: boolean; keepDefeatTimer?: boolean } = {}
): void {
  const p = ctx.player;
  ctx.doranRingRecovery=undefined;
  ctx.bootProc=undefined;
  p.vx = 0;
  if (!keepVy) p.vy = 0;
  p.dashingTimer = 0;
  p.dashVx = 0;
  p.wAnimTimer = 0;
  p.attackAnimTimer = 0;
  p.basicAttackCooldown = 0;
  p.ultTimer = 0;
  p.ultSlashStep = 0;
  p.ultTargets = [];
  p.armorPenTimer = 0;
  p.qStacks = 0;
  p.qStackTimer = 0;
  p.q3ReadyFadeTimer = 0;
  p.cdQ = 0;
  p.cdW = 0;
  p.cdE = 0;
  p.cdR = 0;
  p.passiveCd = 0;
  p.hpPotionCooldown = 0;
  p.manaPotionRegen = 0;
  p.manaPotionCooldown=p.manaPotionRegenTickTimer=p.manaPotionRegenMaxDuration=0;
  p.hpPotionRegenTimer = 0;
  p.hpPotionRegenMaxDuration = 0;
  p.hpPotionRegenTickTimer = 0;
  p.hitFlashTimer = 0;
  p.invulnTimer = 0;
  p.dropThroughTimer = 0;
  p.afterimages = [];
  if (!keepDefeatTimer) p.defeatTimer = 0;

  ctx.yone.action = null;
  ctx.yone.spirit = null;
  ctx.yone.shield = 0;
  ctx.yone.shieldTimer = 0;
  if (p.resource?.kind==='rage') p.resource.current=0;
  ctx.yone.nextSlashRight = false;
  ctx.yone.q3Recovery = 0;
  resetAllyChampionState(ctx.allyChampion);

  ctx.duelKnockup = 0;
  ctx.duelStunTimer = 0;
  ctx.duelStunnedUntilLanding = false;
  ctx.coyoteTimer = 0;
  ctx.jumpBufferTimer = 0;

  if (ctx.tornadoes.length > 0) {
    ctx.tornadoes = ctx.tornadoes.filter((t) => Boolean(t.owner));
  }
  if (ctx.windWalls.length > 0) {
    ctx.windWalls = ctx.windWalls.filter((w) => Boolean(w.owner));
  }
  if (ctx.projectiles.length > 0) {
    ctx.projectiles = ctx.projectiles.filter((proj) => !proj.fromPlayer);
  }
  if (ctx.slashArcs.length > 0) {
    ctx.slashArcs = [];
  }
  if (ctx.bridgeAssist) {
    ctx.bridgeAssist.guardUntil = 0;
    ctx.bridgeAssist.guardHp = 0;
  }
}

export function damageDevBotPlayer(ctx:GameEngineContext,source:EnemyEntity,...args: [
 rawAtk:number,hitType?:'basic'|'skill',sourceName?:string,mode?:'normal'|'echo'|'execute',kind?:DamageKind,
 critical?:boolean,sameStrike?:boolean,ionianAudio?:{champion:IonianAudioChampion;impact:IonianImpactCue},periodic?:boolean
]):number|null{
 return damagePlayer(ctx,args[0],args[1],args[2],args[3],args[4],args[5],args[6],args[7],args[8],source);
}
export function damagePlayer(
  ctx: GameEngineContext,
  rawAtk: number,
  hitType: 'basic' | 'skill' = 'basic',
  sourceName = 'Kẻ địch',
  mode: 'normal' | 'echo' | 'execute' = 'normal',
  kind: DamageKind = 'physical',
  critical = kind === 'crit',
  sameStrike = false,
  ionianAudio?: { champion: IonianAudioChampion; impact: IonianImpactCue },
  periodic = false,
  source?:EnemyEntity,
): number | null {
  const p = ctx.player;
  const champ = ctx.getChampion();
  if (bridgeCinematicLocked(ctx.bridgeAssist)) return null;
  if(isYonePlayerUntargetable(champ,ctx.yone.action)) return null;
  const unstoppable = champ === 'yone' && (ctx.yone.action?.kind === 'r' || ctx.yone.action?.kind === 'eBack');
  if (p.hp <= 0 || (p.invulnTimer > 0 && !unstoppable && !sameStrike) || ctx.gameState !== 'PLAYING') return null;

  const assist = ctx.bridgeAssist;
  const shenAlly=assist?.opened?assist.allies?.shen:undefined;
  if (((champ === 'shen' && shenRefugeProtects(ctx.allyChampion,p)) || (shenAlly&&!shenAlly.defeated&&shenAlly.brain&&shenRefugeProtects(shenAlly.brain.visual,p))) && hitType === 'basic' && mode === 'normal') {
    if (!soundFX.playIonianImpact('shen', 'wHit')) soundFX.playBlockProjectile();
    spawnFloatingText(ctx, p.x + p.w / 2, p.y - 22, 'BẢO HỘ · CHẶN', '#93c5fd', 0.85);
    return 0;
  }
  const doranShield = isIoniaGearEquipped(ctx.save.ioniaGear,'doran') && ctx.save.level >= 3;
  const guarded = assist && !assist.enemy.dead && sourceName===assist.enemy.name && ctx.time<assist.guardUntil && assist.guardHp>0;
  // Preserve legacy guard behavior for players without Doran; with it, resolve
  // the structural guard after the passive reduction just like the champion shield.
  if (guarded && (!doranShield || mode==='execute')) {
    const blocked = Math.min(rawAtk, assist.guardHp);
    assist.guardHp -= blocked;
    rawAtk -= blocked;
    spawnFloatingText(ctx, p.x + p.w / 2, p.y - 22, (assist.guardSource==='karma'?'KARMA':'SHEN')+' · CHẶN ĐÒN', '#93c5fd', .7);
    if (rawAtk <= 0) return 0;
  }
  if(hitType==='skill'&&mode==='normal')rawAtk*=botSkillDamageScale(source);
  const resistanceKind = kind === 'crit' ? 'physical' : kind;
  const guardingIrelia=champ === 'irelia' && ctx.allyChampion?.ireliaWHold !== undefined &&
    !(ctx.duelKnockup > 0 || ctx.duelStunnedUntilLanding || (ctx.duelStunTimer ?? 0) > 0 || (ctx.duelRoot ?? 0) > 0);
  const result = computeIncomingDamage({
    rawAtk,
    hitType,
    mode,
    kind,
    defense: computePlayerDefense(ctx.save.level, resistanceKind, champ) + ioniaGearBonus(ctx.save.ioniaGear).defense + helmetDefense(ctx),
    champion: champ,
    passiveCd: p.passiveCd,
    yoneShield: ctx.yone.shield,
    shieldTimer: ctx.yone.shieldTimer,
    maxHp: p.maxHp,
    ireliaWHolding: guardingIrelia,
    doranShield,currentHp:p.hp,
    bridgeShield: guarded && doranShield && mode !== 'execute' ? assist.guardHp : undefined,
  });
  if (assist && (result.bridgeShieldAbsorbed ?? 0)>0) {
    assist.guardHp -= result.bridgeShieldAbsorbed!;
    spawnFloatingText(ctx, p.x + p.w / 2, p.y - 22, (assist.guardSource==='karma'?'KARMA':'SHEN')+' · CHẶN ĐÒN', '#93c5fd', .7);
  }

  if (result.shieldAbsorbed > 0) {
    if (champ === 'yasuo') {
      if (p.resource?.kind==='rage') p.resource.current=0;
      if (ctx.yone.shieldTimer <= 0) ctx.yone.shieldTimer = YASUO_FLOW_SHIELD_WINDOW;
    }
    ctx.yone.shield -= result.shieldAbsorbed;
    ctx.hudVitalDirty = true;
  }

  const remaining = result.finalDamage;
  botResolvedHit(source,remaining+result.shieldAbsorbed,mode==='execute');
  if(source?.bot?.devGear)ctx.hudVitalDirty=true;
  if (ctx.dev.isDevMode) {
    ctx.dev.lastDamageTaken = remaining;
    ctx.dev.totalDamageTaken += remaining;
    pushDevLog(ctx, {
      sourceName,
      targetName: CHAMPION_NAMES[champ],
      hitType,
      rawDamage: Math.round(rawAtk),
      finalDamage: remaining,
      note: `${critical && kind === 'magic' ? 'Chí mạng phép · ' : ''}${result.note} (Sau ${kind === 'magic' ? 'kháng phép' : 'giáp'}: ${result.mitigated})`,
    });
  }

  if (remaining > 0) {
    p.hp -= remaining;
    if(p.hp>0)recordHelmetHit(ctx,remaining);
    ctx.hudVitalDirty = true;
    p.hitFlashTimer = 0.16;
    if (champ === 'karma') ctx.allyChampion.hurtAnimTimer = 0.48;
    if (champ === 'shen') ctx.allyChampion.hurtAnimTimer = SHEN_HURT_DURATION;
    if (!periodic) {
      if (!unstoppable) p.invulnTimer = 0.55;
      if (!ionianAudio || !soundFX.playIonianImpact(ionianAudio.champion, ionianAudio.impact)) soundFX.playHurt();
      addShake(ctx, guardingIrelia?1.5:6, guardingIrelia?.08:.18);
    }
    spawnDamageText(ctx, p.x + p.w / 2, p.y - 10, remaining, kind, true, critical);
    spawnBurst(ctx, p.x + p.w / 2, p.y + p.h / 2, guardingIrelia?'#a5b4fc':'#ef4444', guardingIrelia?3:8,130);
  }

  if (ctx.dev.isDevMode && ctx.dev.godMode && p.hp <= 0) {
    p.hp = 1;
    ctx.emitHud();
    return remaining;
  }

  if (p.hp <= 0) {
    p.hp = 0;
    ctx.doranHelmet=undefined;
    if(loseDarkSealStacks(ctx.save))ctx.persistSave();
    resetPlayerCombatState(ctx, { keepVy: true });
    ctx.emitHud();
  }
  return remaining;
}
