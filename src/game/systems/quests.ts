import { cleanStarterQuestIds, ownsStarterQuestItem, STARTER_QUEST_EXP, STARTER_QUEST_GOLD, starterQuestDone, starterQuestForItem, starterQuestForNpc, type StarterQuest } from './starterQuests';
import { recordQuestAcceptance, recordQuestCompletion } from './questJournal';
import {getCampaignEnemyBaseLevel} from './encounterBalance';
import {DEV_POTION_STOCK} from './devBotGear';
import {grantBootKill} from './bootEffects';
import {markShopPurchase,spendShopStock,spendShopStockPrice,removeShopSale,shopBuyPrice,shopOriginalPrice} from './shopResale';
import { BORDER_REGION, BORDER_QUEST, BORDER_PATROL_COUNT, BORDER_FINISHED, cleanBorderWaveKills } from './borderSkirmish';
import { FALLS_QUEST, nearFallsMarker, nearFallsRope, startFallsClimb } from './spiritFalls';
import { nearbyTempleBell, nextTempleBellStep, TEMPLE_GATE_X,TEMPLE_GATE_Y, WIND_TEMPLE_QUEST } from './windTemple';
import { recordCampaignChampions, TRIAL_CAPACITY } from './championTrial';
import { BAG_GROUND_LIMIT,BAG_ITEM_LABELS,getNextManaPotionUpgrade,sanitizeManaPotionPercent,MANA_POTION_SECONDS,isBagItem,isGear,type BagAction,type BagItemId } from './bagItems';
import { changeResource } from './combatResource';
import { BRIDGE_FIGHT_X } from './bridgeEncounter';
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
  getStoryRespawnRegion,
} from '../worldData';
import { grantFirstPoroPotions } from '../save';
import { IONIA_GEAR, gearPurchasePrice, isUpgradedBoots, ownsBasicBoots, canEquipIoniaGear, equipIoniaGear, isIoniaGearEquipped, scytheKillGold, grantDarkSealKill, loseDarkSealStacks, type IoniaGear } from './ioniaGear';
import { bridgeCleared, bridgeWaveRemaining } from './bridgeWave';
import { ATAKHAN_LEGACY_KIND, ATAKHAN_QUEST, ATAKHAN_TRACE_HINT, getAtakhanTracePosition, hasPendingAtakhanTrace, isAtakhanOutroPlaying, unlockTempleFromAtakhan } from './atakhanStory';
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
  spendShopStock(ctx.save,'hp');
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

export function buyPotion(ctx: GameEngineContext, type: 'hp'|'mp'): { ok: boolean; message: string } {
  const combatLock = getNpcCombatLockReason(ctx);
  if (combatLock) return { ok: false, message: combatLock };
  if (type==='mp') {
    if (ctx.player.resource?.kind!=='mana' && (ctx.dev.isDevMode || ctx.getChampion()!=='yasuo')) return {ok:false,message:'Dạng này không mua được bình hồi năng lượng.'};
    if (!canOpenAreliaShop(ctx)) return {ok:false,message:'Hãy đứng cạnh Karma để mua.'};
    if(ctx.dev.isDevMode&&(ctx.save.manaPotions??0)>=DEV_POTION_STOCK)return {ok:false,message:'Dev: đã đủ 99 bình MP.'};
    if (!Number.isSafeInteger((ctx.save.manaPotions??0)+1)) return {ok:false,message:'Số lượng vượt phạm vi lưu trữ.'};
    const cost=shopBuyPrice('mp',ctx.save);
    if (ctx.save.gold<cost) return {ok:false,message:'Không đủ vàng.'};
    ctx.save.gold-=cost;
    markShopPurchase(ctx.save,'mp',cost);
    ctx.save.manaPotions=(ctx.save.manaPotions??0)+1;
    soundFX.playCoin();
    ctx.persistSave();
    ctx.emitHud();
    return {ok:true,message:'Đã mua Bình hồi năng lượng!'};
  }
  if (!ctx.save.firstPotionGranted) {
    return { ok: false, message: 'Hãy gặp Karma ở Làng Cổ Ionia để nhận bình máu đầu tiên.' };
  }
  if(ctx.dev.isDevMode&&ctx.save.hpPotions>=DEV_POTION_STOCK)return {ok:false,message:'Dev: đã đủ 99 bình HP.'};
  if (!Number.isSafeInteger(ctx.save.hpPotions+1)) return {ok:false,message:'Số lượng vượt phạm vi lưu trữ.'};
  const cost = shopBuyPrice('hp',ctx.save);
  if (ctx.save.gold < cost) {
    return { ok: false, message: 'Không đủ Vàng!' };
  }
  ctx.save.gold -= cost;
  markShopPurchase(ctx.save,'hp',cost);
  ctx.save.hpPotions += 1;
  soundFX.playCoin();
  ctx.persistSave();
  ctx.emitHud();
  return {
    ok: true,
    message: 'Đã mua Bình máu Poro!',
  };
}

export function upgradeManaPotion(ctx: GameEngineContext): {ok:boolean;message:string} {
  if (!canOpenAreliaShop(ctx)) return {ok:false,message:'Hãy đứng cạnh Karma để nâng cấp bình MP.'};
  if (ctx.player.resource?.kind!=='mana' && (ctx.dev.isDevMode || ctx.getChampion()!=='yasuo')) return {ok:false,message:'Dạng này không nâng cấp bình MP.'};
  const next=getNextManaPotionUpgrade(sanitizeManaPotionPercent(ctx.save.manaPotionHealPercent));
  if (!next) return {ok:false,message:'Bình MP đã đạt mức tối đa.'};
  if(ctx.save.gold<next.cost)return {ok:false,message:`Cần ${next.cost} vàng để nâng cấp bình MP.`};
  ctx.save.gold-=next.cost;ctx.save.manaPotionHealPercent=next.healPercent;
  soundFX.playLevelUp();ctx.persistSave();ctx.emitHud();
  return {ok:true,message:`Bình MP hồi ${next.healPercent}% trong 6 giây!`};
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
  soundFX.playLevelUp();
  ctx.persistSave();
  ctx.emitHud();
  return { ok: true, message: `Bình máu hồi ${next.healPercent}% HP trong 6 giây!` };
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

function completeStarterQuest(ctx:GameEngineContext,q:StarterQuest):boolean {
  const save=ctx.save;
  if(ctx.dev.isDevMode||starterQuestDone(save,q)||!save.questAcceptedIds?.includes(q.id)||!ownsStarterQuestItem(save,q))return false;
  recordQuestCompletion(save,q.id);
  save.starterQuestCompletedIds=[...cleanStarterQuestIds(save.starterQuestCompletedIds),q.id];
  recordQuestAcceptance(save);
  save.gold+=STARTER_QUEST_GOLD;
  grantExp(ctx,STARTER_QUEST_EXP);
  ctx.showBanner(`Hoàn thành: ${q.title} · +${STARTER_QUEST_GOLD} vàng · +${STARTER_QUEST_EXP} EXP`);
  return true;
}

function acceptStarterQuest(ctx:GameEngineContext,npc:NpcId):void {
  if(ctx.dev.isDevMode||ctx.save.currentRegion!=='ionia_village')return;
  const q=starterQuestForNpc(npc);
  if(!q||starterQuestDone(ctx.save,q))return;
  const alreadyAccepted=ctx.save.questAcceptedIds?.includes(q.id);
  if(!alreadyAccepted){
    ctx.save.questAcceptedIds=[...(ctx.save.questAcceptedIds??[]),q.id];
    recordQuestAcceptance(ctx.save);
  }
  const completed=completeStarterQuest(ctx,q);
  if(!alreadyAccepted||completed){
    ctx.persistSave();ctx.emitHud();
  }
}

export function buyIoniaGear(ctx: GameEngineContext, key: IoniaGear): { ok: boolean; message: string } {
  if (!isGear(key)) return {ok:false,message:'Trang bị không còn bán.'};
  if(ctx.player.hp<=0||getNpcCombatLockReason(ctx))return {ok:false,message:'Hãy mua trang bị ngoài giao chiến.'};
  const item = IONIA_GEAR[key];
  if (ctx.gameState !== 'PLAYING' || ctx.save.currentRegion !== 'ionia_village'
    || getNearbyInteraction(ctx).npcId !== item.merchant) return { ok: false, message: 'Đứng cạnh đúng cửa hàng để mua.' };
  if ((key==='doranRing'||key==='darkSeal')&&!canOpenAreliaShop(ctx)) return {ok:false,message:'Hãy đứng gần Karma và hoàn thành trò chuyện đầu tiên.'};
  if (ctx.save.level < item.minLevel) return { ok: false, message: `Cần cấp ${item.minLevel} để mua trang bị.` };
  if (ctx.save.ioniaGear?.[key] || ctx.save.ioniaGearStored?.[key]) return { ok: false, message: 'Đã sở hữu trang bị này.' };
  if(!canEquipIoniaGear(ctx.save.ioniaGear,key))return {ok:false,message:'Đã đủ 6 trang bị; hãy gỡ một món trước.'};
  const cost=gearPurchasePrice(key,ctx.save);
  if (ctx.save.gold < cost) return { ok: false, message: 'Không đủ vàng.' };
  ctx.save.gold -= cost;
  if(isUpgradedBoots(key)&&ownsBasicBoots(ctx.save)){
    ctx.save.ioniaGear={...ctx.save.ioniaGear,boots:false};
    ctx.save.ioniaGearStored={...ctx.save.ioniaGearStored,boots:false};
  }
  if(item.slot==='boots')ctx.bootProc=undefined;
  const previous=equipIoniaGear(ctx.save,key);
  if(key==='darkSeal')ctx.save.darkSealStacks=0;
  if(item.slot==='advanced'){ctx.doranHelmet=undefined;ctx.scytheProc=undefined;ctx.recalcPlayerStats();}
  if(previous==='doranRing')ctx.doranRingRecovery=undefined;
  soundFX.playCoin();
  const starterQuest=starterQuestForItem(key);
  const completed=starterQuest ? completeStarterQuest(ctx,starterQuest) : false;
  ctx.persistSave();
  ctx.emitHud();
  const purchaseMessage=previous?`Đã trang bị ${item.title}; ${IONIA_GEAR[previous].title} về ba lô.`:`Đã trang bị ${item.title}.`;
  return { ok: true, message: completed?`${purchaseMessage} Nhận +${STARTER_QUEST_GOLD} vàng, +${STARTER_QUEST_EXP} EXP.`:purchaseMessage };
}

/** Only merchants in the village can buy back possessions. */
export function sellShopItem(ctx:GameEngineContext,item:BagItemId,quantity:number):{ok:boolean;message:string} {
  const npcId=getNearbyInteraction(ctx).npcId;
  if(ctx.gameState!=='PLAYING'||ctx.player.hp<=0||ctx.save.currentRegion!=='ionia_village'||getNpcCombatLockReason(ctx)||
    !['merchant_hayun','merchant_arelia','merchant_shen','merchant_irelia'].includes(npcId??'')||
    (npcId==='merchant_arelia'&&!ctx.save.firstPotionGranted&&!ctx.dev.isDevMode))return {ok:false,message:'Hãy mở cửa hàng khi đứng cạnh NPC và ngoài giao chiến.'};
  if(!isBagItem(item))return {ok:false,message:'Vật phẩm không hợp lệ.'};
  const gold=removeShopSale(ctx.save,item,quantity);
  if(gold===undefined)return {ok:false,message:'Không có đủ vật phẩm mua từ cửa hàng để bán.'};
  if(isGear(item)){if(IONIA_GEAR[item].slot==='boots')ctx.bootProc=undefined;if(!isIoniaGearEquipped(ctx.save.ioniaGear,'doranRing'))ctx.doranRingRecovery=undefined;if(!isIoniaGearEquipped(ctx.save.ioniaGear,'doranHelmet'))ctx.doranHelmet=undefined;if(!isIoniaGearEquipped(ctx.save.ioniaGear,'scythe'))ctx.scytheProc=undefined;ctx.scytheProc=undefined;ctx.recalcPlayerStats();}
  soundFX.playCoin();ctx.persistSave();ctx.emitHud();
  return {ok:true,message:`Đã bán ${quantity} × ${BAG_ITEM_LABELS[item]} · +${gold} vàng.`};
}

export function canOpenIreliaShop(ctx: GameEngineContext): boolean {
  return ctx.gameState === 'PLAYING' && getNearbyInteraction(ctx).npcId === 'merchant_irelia';
}

export function canOpenShenShop(ctx: GameEngineContext): boolean {
  return ctx.gameState === 'PLAYING' && getNearbyInteraction(ctx).npcId === 'merchant_shen';
}

export function canOpenHayunShop(ctx: GameEngineContext): boolean {
  return ctx.gameState === 'PLAYING' && ctx.save.currentRegion === 'ionia_village' &&
    getNearbyInteraction(ctx).npcId === 'merchant_hayun';
}

export function buyTrialCard(_ctx: GameEngineContext): { ok: boolean; message: string } {
  return {ok:false,message:'Thẻ Thử Tướng không còn bán trong cửa hàng.'};
}

export function canOpenAreliaShop(ctx: GameEngineContext): boolean {
  if (ctx.gameState !== 'PLAYING' || ctx.save.currentRegion !== 'ionia_village' ||
      (!ctx.save.firstPotionGranted && !ctx.dev.isDevMode) || getNpcCombatLockReason(ctx)) return false;
  const p=ctx.player;
  return REGIONS.ionia_village.npcs.some(npc=>npc.id==='merchant_arelia' &&
    Math.hypot(npc.x-p.x-p.w/2,npc.y-p.y-p.h)<=95);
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
  if (!ctx.dev.isDevMode && portal.targetRegion === 'ionia_wind_temple' &&
      !ctx.save.bossesDefeated.some(kind=>kind==='boss_yone'||kind===ATAKHAN_LEGACY_KIND))
    return 'Thắng Yone để mở đường vào đền';
  if (!ctx.dev.isDevMode && portal.targetRegion==='ionia_spirit_falls' && !ctx.save.templeBellsSolved)
    return 'Giải phong ấn ba chuông trước';
  if (!ctx.dev.isDevMode && portal.targetRegion===BORDER_REGION && !ctx.save.spiritFallsCleared)
    return 'Tìm mốc đường ở Thác Linh Thủy trước';
  if (!ctx.dev.isDevMode && (portal.targetRegion==='noxus_bastion'||portal.targetRegion==='shurima_ruins') && !ctx.save.borderSkirmishCleared)
    return 'Gặp Irelia và hoàn thành phòng tuyến Cổng Biên Ionia';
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
  if (!ctx.dev.isDevMode && regionId==='ionia_spirit_falls' && !ctx.save.templeBellsSolved) {
    ctx.showBanner('Giải phong ấn ba chuông trước.');
    return false;
  }
  if (!ctx.dev.isDevMode && regionId===BORDER_REGION && !ctx.save.spiritFallsCleared) {
    ctx.showBanner('Tìm mốc đường ở Thác Linh Thủy trước.');
    return false;
  }
  if (!ctx.dev.isDevMode && (regionId==='noxus_bastion'||regionId==='shurima_ruins') && !ctx.save.borderSkirmishCleared) {
    ctx.showBanner('Gặp Irelia và hoàn thành phòng tuyến Cổng Biên Ionia.');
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

export function useManaPotion(ctx:GameEngineContext):boolean {
  const p=ctx.player;
  if (ctx.gameState!=='PLAYING' || p.hp<=0 || p.resource?.kind!=='mana' || p.resource.current>=p.resource.max ||
      (ctx.save.manaPotions??0)<=0 || (p.manaPotionCooldown??0)>0) return false;
  spendShopStock(ctx.save,'mp');
  ctx.save.manaPotions=(ctx.save.manaPotions??0)-1;
  p.manaPotionCooldown=p.maxPotionCooldown;
  p.manaPotionRegen=(p.manaPotionRegen??0)+MANA_POTION_SECONDS;
  p.manaPotionRegenMaxDuration=(p.manaPotionRegenMaxDuration??0)+MANA_POTION_SECONDS;
  soundFX.playPotion();
  spawnFloatingText(ctx,p.x+p.w/2,p.y-16,'HỒI NĂNG LƯỢNG · 6s','#38bdf8',.78);
  ctx.persistSave();ctx.emitHud();
  return true;
}

export function tickManaPotion(ctx:GameEngineContext,dt:number):void {
  const p=ctx.player;
  p.manaPotionCooldown=Math.max(0,(p.manaPotionCooldown??0)-dt);
  if(p.resource?.kind!=='mana'){p.manaPotionRegen=p.manaPotionRegenTickTimer=p.manaPotionRegenMaxDuration=0;return;}
  const slice=Math.min(dt,p.manaPotionRegen??0);
  if(slice<=0)return;
  p.manaPotionRegen=Math.max(0,(p.manaPotionRegen??0)-slice);
  p.manaPotionRegenTickTimer=(p.manaPotionRegenTickTimer??0)+slice;
  while(p.manaPotionRegenTickTimer>=1-1e-6){
    p.manaPotionRegenTickTimer=Math.max(0,p.manaPotionRegenTickTimer-1);
    const before=p.resource.current;
    changeResource(p.resource,p.resource.max*sanitizeManaPotionPercent(ctx.save.manaPotionHealPercent)/100/MANA_POTION_SECONDS);
    const restored=p.resource.current-before;
    if(restored>0)spawnFloatingText(ctx,p.x+p.w/2,p.y-12,`+${Math.round(restored)} MP`,'#38bdf8',.78);
  }
  if((p.manaPotionRegen??0)<=1e-8)p.manaPotionRegen=p.manaPotionRegenTickTimer=p.manaPotionRegenMaxDuration=0;
}

export function actOnBagItem(ctx:GameEngineContext,item:BagItemId,action:BagAction):{ok:boolean;message:string} {
  if (!isBagItem(item)||ctx.gameState!=='PLAYING'||ctx.player.hp<=0) return {ok:false,message:'Chưa thể thao tác.'};
  if (action==='use' && item==='mp') return useManaPotion(ctx)?{ok:true,message:'Đang hồi năng lượng.'}:{ok:false,message:'Không thể dùng bình lúc này.'};
  if (action==='use' && item==='hp') {
    const before=ctx.save.hpPotions;useHpPotion(ctx);
    return ctx.save.hpPotions<before ? {ok:true,message:'Đang hồi máu.'}:{ok:false,message:'Không thể dùng bình lúc này.'};
  }
  const locked=getNpcCombatLockReason(ctx);
  if (locked) return {ok:false,message:'Không thể đổi hoặc thả đồ khi đang giao chiến.'};
  if ((action==='equip'||action==='unequip') && isGear(item)) {
    const equip=action==='equip';
    if (equip && ctx.save.level < IONIA_GEAR[item].minLevel) return {ok:false,message:`Cần cấp ${IONIA_GEAR[item].minLevel} để trang bị.`};
    if (equip ? !ctx.save.ioniaGearStored?.[item] : !ctx.save.ioniaGear?.[item]) return {ok:false,message:'Không có trang bị phù hợp.'};
    if(equip&&!canEquipIoniaGear(ctx.save.ioniaGear,item))return {ok:false,message:'Đã đủ 6 trang bị; hãy gỡ một món trước.'};
    const previous=equip?equipIoniaGear(ctx.save,item):undefined;
    if(!equip){
      ctx.save.ioniaGear={...ctx.save.ioniaGear,[item]:false};
      ctx.save.ioniaGearStored={...ctx.save.ioniaGearStored,[item]:true};
    }
    if(!isIoniaGearEquipped(ctx.save.ioniaGear,'doranRing'))ctx.doranRingRecovery=undefined;
    if(IONIA_GEAR[item].slot==='boots')ctx.bootProc=undefined;
    if(IONIA_GEAR[item].slot==='advanced'){ctx.doranHelmet=undefined;ctx.scytheProc=undefined;ctx.recalcPlayerStats();}
    ctx.persistSave();ctx.emitHud();
    return {ok:true,message:equip?(previous?`Đã đổi trang bị; ${IONIA_GEAR[previous].title} về ba lô.`:'Đã trang bị.'):'Đã gỡ vào ba lô.'};
  }
  if (action==='drop') {
    const p=ctx.player,region=REGIONS[ctx.save.currentRegion], x=p.x+p.w/2;
    const span=getWalkableSpanAt(region,x,p.y+p.h,p.w);
    if (!p.onGround||!span) return {ok:false,message:'Hãy đứng trên sàn rồi thả vật phẩm.'};
    if ((ctx.save.bagDrops?.length??0)>=BAG_GROUND_LIMIT) return {ok:false,message:'Đã có quá nhiều vật phẩm dưới đất.'};
    let shopPurchased=false;let shopPrice:number|undefined;
    if (isGear(item)) {
      if (ctx.save.ioniaGear?.[item]) return {ok:false,message:'Gỡ trang bị trước khi thả.'};
      if (!ctx.save.ioniaGearStored?.[item]) return {ok:false,message:'Không có vật phẩm.'};
      ctx.save.ioniaGearStored={...ctx.save.ioniaGearStored,[item]:false};
      if(item==='darkSeal')loseDarkSealStacks(ctx.save);
    } else if (item==='hp' && ctx.save.hpPotions>0) {shopPrice=spendShopStockPrice(ctx.save,item);shopPurchased=shopPrice!==undefined;ctx.save.hpPotions--;}
    else if (item==='mp' && (ctx.save.manaPotions??0)>0) {shopPrice=spendShopStockPrice(ctx.save,item);shopPurchased=shopPrice!==undefined;ctx.save.manaPotions=(ctx.save.manaPotions??0)-1;}
    else if (item==='trial' && (ctx.save.trialCards??0)>0) {shopPrice=spendShopStockPrice(ctx.save,item);shopPurchased=shopPrice!==undefined;ctx.save.trialCards=(ctx.save.trialCards??0)-1;}
    else return {ok:false,message:'Không có vật phẩm.'};
    const at=Math.max(span.minCenter,Math.min(span.maxCenter,x+p.facing*25));
    (ctx.save.bagDrops??=[]).push({item,regionId:region.id,x:at,y:span.y,shopPurchased,...(shopPrice!==undefined?{shopPrice}:{})});
    ctx.persistSave();ctx.emitHud();
    return {ok:true,message:`Đã thả ${BAG_ITEM_LABELS[item]}. Đến gần và bấm F để nhặt.`};
  }
  return {ok:false,message:'Vật phẩm không hỗ trợ thao tác này.'};
}

export function nearbyBagDrop(ctx:GameEngineContext):number {
  const p=ctx.player;
  return ctx.save.bagDrops?.findIndex(d=>d.regionId===ctx.save.currentRegion &&
    Math.hypot(d.x-p.x-p.w/2,d.y-p.y-p.h)<=64) ?? -1;
}

export function pickUpBagDrop(ctx:GameEngineContext):boolean {
  const index=nearbyBagDrop(ctx),d=ctx.save.bagDrops?.[index];
  if (!d) return false;
  const item=d.item;
  if (item==='mp') {
    if((ctx.player.resource?.kind!=='mana' && (ctx.dev.isDevMode || ctx.getChampion()!=='yasuo'))) return false;
    if(ctx.dev.isDevMode&&(ctx.save.manaPotions??0)>=DEV_POTION_STOCK)return false;
    if(!Number.isSafeInteger((ctx.save.manaPotions??0)+1))return false;
    if(d.shopPurchased)markShopPurchase(ctx.save,item,d.shopPrice??shopOriginalPrice(item));
    ctx.save.manaPotions=(ctx.save.manaPotions??0)+1;
  } else if(item==='hp') {
    if(ctx.dev.isDevMode&&ctx.save.hpPotions>=DEV_POTION_STOCK)return false;
    if(!Number.isSafeInteger(ctx.save.hpPotions+1))return false;
    if(d.shopPurchased)markShopPurchase(ctx.save,item,d.shopPrice??shopOriginalPrice(item));
    ctx.save.hpPotions++;
  } else if (item==='trial') {
    if ((ctx.save.trialCards??0)>=TRIAL_CAPACITY) return false;
    if(d.shopPurchased)markShopPurchase(ctx.save,item,d.shopPrice??shopOriginalPrice(item));
    ctx.save.trialCards=(ctx.save.trialCards??0)+1;
  } else {
    if(ctx.save.ioniaGear?.[item]||ctx.save.ioniaGearStored?.[item]) return false;
    ctx.save.ioniaGearStored={...ctx.save.ioniaGearStored,[item]:true};
  }
  ctx.save.bagDrops!.splice(index,1);
  soundFX.playCoin();ctx.showBanner(`Đã nhặt ${BAG_ITEM_LABELS[item]}.`);ctx.persistSave();ctx.emitHud();
  return true;
}

export function tryInteract(ctx: GameEngineContext): void {
  const region = REGIONS[ctx.save.currentRegion];
  const px = ctx.player.x + ctx.player.w / 2;
  const py = ctx.player.y + ctx.player.h;
  const trace = getAtakhanTracePosition(region, ctx.save, ctx.dev.isDevMode);
  if (trace && !isAtakhanOutroPlaying(ctx) && Math.hypot(trace.x - px, trace.y - py) <= 95) {
    unlockTempleFromAtakhan(ctx);
    return;
  }

  if (ctx.fallsClimb) return;
  if (recoverDeathGold(ctx) || pickUpBagDrop(ctx)) return;
  const rope=nearFallsRope(ctx);
  if (rope) {
    if (startFallsClimb(ctx,rope)) {soundFX.playUiClick();ctx.emitHud();}
    return;
  }
  if (nearFallsMarker(ctx)) {
    if (ctx.dev.isDevMode || ctx.save.spiritFallsCleared) {
      ctx.showBanner('Mốc đường Ionia · Đi theo cổng phía đông tới Cổng Biên Ionia.');
    } else if (QUESTS[ctx.save.questIndex]?.id===FALLS_QUEST) {
      ctx.save.spiritFallsCleared=true;
      completeCurrentQuest(ctx);
      ctx.emitHud();
    }
    return;
  }

  const bell=nearbyTempleBell(ctx);
  if (bell) {
    if (ctx.save.templeBellsSolved || ctx.templeBellStep===3) return;
    if (!ctx.save.templeQuestAccepted && !ctx.dev.isDevMode) {
      ctx.showBanner('Gặp Shen ở cửa đền để tìm hiểu phong ấn.');
      return;
    }
    const step=nextTempleBellStep(ctx.templeBellStep??0,bell.id);
    ctx.templeBellStep=step;
    (ctx.templeBellRings??={})[bell.id]=ctx.time;
    soundFX.playTempleBell(bell.note,step>0);
    if (step===3) {
      if (!ctx.dev.isDevMode) ctx.save.templeBellsSolved=true;
      if (!ctx.dev.isDevMode && QUESTS[ctx.save.questIndex]?.id===WIND_TEMPLE_QUEST) {
        ctx.save.questKills=step;
        completeCurrentQuest(ctx);
      } else ctx.showBanner('Ba chuông hòa nhịp. Phong ấn đã mở!');
    } else {
      if (QUESTS[ctx.save.questIndex]?.id===WIND_TEMPLE_QUEST) ctx.save.questKills=step;
      ctx.showBanner(step ? `Tiếng chuông hòa nhịp · ${step}/3` : 'Sai nhịp. Ba chuông trở lại ban đầu.');
    }
    ctx.persistSave();ctx.emitHud();
    return;
  }

  if (region.id==='ionia_wind_temple' && !ctx.save.templeBellsSolved && ctx.templeBellStep!==3 && Math.abs(TEMPLE_GATE_X-px)<82 && Math.abs(TEMPLE_GATE_Y-py)<62) {
    ctx.showBanner(ctx.save.templeBellsSolved || ctx.templeBellStep===3
      ? 'Phong ấn đã mở. Đi qua cửa đá tới Thác Linh Thủy.'
      : 'Cửa đá vẫn bị phong ấn. Hãy tìm ba chiếc chuông.');
    return;
  }

  for (const npc of region.npcs) {
    if (Math.hypot(npc.x - px, npc.y - py) <= 95) {
      const combatLock = getNpcCombatLockReason(ctx);
      if (combatLock) return; // Hide NPC interaction during combat; no obstructive banner.
      if (npc.id === 'merchant_shen' || npc.id === 'temple_shen') recordCampaignChampions(ctx, 'shen');
      if (npc.id === 'temple_shen' && !ctx.dev.isDevMode && !ctx.save.templeQuestAccepted) {
        ctx.save.templeQuestAccepted=true;
        recordQuestAcceptance(ctx.save);
        ctx.persistSave();
        ctx.emitHud();
      }
      if (npc.id === 'merchant_irelia' || npc.id==='border_irelia') recordCampaignChampions(ctx, 'irelia');
      if (npc.id==='border_irelia' && !ctx.dev.isDevMode && QUESTS[ctx.save.questIndex]?.id===BORDER_QUEST) {
        ctx.save.borderQuestAccepted=true;
        recordQuestAcceptance(ctx.save);
        ctx.save.questKills=cleanBorderWaveKills(ctx.save.borderWaveKills).length;
        if (ctx.save.questKills>=BORDER_PATROL_COUNT) completeCurrentQuest(ctx);
        ctx.persistSave();ctx.emitHud();
      }
      if (npc.id === 'merchant_arelia') recordCampaignChampions(ctx, 'karma');
      acceptStarterQuest(ctx,npc.id);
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
  const bagDrop=ctx.save.bagDrops?.[nearbyBagDrop(ctx)];
  if (bagDrop) return {prompt:`[F] Nhặt ${BAG_ITEM_LABELS[bagDrop.item]}`,npcId:null};

  if (ctx.fallsClimb) return {prompt:null,npcId:null};
  const rope=nearFallsRope(ctx);
  if (rope) return {prompt:rope==='up'?'[F] Bám dây lên đỉnh thác':'[F] Bám dây xuống chân thác',npcId:null};
  if (nearFallsMarker(ctx)) return {prompt:'[F] Kiểm tra mốc đường bên kia thác',npcId:null};
  const bell=nearbyTempleBell(ctx);
  if (bell && !ctx.save.templeBellsSolved && ctx.templeBellStep!==3)
    return {prompt: `[F] Rung Chuông ${bell.label}`,npcId:null};
  if (region.id==='ionia_wind_temple' && !ctx.save.templeBellsSolved && ctx.templeBellStep!==3 && Math.abs(TEMPLE_GATE_X-px)<82 && Math.abs(TEMPLE_GATE_Y-py)<62)
    return {prompt:ctx.save.templeBellsSolved || ctx.templeBellStep===3 ? 'Phong ấn đã mở' : 'Cửa đá đang bị phong ấn',npcId:null};

  for (const npc of region.npcs) {
    if (Math.hypot(npc.x - px, npc.y - py) <= 95) {
      const combatLock = getNpcCombatLockReason(ctx);
      if (combatLock) return { prompt: null, npcId: null };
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
    grantExp(ctx, q.rewardExp * ((q.id===WIND_TEMPLE_QUEST || q.id===FALLS_QUEST || q.id===BORDER_QUEST) ? 1 : REGION_EXP_MULTIPLIER[ctx.save.currentRegion] ?? 1));
    if (isRavineQuest) ctx.save.ravineQuestRewardClaimed = true;
  }

  if (q.unlocksRegion && !ctx.save.unlockedRegions.includes(q.unlocksRegion)) {
    ctx.save.unlockedRegions.push(q.unlocksRegion);
  }

  if (q.id===BORDER_QUEST) {
    ctx.save.borderSkirmishCleared=true;
    ctx.save.borderQuestAccepted=true;
  }
  recordQuestCompletion(ctx.save, q.id);
  ctx.save.questIndex += 1;
  ctx.save.questKills = 0;
  recordQuestAcceptance(ctx.save);
  soundFX.playLevelUp();

  if (q.id === ATAKHAN_QUEST) {
    ctx.showBanner('Yone: Vệt bóng còn vương ở Đền Ba Chuông Gió. Hãy tìm nó trong đền.');
  } else if (q.id === BORDER_QUEST) {
    ctx.showBanner(BORDER_FINISHED);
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

  // The player may defeat Yone before the five spirits; that win must still count later.
  if (q.id === 'q_ionia_spirits' && ctx.save.bossesDefeated.includes('boss_yone')
      && QUESTS[ctx.save.questIndex]?.id === ATAKHAN_QUEST) {
    completeCurrentQuest(ctx);
    return;
  }

  if (QUESTS[ctx.save.questIndex]?.id===WIND_TEMPLE_QUEST && ctx.save.templeBellsSolved) {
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

  if(!e.isDummy)grantBootKill(ctx,e.isBoss);
  if (ctx.dev.isDevMode) {
    spawnBurst(ctx, e.x + e.w / 2, e.y + e.h / 2, e.isBoss ? '#fbbf24' : '#5eead4', e.isBoss ? 24 : 12, 210);
    if (e.bot) ctx.showBanner(`Đã hạ ${e.name}`);
    ctx.emitHud();
    return;
  }

  const region = REGIONS[ctx.save.currentRegion];
  const spawnDef = region.spawns[e.spawnIndex];
  if (spawnDef && e.kind !== ATAKHAN_LEGACY_KIND && e.kind !== 'boss_yone') {
    if (region.id===BORDER_REGION && (spawnDef.kind==='noxus_trooper'||spawnDef.kind==='noxus_cannoneer')) {
      ctx.save.borderWaveKills=cleanBorderWaveKills([...(ctx.save.borderWaveKills??[]),e.spawnIndex]);
    } else if (region.id === 'ionia_bridge' && !bridgeCleared(ctx.save)) {
      const killed = ctx.save.bridgeWaveKills ??= [];
      if (!killed.includes(e.spawnIndex)) killed.push(e.spawnIndex);
    } else {
      ctx.respawnTimers.push({ spawnIndex: e.spawnIndex, timer: spawnDef.respawnSec });
    }
  }

  // Extra gold is paid once, directly, rather than rounded across coin drops.
  const scytheBonus = !e.isDummy && (e.isBoss || !e.bot) ? scytheKillGold(ctx.save.ioniaGear,e.isBoss,ctx.save.level,Math.min(e.level??Infinity,getCampaignEnemyBaseLevel(region.id,e.kind))) : 0;
  if(scytheBonus>0){
    ctx.save.gold+=scytheBonus;
    ctx.scytheProc={gold:scytheBonus,until:ctx.time+1.5};
    spawnFloatingText(ctx,e.x+e.w/2,e.y-16,`+${scytheBonus} vàng · Lưỡi hái`,'#facc15',.8);
  }
  const sealBonus=!e.isDummy&&(e.isBoss||!e.bot)?grantDarkSealKill(ctx.save,e.isBoss):0;
  if(sealBonus>0)spawnFloatingText(ctx,e.x+e.w/2,e.y-30,`+${sealBonus.toLocaleString('vi-VN')} SMPT`,'#c084fc',.8);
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
      if (e.kind==='boss_yone' && !ctx.save.unlockedRegions.includes('ionia_wind_temple')) ctx.save.unlockedRegions.push('ionia_wind_temple');
    }
    ctx.showBanner(`Đã hạ gục ${e.name}!`);
  }

  const activeQuest = QUESTS[ctx.save.questIndex];
  const matchesPrologue =
    ctx.save.questIndex === 0 &&
    (e.kind === 'wasteland_stalker' || e.kind === 'wasteland_scout');
  if (activeQuest?.id===BORDER_QUEST && region.id===BORDER_REGION && ctx.save.borderQuestAccepted) {
    ctx.save.questKills=cleanBorderWaveKills(ctx.save.borderWaveKills).length;
    if (ctx.save.questKills>=BORDER_PATROL_COUNT) completeCurrentQuest(ctx);
  } else if (activeQuest && (activeQuest.targetEnemyKind === e.kind || matchesPrologue) &&
      (activeQuest.id!=='q_noxus_troopers'||region.id==='noxus_bastion')) {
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
  const retryAtakhan = !ctx.dev.isDevMode && ctx.save.currentRegion === 'ionia_bridge' &&
    !!ctx.bridgeAssist?.phase && !ctx.bridgeAssist.enemy.dead && !bridgeCleared(ctx.save);
  soundFX.playPortal();
  resetPlayerCombatState(ctx);
  ctx.recalcPlayerStats(true);
  const retryRavine = !ctx.dev.isDevMode && ctx.save.currentRegion === 'wasteland_prologue';
  const targetRegion = retryAtakhan ? 'ionia_bridge' : retryRavine ? 'wasteland_prologue' : getStoryRespawnRegion(ctx.save.unlockedRegions);
  const checkpoint = retryAtakhan ? {x:BRIDGE_FIGHT_X-ctx.player.w/2-55,y:REGIONS.ionia_bridge.groundY} : undefined;
  ctx.loadRegion(targetRegion,checkpoint);
  ctx.setGameState('PLAYING');
  ctx.showBanner(
    retryAtakhan ? 'Cầu Gió · Thử lại trận Atakhan'
      : retryRavine ? 'Đèo Gió · Thử lại từ đầu, giữ nguyên cấp và kinh nghiệm'
      : targetRegion === 'ionia_village' ? 'Hồi sinh tại Làng Cổ Ionia'
      : 'Hồi sinh tại Đèo Gió Hoang Vắng'
  );
}

export { PORO_POTION_BASE_HEAL_PERCENT };
