import { getQuestAcceptedIds, getQuestCompletionOrder } from './questJournal';
import {bootOmnivamp,bootProc,skillCooldownScale} from './bootEffects';
import {isIoniaGearEquipped} from './ioniaGear';
import {helmetStacks,helmetDefense,HELMET_HOLD_SECONDS,HELMET_DECAY_SECONDS} from './doranHelmet';
import { MANA_POTION_BASE_HEAL_PERCENT } from './bagItems';
import { BORDER_REGION, BORDER_FINISHED, BORDER_PATROL_COUNT, cleanBorderWaveKills } from './borderSkirmish';
import { metTrialChampions } from './championTrial';
import { BRIDGE_INTEGRITY_MAX } from './bridgeBossPhases';
import { SHEN_PASSIVE_COOLDOWN, SHEN_E_TAUNT_SECONDS, shenQSpeed } from '../champions/shenKit';
import { snapshotResource } from './combatResource';
import { isChampionTarget } from './targetKind';
import { ireliaPassiveAttackBonus, ireliaPassiveAttackSpeedMultiplier } from '../champions/ireliaPassive';
import { bridgeCleared, bridgeWaveRemaining } from './bridgeWave';
import { canCastR, getLastBreathTargets } from '../champions/yasuo';
import type { HudSnapshot } from '../types';
import { getChampionMoveSpeed, REGIONS, REGION_MIN_LEVEL, getChampionBasicAttackTime } from '../worldData';
import { computeChampionStats } from './combat';
import { YONE_EXECUTE_HP_RATIO, YONE_SPIRIT_DURATION, isYoneExecuteReady } from '../yone';
import type { GameEngineContext } from './context';
import { ATAKHAN_TRACE_HINT, ATAKHAN_TRACE_RECOVERY_HINT, hasPendingAtakhanTrace, isAtakhanOutroPlaying } from './atakhanStory';
import { getBossTravelLockReason, getNearbyInteraction } from './quests';

export function getOpeningHint(ctx: GameEngineContext): string | undefined {
  if (ctx.dev.isDevMode) return undefined;
  const id = ctx.save.currentRegion;
  const p = ctx.player;
  if (id === 'ionia_bridge') {
    const villageLevel = REGION_MIN_LEVEL.ionia_village;
    if (bridgeCleared(ctx.save)) return 'Màn 2 · Đi về phía đông để vào Làng Ionia.';
    const left = bridgeWaveRemaining(ctx.save);
    if (left > 0) return `Màn 2 · Dọn quái trên cầu lấy vàng và EXP. Còn ${left} con trước khi gặp Atakhan.`;
    return ctx.save.level < villageLevel
      ? `Màn 2 · Đã dọn sạch cầu. Đạt cấp ${villageLevel} để đi tiếp.`
      : 'Màn 2 · Đã dọn sạch cầu. Đi về phía đông gặp Irelia, Shen và Karma.';
  }
  if (id === 'ionia_forest' && hasPendingAtakhanTrace(ctx.save)) return isAtakhanOutroPlaying(ctx) ? ATAKHAN_TRACE_HINT : ATAKHAN_TRACE_RECOVERY_HINT;
  if (id==='ionia_wind_temple') return ctx.save.templeBellsSolved || ctx.templeBellStep===3
    ? 'Phong ấn đã mở. Đi qua cửa đá tới Thác Linh Thủy.'
    : !ctx.save.templeQuestAccepted && !ctx.dev.isDevMode ? 'Nhiệm vụ chính · Gặp Shen trước phù điêu.'
    : `Giải phong ấn · ${ctx.templeBellStep??0}/3 chuông. Theo ký hiệu trên phù điêu.`;
  if (id==='ionia_spirit_falls') return ctx.save.spiritFallsCleared ? 'Đã tìm thấy mốc đường Ionia. Đi tới cổng phía đông.' : 'Bám dây lên đỉnh hoặc men theo hồ xuống hang. Tìm mốc đường bên kia thác.';
  if (id===BORDER_REGION) return ctx.save.borderSkirmishCleared ? BORDER_FINISHED
    : !ctx.save.borderQuestAccepted ? 'Nhiệm vụ chính · Gặp Irelia ở đầu cổng.'
    : `Giữ phòng tuyến · ${cleanBorderWaveKills(ctx.save.borderWaveKills).length}/${BORDER_PATROL_COUNT} tên Noxus.`;
  if (id !== 'wasteland_prologue') return undefined;
  if (p.y + p.h > 535) {
    if (!ctx.tutorialFlags.moved) return 'Màn 1 · Dùng mũi tên hoặc nút ◀ ▶ để tiến đến chân vách.';
    return ctx.save.questIndex === 0
      ? `Giữ tiến và bấm Space / Nhảy để leo. Hạ kẻ truy sát dọc đường: ${ctx.save.questKills}/3.`
      : 'Giữ tiến và bấm Space / Nhảy. Leo lên đỉnh để sang Cầu Gió.';
  }
  if (!ctx.tutorialFlags.windWall && ctx.enemies.some((e) => !e.dead && e.kind === 'shadow_archer')) {
    return 'Hai xạ thủ bắn tên bám đuổi. Bấm W / Tường Gió để chặn tên.';
  }
  if (ctx.save.questIndex === 0) {
    return `Đánh thường bằng A hoặc nút Đánh. Dùng Q hai lần trúng địch để tích lốc. Hạ kẻ truy sát: ${ctx.save.questKills}/3.`;
  }
  return 'Đến cổng trên đỉnh đèo. Bấm F hoặc chạm nút tương tác để sang Cầu Gió.';
}

export function buildHudSnapshot(ctx: GameEngineContext): HudSnapshot {
  const region = REGIONS[ctx.save.currentRegion];
  const p = ctx.player;
  const px = p.x + p.w / 2;
  const py = p.y + p.h / 2;

  const champion = ctx.getChampion();
  const rReadyAirborne = champion === 'yasuo' && canCastR(ctx) && getLastBreathTargets(ctx).length > 0;

  const isStunned = (e: (typeof ctx.enemies)[number]) => e.stunnedUntilLanding || (e.stunTimer ?? 0) > 0;
  const nearbyEnemies = ctx.enemies.filter(
    (e) => !e.dead &&
      Math.hypot(e.x + e.w / 2 - px, e.y + e.h / 2 - py) <= 720
  );
  const nearbyHudTargets = nearbyEnemies.filter(e => e.isBoss || isChampionTarget(e));
  const byDistance = (a: (typeof nearbyEnemies)[number], b: (typeof nearbyEnemies)[number]) =>
    Math.abs(a.x + a.w / 2 - px) - Math.abs(b.x + b.w / 2 - px);
  const hasControl = (e: (typeof ctx.enemies)[number]) => isStunned(e) || e.airborneTimer > 0 || (e.shenTauntedUntil??0)>ctx.time;
  const activeBossEntity =
    nearbyEnemies.find(e => e.uid === ctx.rangedBasicTargetUid && hasControl(e)) ??
    nearbyHudTargets.find(e => !e.isDummy) ??
    nearbyEnemies.filter(hasControl).sort(byDistance)[0] ??
    nearbyHudTargets.sort(byDistance)[0];

  const nearby = getNearbyInteraction(ctx);
  const computedStats = computeChampionStats(ctx.save.level, champion, ctx.save.ioniaGear,ctx.save.darkSealStacks);
  const ireliaStacks = champion === 'irelia' ? ctx.allyChampion?.ireliaPassiveStacks ?? 0 : 0;

  const playerTaunt=ctx.shenTaunt;
  const tauntRemaining=p.hp>0&&playerTaunt&&ctx.enemies.some(e=>e.uid===playerTaunt.uid&&!e.dead&&e.hp>0)?Math.max(0,playerTaunt.until-ctx.time):0;
  return {
    tauntRemaining,
    tauntMaxDuration:playerTaunt?.maxDuration??SHEN_E_TAUNT_SECONDS,
    hp: Math.ceil(p.hp),
    resource: snapshotResource(p.resource),
    maxHp: p.maxHp,
    passiveCd: Number((champion === 'shen' ? ctx.allyChampion.shenPassiveCd ?? 0 : p.passiveCd).toFixed(1)),
    passiveMaxCd: champion === 'shen' ? SHEN_PASSIVE_COOLDOWN : p.passiveMaxCd,
    yasuoShieldWindow: ctx.getChampion() === 'yasuo' ? ctx.yone.shieldTimer : 0,
    level: ctx.save.level,
    attackDamage: computedStats.attack + ireliaPassiveAttackBonus(ireliaStacks),
    omnivamp:computedStats.omnivamp+bootOmnivamp(ctx),
    magicPower: computedStats.magicPower,
    armor: computedStats.armor+helmetDefense(ctx),
    magicResist: computedStats.magicResist+helmetDefense(ctx),
    attackSpeed: 1/getChampionBasicAttackTime(champion,ctx.save.level,champion==='shen'?shenQSpeed(ctx.allyChampion):ireliaPassiveAttackSpeedMultiplier(ireliaStacks)),
    moveSpeed: getChampionMoveSpeed(champion,ctx.save.ioniaGear),
    exp: ctx.save.exp,
    expToNext: ctx.save.expToNext,
    gold: ctx.save.gold,
    deathGoldAmount: ctx.dev.isDevMode ? undefined : ctx.save.deathGoldPouch?.amount,
    hpPotions: ctx.save.hpPotions,
    manaPotions:ctx.save.manaPotions ?? 0,
    manaPotionHealPercent:ctx.save.manaPotionHealPercent??MANA_POTION_BASE_HEAL_PERCENT,
    trialCards:ctx.save.trialCards ?? 0,
    shopPurchased:ctx.save.shopPurchased,
    shopPurchasedPrices:ctx.save.shopPurchasedPrices,
    templeBellProgress:region.id==='ionia_wind_temple' ? ctx.templeBellStep??0 : undefined,
    metChampions:metTrialChampions(ctx.save),
    trialRemaining:ctx.trialRemaining,
    manaPotionRegen:p.manaPotionRegen ?? 0,
    manaPotionCooldown:p.manaPotionCooldown??0,
    manaPotionRegenMaxDuration:p.manaPotionRegenMaxDuration??0,
    ioniaGearStored:ctx.save.ioniaGearStored,
    darkSealStacks:ctx.save.darkSealStacks,
    bootBuff:bootProc(ctx)>0&&ctx.bootProc?{id:ctx.bootProc.id,bonus:ctx.bootProc.bonus,remaining:ctx.bootProc.until-ctx.time}:undefined,
    doranHelmetStacks:helmetStacks(ctx),
    doranHelmetRemaining:helmetStacks(ctx)>0&&ctx.doranHelmet?Math.max(0,ctx.doranHelmet.lastHitAt+HELMET_HOLD_SECONDS+HELMET_DECAY_SECONDS-ctx.time):undefined,
    scytheProcRemaining:ctx.scytheProc&&ctx.player.hp>0&&ctx.time<ctx.scytheProc.until&&isIoniaGearEquipped(ctx.save.ioniaGear,'scythe')?ctx.scytheProc.until-ctx.time:undefined,
    scytheProcGold:ctx.scytheProc&&ctx.player.hp>0&&ctx.time<ctx.scytheProc.until&&isIoniaGearEquipped(ctx.save.ioniaGear,'scythe')?ctx.scytheProc.gold:undefined,
    firstPotionGranted: ctx.save.firstPotionGranted,
    hpPotionHealPercent: ctx.save.hpPotionHealPercent,
    hpPotionCooldown: p.hpPotionCooldown,
    hpPotionRegenTimer: p.hpPotionRegenTimer,
    hpPotionRegenMaxDuration: p.hpPotionRegenMaxDuration,
    maxPotionCooldown: p.maxPotionCooldown,
    qStacks: p.qStacks,
    qStackTimer: p.qStackTimer,
    cdQ: p.cdQ*skillCooldownScale(ctx.save.ioniaGear),
    maxCdQ: p.maxCdQ*skillCooldownScale(ctx.save.ioniaGear),
    cdW: p.cdW*skillCooldownScale(ctx.save.ioniaGear),
    maxCdW: p.maxCdW*skillCooldownScale(ctx.save.ioniaGear),
    cdE: p.cdE*skillCooldownScale(ctx.save.ioniaGear),
    maxCdE: p.maxCdE*skillCooldownScale(ctx.save.ioniaGear),
    cdR: p.cdR*skillCooldownScale(ctx.save.ioniaGear),
    maxCdR: p.maxCdR*skillCooldownScale(ctx.save.ioniaGear),
    rReadyAirborne,
    regionId: region.id,
    regionName: region.name,
    regionSubtitle: region.subtitle,
    questIndex: ctx.save.questIndex,
    questCompletionOrder: getQuestCompletionOrder(ctx.save),
    questAcceptedIds:getQuestAcceptedIds(ctx.save),
    starterQuestCompletedIds:[...(ctx.save.starterQuestCompletedIds??[])],
    templeQuestAccepted:ctx.save.templeQuestAccepted,
    borderQuestAccepted:ctx.save.borderQuestAccepted,
    questKills: ctx.save.questKills,
    unlockedRegions: [...ctx.save.unlockedRegions],
    totalKills: ctx.save.totalKills,
    bossesDefeated: [...ctx.save.bossesDefeated],
    nearbyPrompt: nearby.prompt,
    bossTravelLockReason: getBossTravelLockReason(ctx),
    atakhanTracePending: !ctx.dev.isDevMode && hasPendingAtakhanTrace(ctx.save),
    openingHint: getOpeningHint(ctx),
    nearbyNpcId: nearby.npcId,
    ioniaGear: ctx.save.ioniaGear,
    bridgeEncounter: ctx.bridgeAssist?.bridgeIntegrity !== undefined && !ctx.bridgeAssist.enemy.dead
      ? { integrity:Math.ceil(ctx.bridgeAssist.bridgeIntegrity),maxIntegrity:BRIDGE_INTEGRITY_MAX,
          phase:ctx.bridgeAssist.phase ?? 1,collapsing:!!ctx.bridgeAssist.collapse } : undefined,
    bridgeCollapsed:!!ctx.bridgeAssist?.collapse,
    bridgeRetryAvailable:!!ctx.bridgeAssist?.phase && !ctx.bridgeAssist.enemy.dead,
    activeBoss: activeBossEntity
      ? {
          uid: activeBossEntity.uid,
          resource: snapshotResource(activeBossEntity.resource),
          name: activeBossEntity.name,
          isDummy: activeBossEntity.isDummy,
          hp: Math.max(0, activeBossEntity.dummyHealth?.hp ?? activeBossEntity.hp),
          maxHp: activeBossEntity.dummyHealth?.maxHp ?? activeBossEntity.maxHp,
          shield: activeBossEntity.bot?.shield ?? 0,
          champion: activeBossEntity.bot?.champion,
          level: activeBossEntity.bot?.level ?? activeBossEntity.level,
          passiveCd: (activeBossEntity.bot?.champion === 'shen' ? activeBossEntity.bot.ionian?.visual.shenPassiveCd : activeBossEntity.bot?.passiveCd) ?? 0,
          hpPotionRegenTimer: activeBossEntity.bot?.hpPotionRegenTimer ?? 0,
          hpPotionRegenMaxDuration: activeBossEntity.bot?.hpPotionRegenMaxDuration ?? 0,
          devGear:activeBossEntity.bot?.devGear?Object.keys(activeBossEntity.bot.devGear.gear).filter(id=>activeBossEntity.bot!.devGear!.gear[id as import('./ioniaGear').IoniaGear]) as import('./ioniaGear').IoniaGear[]:undefined,
          hpPotions:activeBossEntity.bot?.devGear?activeBossEntity.bot.hpPotions:undefined,
          mpPotions:activeBossEntity.bot?.devGear?.mpPotions,
          mpPotionRegen:activeBossEntity.bot?.devGear?.mpRegen,
          yoneShieldTimer: activeBossEntity.bot?.shieldTimer ?? 0,
          yoneSpiritTimer: activeBossEntity.bot?.spirit?.remaining ?? null,
          yoneSpiritMaxDuration: YONE_SPIRIT_DURATION,
          markedByETimer: activeBossEntity.markedByETimer,
          tauntRemaining:Math.max(0,(activeBossEntity.shenTauntedUntil??0)-ctx.time),
          tauntMaxDuration:activeBossEntity.shenTauntMaxDuration??SHEN_E_TAUNT_SECONDS,
          shenRRemaining: activeBossEntity.bot?.champion === 'shen' && activeBossEntity.bot.ionian?.visual.shenRBot ? Math.max(0,activeBossEntity.bot.ionian.visual.shenRBot.until-ctx.time) : undefined,
          stunRemaining: isStunned(activeBossEntity) ? Math.max(0, activeBossEntity.stunTimer ?? 0,
            activeBossEntity.stunnedUntilLanding ? activeBossEntity.suspendedTimer : 0) : 0,
          stunMaxDuration: Math.max(activeBossEntity.stunMaxDuration??0,activeBossEntity.stunTimer??0,activeBossEntity.stunnedUntilLanding?activeBossEntity.suspendedMaxDuration??activeBossEntity.suspendedTimer:0),
          suspendedRemaining: Math.max(0,activeBossEntity.suspendedTimer),
          suspendedMaxDuration: Math.max(activeBossEntity.suspendedMaxDuration??0,activeBossEntity.suspendedTimer),
          airborneRemaining: Math.max(0, activeBossEntity.airborneTimer),
          crowdControl: isStunned(activeBossEntity)
            ? 'stunned'
            : activeBossEntity.airborneTimer > 0
            ? 'airborne'
            : activeBossEntity.suspendedTimer > 0
            ? 'suspended'
            : null,
          yoneExecuteReady: isYoneExecuteReady(activeBossEntity, ctx.yone.spirit),
        }
      : null,
    bannerMessage: ctx.bannerMessage,
    tutorialFlags: { ...ctx.tutorialFlags },
    champion,
    yoneShield: ctx.yone.shield,
    yoneWShieldTimer: ctx.getChampion() === 'yone' && ctx.yone.shield > 0 ? ctx.yone.shieldTimer : 0,
    yoneSpiritTimer: ctx.yone.spirit?.remaining ?? null,
    yoneRecallTimer: ctx.yone.action?.kind === 'eBack' ? ctx.yone.action.duration - ctx.yone.action.elapsed : null,
    allyChampion: {
      karmaMantra: ctx.allyChampion.karmaMantra,
      karmaMantraTimer: ctx.allyChampion.karmaMantraTimer,
      ireliaERecastRemaining: champion === 'irelia' ? ctx.allyChampion.ireliaEPlacement?.remaining : undefined,
      ireliaPassiveStacks: ireliaStacks,
      ireliaPassiveRemaining: ireliaStacks > 0 ? ctx.allyChampion.ireliaPassiveRemaining : undefined,
      ireliaWHoldRemaining: champion === 'irelia' && ctx.allyChampion.ireliaWHold !== undefined ? ctx.allyChampion.actionTimer : undefined,
      shenEmpowerStacks: ctx.allyChampion.shenEmpowerStacks,
      shenRRemaining: champion === 'shen' && ctx.allyChampion.shenR ? Math.max(0,ctx.allyChampion.shenR.until-ctx.time) : undefined,
      shenDomeTimer: ctx.allyChampion.shenDomeTimer,
      moveBoostTimer: ctx.allyChampion.moveBoostTimer,
      actionTimer: ctx.allyChampion.actionTimer,
    },
    isDevMode: ctx.dev.isDevMode,
    devDuel: ctx.dev.isDevMode && ctx.enemies.some((enemy) => enemy.bot),
    duelPlayerExecuteReady: p.hp <= p.maxHp * YONE_EXECUTE_HP_RATIO &&
      ctx.enemies.some((enemy) => !enemy.dead && (enemy.bot?.spirit?.damage ?? 0) > 0),
    devSelectedUnit: ctx.dev.selectedUnit,
    devTimeScale: ctx.dev.timeScale,
    devGodMode: ctx.dev.godMode,
    devNoCooldown: ctx.dev.noCooldown,
    devEnemyAiActive: ctx.dev.enemyAiActive,
    devAnimationOverride: ctx.dev.animationOverride,
    devActiveEnemiesCount: ctx.enemies.filter((e) => !e.dead).length,
    devLastDamageDealt: ctx.dev.lastDamageDealt,
    devTotalDamageDealt: ctx.dev.totalDamageDealt,
    devLastDamageTaken: ctx.dev.lastDamageTaken,
    devTotalDamageTaken: ctx.dev.totalDamageTaken,
    devDamageLogs: [...ctx.dev.damageLogs],
  };
}
