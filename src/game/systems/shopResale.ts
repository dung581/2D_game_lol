import type { PlayerSaveData } from '../types';
import { BAG_ITEM_LABELS, MANA_POTION_COST, HP_POTION_COST, normalizePotionCount, isGear, type BagItemId } from './bagItems';
import { TRIAL_COST } from './championTrial';
import { IONIA_GEAR, type IoniaGear } from './ioniaGear';

export type ShopConsumable='hp'|'mp'|'trial';
export type PurchasedStock=Partial<Record<ShopConsumable,number>>;
export type ShopSale={id:BagItemId;label:string;count:number;price:number;equipped:boolean};
const consumables:readonly ShopConsumable[]=['hp','mp','trial'];
type Inventory=Pick<PlayerSaveData,'hpPotions'|'manaPotions'|'trialCards'|'firstPotionGranted'|'shopPurchased'|'ioniaGear'|'ioniaGearStored'>;

export function shopOriginalPrice(id:BagItemId):number {
  return isGear(id)?IONIA_GEAR[id].cost:id==='hp'?HP_POTION_COST:id==='mp'?MANA_POTION_COST:TRIAL_COST;
}
export const shopSellPrice=(id:BagItemId)=>Math.floor(shopOriginalPrice(id)/3);
function stock(s:Inventory,id:ShopConsumable):number {
  return normalizePotionCount(id==='hp'?s.hpPotions:id==='mp'?s.manaPotions:s.trialCards);
}
/** Older campaign saves have no ledger. MP/trial are shop-only; reserve up
 * to two Poro gift potions, since their original use history is unknown. */
export function normalizePurchasedStock(s:Inventory,legacy=false):PurchasedStock {
  const ret:PurchasedStock={};
  for(const id of consumables){
    const count=stock(s,id);
    const inferred=legacy&&s.shopPurchased===undefined
      ? id==='hp'?Math.max(0,count-(s.firstPotionGranted?2:0)):count : 0;
    const n=Math.min(count,normalizePotionCount(s.shopPurchased?.[id]??inferred));
    if(n>0)ret[id]=n;
  }
  return ret;
}
function ledger(s:Inventory):PurchasedStock {return s.shopPurchased=normalizePurchasedStock(s,true);}
export function markShopPurchase(s:Inventory,id:ShopConsumable):void {
  const paid=ledger(s);paid[id]=(paid[id]??0)+1;
}
/** Consume free copies first. Returns whether the removed copy was shop bought. */
export function spendShopStock(s:Inventory,id:ShopConsumable):boolean {
  const paid=ledger(s),count=stock(s,id),n=paid[id]??0;
  if(count===0||n<count)return false;
  paid[id]=Math.max(0,n-1);
  return true;
}
export function listShopSales(s:Inventory):ShopSale[] {
  const paid=normalizePurchasedStock(s,true);
  const ids:BagItemId[]=[...consumables,...Object.keys(IONIA_GEAR) as IoniaGear[]];
  return ids.flatMap(id=>{
    const equipped=isGear(id)&&!!s.ioniaGear?.[id];
    const count=isGear(id)?Number(equipped||!!s.ioniaGearStored?.[id]):paid[id]??0;
    return count>0?[{id,label:BAG_ITEM_LABELS[id],count,price:shopSellPrice(id),equipped}]:[];
  });
}
/** Atomically remove only purchased stock and equipped/stored shop gear. */
export function removeShopSale(s:PlayerSaveData,id:BagItemId,qty:number):number|undefined {
  const entry=listShopSales(s).find(e=>e.id===id);
  if(!entry||!Number.isSafeInteger(qty)||qty<1||qty>entry.count)return;
  const gold=entry.price*qty;
  if(!Number.isSafeInteger(gold)||!Number.isSafeInteger(s.gold+gold))return;
  if(isGear(id)){
    s.ioniaGear={...s.ioniaGear,[id]:false};
    s.ioniaGearStored={...s.ioniaGearStored,[id]:false};
  }else{
    const paid=ledger(s);paid[id]=(paid[id]??0)-qty;
    if(id==='hp')s.hpPotions-=qty;
    else if(id==='mp')s.manaPotions=(s.manaPotions??0)-qty;
    else s.trialCards=(s.trialCards??0)-qty;
  }
  s.gold+=gold;
  return gold;
}
