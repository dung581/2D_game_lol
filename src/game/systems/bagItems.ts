import type { RegionId } from '../types';
import { REGIONS, getNextPoroPotionUpgrade } from '../worldData';
import { IONIA_GEAR, type IoniaGear } from './ioniaGear';

export const MANA_POTION_ICON_SRC='/assets/items/mana-potion.png';
export const MANA_POTION_COST=40;
export const DEV_MANA_POTION_STARTING_STOCK=99;
export const MANA_POTION_BASE_HEAL_PERCENT=20;
export const MANA_POTION_MAX_HEAL_PERCENT=32;
export const MANA_POTION_SECONDS=6;
export const MANA_POTION_RESTORE=.20;
export function sanitizeManaPotionPercent(value:unknown):number {
  return typeof value==='number'&&Number.isFinite(value)?Math.max(MANA_POTION_BASE_HEAL_PERCENT,Math.min(MANA_POTION_MAX_HEAL_PERCENT,Math.floor(value))):MANA_POTION_BASE_HEAL_PERCENT;
}
/** Reject malformed quantities without imposing a gameplay capacity. */
export function normalizePotionCount(value:unknown):number {
  return typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(value))):0;
}
export function getNextManaPotionUpgrade(percent:number){
  const tier=getNextPoroPotionUpgrade(sanitizeManaPotionPercent(percent)-12);
  return tier?{...tier,healPercent:tier.healPercent+12}:null;
}
export const BAG_GROUND_LIMIT=36;
export type BagItemId='hp'|'mp'|'trial'|IoniaGear;
export type BagGroundDrop={item:BagItemId;regionId:RegionId;x:number;y:number};
export type BagAction='use'|'equip'|'unequip'|'drop';
export const BAG_ITEM_LABELS:Record<BagItemId,string>={hp:'Bình máu Poro',mp:'Bình hồi năng lượng',trial:'Thẻ Thử Tướng',blade:IONIA_GEAR.blade.title,guard:IONIA_GEAR.guard.title};
export function isGear(id:BagItemId):id is IoniaGear {return id==='blade'||id==='guard';}
export function isBagItem(id:unknown):id is BagItemId {return id==='hp'||id==='mp'||id==='trial'||id==='blade'||id==='guard';}
export function cleanBagDrops(raw:unknown):BagGroundDrop[]|undefined {
  if(!Array.isArray(raw)) return;
  const result:BagGroundDrop[]=[];
  for(const d of raw.slice(0,BAG_GROUND_LIMIT)) {
    if(!d||!isBagItem(d.item)||!Object.hasOwn(REGIONS,d.regionId)||!Number.isFinite(d.x)||!Number.isFinite(d.y)) continue;
    const region=REGIONS[d.regionId as RegionId];
    if(d.x<0||d.x>region.width||d.y<0||d.y>region.height) continue;
    result.push({item:d.item,regionId:d.regionId,x:d.x,y:d.y});
  }
  return result.length ? result : undefined;
}
