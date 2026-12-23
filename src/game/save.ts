import { cleanStarterQuestIds } from './systems/starterQuests';
import { getQuestCompletionOrder, POTION_QUEST_ID, recordQuestCompletion, recordQuestAcceptance } from './systems/questJournal';
import { IONIA_GEAR_IDS,normalizeIoniaGearLoadout } from './systems/ioniaGear';
import {normalizePurchasedStock,normalizePurchasedPotionPrices} from './systems/shopResale';
import { migrateCampaignRoute } from './systems/campaignRoute';
import { isTrialChampion, TRIAL_CAPACITY } from './systems/championTrial';
import { BAG_GROUND_LIMIT, cleanBagDrops, normalizePotionCount,migrateManaPotionPercent,MANA_POTION_BASE_HEAL_PERCENT } from './systems/bagItems';
import { sanitizeDeathGoldPouch } from './systems/deathGold';
import { PlayerSaveData } from './types';
import { PORO_POTION_BASE_HEAL_PERCENT, PORO_POTION_MAX_HEAL_PERCENT, REGIONS } from './worldData';

const SAVE_KEY = 'yasuo_runeterra_save_v1';

export function createInitialSave(): PlayerSaveData {
  return {
    level: 1,
    exp: 0,
    expToNext: 100,
    gold: 120,
    hpPotions: 0,
    shopPurchased:{},
    shopPurchasedPrices:{},
    manaPotionHealPercent:MANA_POTION_BASE_HEAL_PERCENT,
    manaPotionBalanceVersion:1,
    firstPotionGranted: false,
    hpPotionHealPercent: PORO_POTION_BASE_HEAL_PERCENT,
    currentRegion: 'wasteland_prologue',
    unlockedRegions: ['wasteland_prologue'],
    questIndex: 0,
    questCompletionOrder: [],
    questAcceptedIds:['q_tutorial_wasteland'],
    campaignRouteVersion: 3,
    templeBellsSolved:false, spiritFallsCleared:false,
    borderQuestAccepted:false, borderSkirmishCleared:false, borderWaveKills:[],
    questKills: 0,
    totalKills: 0,
    bossesDefeated: [],
  };
}

export function grantFirstPoroPotions(save: PlayerSaveData): boolean {
  if (save.firstPotionGranted) return false;
  save.hpPotions = normalizePotionCount(save.hpPotions + 2);
  recordQuestCompletion(save, POTION_QUEST_ID);
  save.firstPotionGranted = true;
  return true;
}

export function loadSaveData(): PlayerSaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerSaveData>;
    if (typeof parsed.level !== 'number' || typeof parsed.gold !== 'number') {
      return null;
    }
    const base = createInitialSave();
    // legacyBladeMigrationV021: refund retired shop gear once, no free upgrade.
    const legacyEquipped = parsed.ioniaGear as Record<string,unknown>|undefined;
    const legacyStored = parsed.ioniaGearStored as Record<string,unknown>|undefined;
    const retiredGear=['blade','guard'];
    const legacyDrops = Array.isArray(parsed.bagDrops) ? parsed.bagDrops.slice(0,BAG_GROUND_LIMIT)
      .filter(d=>d && retiredGear.includes(d.item as string)) : [];
    const validLegacyDrops=cleanBagDrops(legacyDrops.map(d=>({...d,item:'doran'})))?.length??0;
    const legacyCount=retiredGear.filter(id=>legacyEquipped?.[id]===true||legacyStored?.[id]===true).length+validLegacyDrops;
    const legacyChanged=retiredGear.some(id=>(legacyEquipped&&Object.hasOwn(legacyEquipped,id))||(legacyStored&&Object.hasOwn(legacyStored,id)))||legacyDrops.length>0;
    if(legacyChanged){
      for(const id of retiredGear){if(legacyEquipped)delete legacyEquipped[id];if(legacyStored)delete legacyStored[id];}
      if(Array.isArray(parsed.bagDrops))parsed.bagDrops=parsed.bagDrops.filter(d=>!d||!retiredGear.includes(d.item as string));
      if(typeof parsed.gold==='number'&&Number.isSafeInteger(parsed.gold+legacyCount*180))parsed.gold+=legacyCount*180;
      // Persist only the legacy item/refund migration; keep original loadSaveData returns untouched.
      try { localStorage.setItem(SAVE_KEY,JSON.stringify(parsed)); } catch { /* Save storage unavailable. */ }
    }
    normalizeIoniaGearLoadout(parsed);
    const healPercent = typeof parsed.hpPotionHealPercent === 'number' && Number.isFinite(parsed.hpPotionHealPercent)
      ? Math.max(PORO_POTION_BASE_HEAL_PERCENT, Math.min(PORO_POTION_MAX_HEAL_PERCENT, Math.floor(parsed.hpPotionHealPercent)))
      : PORO_POTION_BASE_HEAL_PERCENT;
    const { bridgeWaveKills, deathGoldPouch, manaPotions, manaPotionHealPercent, trialCards, metChampions, bagDrops, ioniaGearStored, ...stored } = parsed;
    const safePouch = sanitizeDeathGoldPouch(deathGoldPouch);
    const bagGround = cleanBagDrops(bagDrops);
    const gearStored = Object.fromEntries(IONIA_GEAR_IDS.map(id=>[id,ioniaGearStored?.[id] === true && parsed.ioniaGear?.[id] !== true]));
    const save: PlayerSaveData = {
      ...base,
      ...stored,
      ...migrateCampaignRoute(parsed,base),
      ...(safePouch ? { deathGoldPouch: safePouch } : {}),
      firstPotionGranted: typeof parsed.firstPotionGranted === 'boolean'
        ? parsed.firstPotionGranted
        : (typeof parsed.questIndex === 'number' && parsed.questIndex > 0) ||
          (typeof parsed.totalKills === 'number' && parsed.totalKills > 0) ||
          (Array.isArray(parsed.unlockedRegions) && parsed.unlockedRegions.includes('ionia_forest')),
      hpPotionHealPercent: healPercent,
      manaPotionHealPercent:migrateManaPotionPercent(manaPotionHealPercent,parsed.manaPotionBalanceVersion),
      manaPotionBalanceVersion:1,
      ...(typeof manaPotions==='number' && Number.isFinite(manaPotions) ?
        {manaPotions:normalizePotionCount(manaPotions)} : {}),
      ...(typeof trialCards === 'number' && Number.isFinite(trialCards) ? { trialCards: Math.max(0, Math.min(TRIAL_CAPACITY, Math.floor(trialCards))) } : {}),
      ...(Array.isArray(metChampions) ? { metChampions: [...new Set(metChampions.filter(isTrialChampion))] } : {}),
      ...(bagGround ? {bagDrops:bagGround} : {}),
      ...(Object.values(gearStored).some(Boolean) ? {ioniaGearStored:gearStored} : {}),
      hpPotions: typeof parsed.hpPotions === 'number' && Number.isFinite(parsed.hpPotions)
        ? normalizePotionCount(parsed.hpPotions)
        : base.hpPotions,
      shopPurchased:normalizePurchasedStock({
        hpPotions:normalizePotionCount(parsed.hpPotions),manaPotions:normalizePotionCount(parsed.manaPotions),
        trialCards:Math.min(TRIAL_CAPACITY,normalizePotionCount(parsed.trialCards)),
        firstPotionGranted:parsed.firstPotionGranted!==false,
        shopPurchased:parsed.shopPurchased,
      },true),
      shopPurchasedPrices:normalizePurchasedPotionPrices({
        hpPotions:normalizePotionCount(parsed.hpPotions),manaPotions:normalizePotionCount(parsed.manaPotions),
        trialCards:Math.min(TRIAL_CAPACITY,normalizePotionCount(parsed.trialCards)),
        firstPotionGranted:parsed.firstPotionGranted!==false,
        shopPurchased:parsed.shopPurchased,shopPurchasedPrices:parsed.shopPurchasedPrices,
      },true),
      bossesDefeated: Array.isArray(parsed.bossesDefeated) ? parsed.bossesDefeated : [],
      ...(Array.isArray(bridgeWaveKills) ? {
        bridgeWaveKills: [...new Set(bridgeWaveKills.filter((i) => Number.isInteger(i) && i >= 0 && i < REGIONS.ionia_bridge.spawns.length))],
      } : {}),
    };
    save.starterQuestCompletedIds = cleanStarterQuestIds(save.starterQuestCompletedIds);
    save.questCompletionOrder = getQuestCompletionOrder(save);
    recordQuestAcceptance(save);
    return save;
  } catch {
    return null;
  }
}

export function writeSaveData(data: PlayerSaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function clearSaveData(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}
