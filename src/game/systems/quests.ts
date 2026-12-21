import { getNearbyDeathGold, recoverDeathGold } from './deathGold';
import { soundFX } from '../audio';
import type { EnemyEntity, Portal, RegionId, NpcId } from '../types';
import {
  PORO_POTION_BASE_HEAL_PERCENT,
  QUESTS,
  REGIONS,
  REGION_EXP_MULTIPLIER,
  getForwardLevelRequirement,
  getNextPoroPotionUpgrade,
  getPoroPotionCapacity,
  getStoryRespawnRegion,
} from '../worldData';
import { grantFirstPoroPotions } from '../save';
import { IONIA_GEAR, type IoniaGear } from './ioniaGear';
import { bridgeCleared, bridgeWaveRemaining } from './bridgeWave';
import { ATAKHAN_LEGACY_KIND, ATAKHAN_QUEST, ATAKHAN_TRACE_HINT, getAtakhanTracePosition, hasPendingAtakhanTrace, isAtakhanOutroPlaying, unlockNoxusFromAtakhan } from './atakhanStory';
import { YONE_SPIRIT_TRAVEL_HINT } from '../yone';
import { addShake, resetPlayerCombatState, spawnBurst, spawnFloatingText } from './combat';
import { getWalkableSpanAt } from './terrainAwareness';
import type { GameEngineContext } from './context';

export function blockYoneSpiritTravel(ctx: GameEngineContext): boolean {
  if (!ctx.yone.spirit) return false;
  ctx.showBanner(YONE_SPIRIT_TRAVEL_HINT);
  return true;
}

export function useHpPotion(ctx: GameEngineContext): void {
  const p = ctx.player;
  if (ctx.save.hpPotions <= 0 || p.hp >= p.maxHp || p.hpPotionCooldown > 0) return;
  ctx.save.hpPotions -= 1;
  p.hpPotionCooldown = p.maxPotionCooldown;
  p.hpPotionRegenTimer += 6;
  p.hpPotionRegenMaxDuration += 6;
  soundFX.playPotion();
  spawnBurst(ctx, p.x + p.w / 2, p.y + p.h / 2, '#4ade80', 12, 120);
  spawnFloatingText(ctx, p.x + p.w / 2, p.y - 12, 'HỒI MÁU · 6s', '#4ade80', 0.85);
  ctx.persistSave();
  ctx.emitHud();
}

export function buyPotion(ctx: GameEngineContext, type: 'hp'): { ok: boolean; message: string } {
  const combatLock = getNpcCombatLockReason(ctx);
  if (combatLock) return { ok: false, message: combatLock };
  if (type !== 'hp' || !ctx.save.firstPotionGranted) {
    return { ok: false, message: 'Hãy gặp Karma ở Làng Cổ Ionia để nhận bình máu đầu tiên.' };
  }
  if (ctx.save.hpPotions >= getPoroPotionCapacity(ctx.save.hpPotionHealPercent)) {
    return { ok: false, message: 'Đã mang đủ Bình máu Poro.' };
  }
  const cost = 35;
  if (ctx.save.gold < cost) {
    return { ok: false, message: 'Không đủ Vàng!' };
  }
  ctx.save.gold -= cost;
  ctx.save.hpPotions += 1;
  soundFX.playCoin();
  ctx.persistSave();
  ctx.emitHud();
  return {
    ok: true,
    message: 'Đã mua Bình máu Poro!',
  };
}

export function upgradeHpPotion(ctx: GameEngineContext): { ok: boolean; message: string } {
  const combatLock = getNpcCombatLockReason(ctx);
  if (combatLock) return { ok: false, message: combatLock };
  if (ctx.save.currentRegion !== 'ionia_village' || !ctx.save.firstPotionGranted) {
    return { ok: false, message: 'Hãy gặp Karma ở Làng Cổ Ionia trước.' };
  }
  const next = getNextPoroPotionUpgrade(ctx.save.hpPotionHealPercent);
  if (!next) return { ok: false, message: 'Bình máu Poro đã đạt mức tối đa.' };
  if (ctx.save.gold < next.cost) {
    return { ok: false, message: `Cần ${next.cost} Vàng để nâng cấp bình máu.` };
  }
  ctx.save.gold -= next.cost;
  ctx.save.hpPotionHealPercent = next.healPercent;
  if (next.addsPotion) {
    const upgradedCount = ctx.save.hpPotions + 1;
    ctx.save.hpPotions = ctx.dev.isDevMode
      ? upgradedCount
      : Math.min(getPoroPotionCapacity(next.healPercent), upgradedCount);
  }
  soundFX.playLevelUp();
  ctx.persistSave();
  ctx.emitHud();
  const bonus = next.addsPotion ? ' và thêm 1 Bình máu Poro' : '';
  return { ok: true, message: `Bình máu hồi ${next.healPercent}% HP trong 6 giây${bonus}!` };
}

function getActiveEncounter(ctx: GameEngineContext): EnemyEntity | undefined {
  if (ctx.dev.isDevMode && !ctx.dev.enemyAiActive) return undefined;
  return ctx.enemies.find(e => !e.dead && !e.isDummy &&
    (e.isBoss ? e.bossEngaged : Boolean(e.bot && e.botEngaged)));
}

export function getBossTravelLockReason(ctx: GameEngineContext): string | undefined {
  const enemy = getActiveEncounter(ctx);
  return enemy ? `Đang giao chiến với ${enemy.name}. Hạ ${enemy.isBoss ? 'boss' : 'bot tướng'} để chuyển vùng.` : undefined;
}

function getNpcCombatLockReason(ctx: GameEngineContext): string | undefined {
  return getActiveEncounter(ctx) ? 'Đang giao chiến. Không thể nói chuyện hay mở cửa hàng NPC.' : undefined;
}

export function buyIoniaGear(ctx: GameEngineContext, key: IoniaGear): { ok: boolean; message: string } {
  const item = IONIA_GEAR[key];
  if (ctx.gameState !== 'PLAYING' || ctx.save.currentRegion !== 'ionia_village'
    || getNearbyInteraction(ctx).npcId !== item.merchant) return { ok: false, message: 'Đứng cạnh đúng cửa hàng để mua.' };
  if (ctx.save.ioniaGear?.[key]) return { ok: false, message: 'Đã sở hữu trang bị này.' };
  if (ctx.save.gold < item.cost) return { ok: false, message: 'Không đủ vàng.' };
  ctx.save.gold -= item.cost;
  ctx.save.ioniaGear = { ...ctx.save.ioniaGear, [key]: true };
  soundFX.playCoin();
  ctx.persistSave();
  ctx.emitHud();
  return { ok: true, message: `Đã trang bị ${item.title}.` };
}

export function canOpenIreliaShop(ctx: GameEngineContext): boolean {
  return ctx.gameState === 'PLAYING' && getNearbyInteraction(ctx).npcId === 'merchant_irelia';
}

export function canOpenShenShop(ctx: GameEngineContext): boolean {
  return ctx.gameState === 'PLAYING' && getNearbyInteraction(ctx).npcId === 'merchant_shen';
}

export function canOpenAreliaShop(ctx: GameEngineContext): boolean {
  if (ctx.gameState !== 'PLAYING' || (!ctx.save.firstPotionGranted && !ctx.dev.isDevMode)) return false;
  return getNearbyInteraction(ctx).npcId === 'merchant_arelia';
}

export function finishAreliaIntro(ctx: GameEngineContext): boolean {
  if (getNpcCombatLockReason(ctx) || ctx.dev.isDevMode || ctx.gameState !== 'PLAYING' || ctx.save.currentRegion !== 'ionia_village') return false;
  if (!grantFirstPoroPotions(ctx.save)) return false;
  soundFX.playPotion();
  ctx.showBanner('Karma đã tặng bạn 2 Bình máu Poro!');
  ctx.persistSave();
  ctx.emitHud();
  return true;
}

export function getPortalLockReason(ctx: GameEngineContext, portal: Portal): string | undefined {
  const bossLock = getBossTravelLockReason(ctx);
  if (bossLock) return bossLock;
  const minimum = ctx.dev.isDevMode ? undefined
    : getForwardLevelRequirement(ctx.save.currentRegion, portal.targetRegion, ctx.save.level);
  if (minimum !== undefined) return `Cần cấp ${minimum} (hiện cấp ${ctx.save.level})`;
  if (portal.requiredQuestIndex !== undefined && ctx.save.questIndex < portal.requiredQuestIndex) {
    return 'Chưa hoàn thành nhiệm vụ';
  }
  if (!ctx.dev.isDevMode && portal.targetRegion === 'ionia_village' && ctx.save.currentRegion === 'ionia_bridge' && !bridgeCleared(ctx.save)) {
    const left = bridgeWaveRemaining(ctx.save);
    if (left > 0) return `Dọn quái trên cầu (còn ${left})`;
    return isAtakhanOutroPlaying(ctx) ? 'Atakhan đang rút lui' : 'Cùng đồng minh đẩy lùi Atakhan';
  }
  if (!ctx.dev.isDevMode && portal.targetRegion === 'ionia_forest' && !ctx.save.firstPotionGranted) {
    return 'Hãy gặp Karma để nhận Bình máu Poro';
  }
  return undefined;
}

export function travelToRegion(ctx: GameEngineContext, regionId: RegionId): boolean {
  if (blockYoneSpiritTravel(ctx) || !ctx.save.unlockedRegions.includes(regionId)) return false;
  const current = ctx.save.currentRegion;
  const bossLock = getBossTravelLockReason(ctx);
  if (bossLock) {
    ctx.showBanner(bossLock);
    return false;
  }
  if (!ctx.dev.isDevMode && (current === 'wasteland_prologue' || current === 'ionia_bridge') && current !== regionId) {
    ctx.showBanner('Đi theo lối ra và qua Cầu Gió để tới Làng Ionia.');
    return false;
  }
  const minimum = ctx.dev.isDevMode ? undefined : getForwardLevelRequirement(current, regionId, ctx.save.level);
  if (minimum !== undefined) {
    ctx.showBanner(`Cần cấp ${minimum} để tới ${REGIONS[regionId].name}.`);
    return false;
  }
  if (!ctx.dev.isDevMode && regionId === 'ionia_forest' && !ctx.save.firstPotionGranted) {
    ctx.showBanner('Hãy gặp Karma ở Làng Cổ Ionia trước khi vào Rừng Linh Hồn.');
    return false;
  }
  soundFX.playPortal();
  ctx.loadRegion(regionId);
  ctx.showBanner(
    regionId === 'ionia_village' && !ctx.save.firstPotionGranted
      ? 'Làng Cổ Ionia · Gặp Karma để nhận Bình máu Poro đầu tiên'
      : REGIONS[regionId].name
  );
  return true;
}

export function tryInteract(ctx: GameEngineContext): void {
  const region = REGIONS[ctx.save.currentRegion];
  const px = ctx.player.x + ctx.player.w / 2;
  const py = ctx.player.y + ctx.player.h;
  const trace = getAtakhanTracePosition(region, ctx.save, ctx.dev.isDevMode);
  if (trace && !isAtakhanOutroPlaying(ctx) && Math.hypot(trace.x - px, trace.y - py) <= 95) {
    unlockNoxusFromAtakhan(ctx);
    return;
  }

  if (recoverDeathGold(ctx)) return;

  for (const npc of region.npcs) {
    if (Math.hypot(npc.x - px, npc.y - py) <= 95) {
      const combatLock = getNpcCombatLockReason(ctx);
      if (combatLock) { ctx.showBanner(combatLock); return; }
      soundFX.playUiClick();
      const needsIntro = npc.id === 'merchant_arelia' && !ctx.dev.isDevMode && !ctx.save.firstPotionGranted;
      ctx.callbacks.onOpenNpc(npc.id, needsIntro);
      return;
    }
  }

  for (const portal of region.portals) {
    if (Math.hypot(portal.x - px, portal.y - py) <= 95) {
      if (blockYoneSpiritTravel(ctx)) return;
      const lockReason = getPortalLockReason(ctx, portal);
      if (lockReason) {
        ctx.showBanner(`${portal.label} · ${lockReason}`);
        return;
      }
      soundFX.playPortal();
      ctx.loadRegion(portal.targetRegion, { x: portal.targetX, y: portal.targetY });
      ctx.showBanner(
        portal.targetRegion === 'ionia_village' && !ctx.save.firstPotionGranted
          ? 'Làng Cổ Ionia · Gặp Karma để nhận Bình máu Poro đầu tiên'
          : REGIONS[portal.targetRegion].name
      );
      return;
    }
  }
}

export function getNearbyInteraction(
  ctx: GameEngineContext
): { prompt: string | null; npcId: NpcId | null } {
  const region = REGIONS[ctx.save.currentRegion];
  const px = ctx.player.x + ctx.player.w / 2;
  const py = ctx.player.y + ctx.player.h;
  const trace = getAtakhanTracePosition(region, ctx.save, ctx.dev.isDevMode);
  if (trace && !isAtakhanOutroPlaying(ctx) && Math.hypot(trace.x - px, trace.y - py) <= 95) {
    return { prompt: '[F] Điều tra dấu Hoa Hồng Đen', npcId: null };
  }

  const pouch = getNearbyDeathGold(ctx);
  if (pouch) return { prompt: `[F] Nhặt lại ${pouch.amount} vàng`, npcId: null };

  for (const npc of region.npcs) {
    if (Math.hypot(npc.x - px, npc.y - py) <= 95) {
      const combatLock = getNpcCombatLockReason(ctx);
      if (combatLock) return { prompt: combatLock, npcId: null };
      return { prompt: `[F] Nói chuyện với ${npc.name}`, npcId: npc.id };
    }
  }

  for (const portal of region.portals) {
    if (Math.hypot(portal.x - px, portal.y - py) <= 95) {
      if (ctx.yone.spirit) return { prompt: YONE_SPIRIT_TRAVEL_HINT, npcId: null };
      const lockReason = getPortalLockReason(ctx, portal);
      return {
        prompt: lockReason
          ? `${portal.label} · ${lockReason}`
          : `[F] Vào cổng tới ${portal.label}`,
        npcId: null,
      };
    }
  }

  return { prompt: null, npcId: null };
}

export function grantExp(ctx: GameEngineContext, amount: number): void {
  if (amount <= 0) return;
  ctx.save.exp += amount;
  spawnFloatingText(ctx, ctx.player.x + ctx.player.w / 2, ctx.player.y - 24, `+${amount} EXP`, '#c084fc', 0.9);

  while (ctx.save.exp >= ctx.save.expToNext) {
    ctx.save.exp -= ctx.save.expToNext;
    ctx.save.level += 1;
    ctx.save.expToNext = Math.round(ctx.save.expToNext * 1.38 + 40);
    ctx.recalcPlayerStats();
    soundFX.playLevelUp();
    spawnFloatingText(ctx, ctx.player.x + ctx.player.w / 2, ctx.player.y - 42, `LÊN CẤP ${ctx.save.level}!`, '#fde047', 1.35);
    spawnBurst(ctx, ctx.player.x + ctx.player.w / 2, ctx.player.y + ctx.player.h / 2, '#fde047', 24, 220);
  }
}

export function completeCurrentQuest(ctx: GameEngineContext): void {
  const q = QUESTS[ctx.save.questIndex];
  if (!q) return;

  const isRavineQuest = q.id === 'q_tutorial_wasteland';
  if (!isRavineQuest || !ctx.save.ravineQuestRewardClaimed) {
    ctx.save.gold += q.rewardGold;
    grantExp(ctx, q.rewardExp * (REGION_EXP_MULTIPLIER[ctx.save.currentRegion] ?? 1));
    if (isRavineQuest) ctx.save.ravineQuestRewardClaimed = true;
  }

  if (q.unlocksRegion && !ctx.save.unlockedRegions.includes(q.unlocksRegion)) {
    ctx.save.unlockedRegions.push(q.unlocksRegion);
  }

  ctx.save.questIndex += 1;
  ctx.save.questKills = 0;
  soundFX.playLevelUp();

  if (q.id === ATAKHAN_QUEST) {
    ctx.showBanner('Yone: Ta đã thấy bóng đen đi về Noxus. Hãy theo dấu nó.');
  } else if (q.id === 'q_tutorial_wasteland') {
    ctx.showBanner('Đã dọn lối! Hãy dùng cổng trên đỉnh đèo để ra Cầu Gió Ionia.');
  } else {
    const needsLevel = q.unlocksRegion
      ? getForwardLevelRequirement(ctx.save.currentRegion, q.unlocksRegion, ctx.save.level)
      : undefined;
    const unlockedMsg = q.unlocksRegion
      ? needsLevel === undefined
        ? ` · Mở khóa ${REGIONS[q.unlocksRegion].name}!`
        : ` · Còn cần cấp ${needsLevel} để vào ${REGIONS[q.unlocksRegion].name}`
      : '';
    ctx.showBanner(`Hoàn thành: ${q.title} (+${q.rewardGold} Vàng)${unlockedMsg}`);
  }

  // The player may defeat Atakhan before the five spirits; that win must still count later.
  if (q.id === 'q_ionia_spirits' && ctx.save.bossesDefeated.includes('boss_yone')
      && QUESTS[ctx.save.questIndex]?.id === ATAKHAN_QUEST) {
    completeCurrentQuest(ctx);
    return;
  }

  if (ctx.save.questIndex >= QUESTS.length && !ctx.victoryShownOnce) {
    ctx.victoryShownOnce = true;
    ctx.persistSave();
    ctx.setGameState('VICTORY');
    return;
  }

  ctx.persistSave();
}

export function handleEnemyDeath(ctx: GameEngineContext, e: EnemyEntity): void {
  if (e.dead) return;
  e.dead = true;
  if (ctx.getChampion() === 'yone' && !e.isDummy) soundFX.playYoneGameVoice('kill');
  if (e.kind === ATAKHAN_LEGACY_KIND) e.retreatTime = ctx.time;
  if (e.bridgeSkirmish) {
    e.vx = e.vy = 0;
    ctx.showBanner('Atakhan rút lui khỏi Cầu Gió…');
    ctx.emitHud();
    return;
  }

  if (ctx.dev.isDevMode) {
    spawnBurst(ctx, e.x + e.w / 2, e.y + e.h / 2, e.isBoss ? '#fbbf24' : '#5eead4', e.isBoss ? 24 : 12, 210);
    if (e.bot) ctx.showBanner(`Đã hạ ${e.name}`);
    ctx.emitHud();
    return;
  }

  const region = REGIONS[ctx.save.currentRegion];
  const spawnDef = region.spawns[e.spawnIndex];
  if (spawnDef && e.kind !== ATAKHAN_LEGACY_KIND && e.kind !== 'boss_yone') {
    if (region.id === 'ionia_bridge' && !bridgeCleared(ctx.save)) {
      const killed = ctx.save.bridgeWaveKills ??= [];
      if (!killed.includes(e.spawnIndex)) killed.push(e.spawnIndex);
    } else {
      ctx.respawnTimers.push({ spawnIndex: e.spawnIndex, timer: spawnDef.respawnSec });
    }
  }

  ctx.save.totalKills += 1;
  grantExp(ctx, e.expReward * (REGION_EXP_MULTIPLIER[region.id] ?? 1));

  const coinCount = e.isBoss ? 8 : 3;
  const goldPerCoin = Math.max(1, Math.round(e.goldReward / coinCount));
  const dropCenterX = e.x + e.w / 2;
  const enemyFootY = e.y + e.h;
  const span = getWalkableSpanAt(region, dropCenterX, enemyFootY, 16);
  const belowPlats = region.platforms.filter(
    (plat) => dropCenterX >= plat.x && dropCenterX <= plat.x + plat.w && plat.y >= enemyFootY - 12
  );
  const supportFloor = span
    ? span.y
    : belowPlats.length > 0
      ? Math.min(...belowPlats.map((plat) => plat.y))
      : undefined;
  const dropMinX = span ? Math.max(16, span.minX + 14) : 16;
  const dropMaxX = span ? Math.min(region.width - 16, span.maxX - 14) : region.width - 16;
  const clampedStartX = Math.max(dropMinX, Math.min(dropMaxX, dropCenterX));
  const startY = supportFloor !== undefined
    ? Math.min(supportFloor - 14, e.y + e.h * 0.5)
    : e.y + e.h * 0.5;
  for (let i = 0; i < coinCount; i++) {
    ctx.drops.push({
      x: clampedStartX,
      y: startY,
      vx: (Math.random() - 0.5) * (span && !span.isFullWidth ? 150 : 210),
      vy: -220 - Math.random() * 140,
      kind: 'gold',
      amount: goldPerCoin,
      life: 16,
      floorY: supportFloor,
      minX: span ? dropMinX : undefined,
      maxX: span ? dropMaxX : undefined,
    });
  }

  spawnBurst(ctx, e.x + e.w / 2, e.y + e.h / 2, e.isBoss ? '#fbbf24' : '#5eead4', e.isBoss ? 32 : 14, 240);

  if (e.isBoss) {
    ctx.hitstopTimer = 0.07;
    addShake(ctx, 12, 0.35);
    if (!ctx.save.bossesDefeated.includes(e.kind)) {
      ctx.save.bossesDefeated.push(e.kind);
    }
    ctx.showBanner(`Đã hạ gục ${e.name}!`);
  }

  const activeQuest = QUESTS[ctx.save.questIndex];
  const matchesPrologue =
    ctx.save.questIndex === 0 &&
    (e.kind === 'wasteland_stalker' || e.kind === 'wasteland_scout');
  if (activeQuest && (activeQuest.targetEnemyKind === e.kind || matchesPrologue)) {
    ctx.save.questKills += 1;
    if (ctx.save.questKills >= activeQuest.targetCount) {
      completeCurrentQuest(ctx);
    }
  }

  ctx.persistSave();
  ctx.emitHud();
}

export function respawnInVillage(ctx: GameEngineContext, onStartDevDuel: (kind: EnemyEntity['kind']) => void): void {
  const duel = ctx.dev.isDevMode ? ctx.enemies.find((enemy) => enemy.bot) : undefined;
  if (duel) {
    onStartDevDuel(duel.kind);
    ctx.emitHud();
    return;
  }
  soundFX.playPortal();
  resetPlayerCombatState(ctx);
  ctx.recalcPlayerStats(true);
  const retryRavine = !ctx.dev.isDevMode && ctx.save.currentRegion === 'wasteland_prologue';
  const targetRegion = retryRavine ? 'wasteland_prologue' : getStoryRespawnRegion(ctx.save.unlockedRegions);
  ctx.loadRegion(targetRegion);
  ctx.setGameState('PLAYING');
  ctx.showBanner(
    retryRavine ? 'Đèo Gió · Thử lại từ đầu, giữ nguyên cấp và kinh nghiệm'
      : targetRegion === 'ionia_village' ? 'Hồi sinh tại Làng Cổ Ionia'
      : 'Hồi sinh tại Đèo Gió Hoang Vắng'
  );
}

export { PORO_POTION_BASE_HEAL_PERCENT };
