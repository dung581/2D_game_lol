import type { PlayerSaveData } from '../types';
import { BAG_ITEM_LABELS, MANA_POTION_COST, HP_POTION_COST, normalizePotionCount, isGear, potionBuyPrice, validPotionPaidPrice, type PotionId, type BagItemId } from './bagItems';
import { TRIAL_COST } from './championTrial';
import { IONIA_GEAR, gearPurchasePrice, normalizeIoniaGearLoadout, isIoniaGearEquipped, loseDarkSealStacks, type IoniaGear } from './ioniaGear';

export type ShopConsumable='hp'|'mp'|'trial';
export type PurchasedStock=Partial<Record<ShopConsumable,number>>;
export type PurchasedPotionPrices=Partial<Record<PotionId,Record<number,number>>>;
type PriceLot={paid:number;count:number};
export type ShopSale={id:BagItemId;label:string;count:number;price:number;maxPrice:number;equipped:boolean;lots:PriceLot[]};
const consumables:readonly ShopConsumable[]=['hp','mp','trial'];
const potions:readonly PotionId[]=['hp','mp'];
type Inventory=Pick<PlayerSaveData,'hpPotions'|'manaPotions'|'trialCards'|'firstPotionGranted'|'shopPurchased'|'ioniaGear'|'ioniaGearStored'> &
 Partial<Pick<PlayerSaveData,'hpPotionHealPercent'|'manaPotionHealPercent'|'shopPurchasedPrices'>>;

export function shopOriginalPrice(id:BagItemId):number {
  return isGear(id)?IONIA_GEAR[id].cost:id==='hp'?HP_POTION_COST:id==='mp'?MANA_POTION_COST:TRIAL_COST;
}
export function shopBuyPrice(id:BagItemId,s:Partial<Inventory>):number {
  return id==='hp'?potionBuyPrice('hp',s.hpPotionHealPercent):id==='mp'?potionBuyPrice('mp',s.manaPotionHealPercent):isGear(id)?gearPurchasePrice(id,s):shopOriginalPrice(id);
}
export const shopSellPrice=(id:BagItemId)=>Math.floor(shopOriginalPrice(id)/3);
function stock(s:Inventory,id:ShopConsumable):number {
  return normalizePotionCount(id==='hp'?s.hpPotions:id==='mp'?s.manaPotions:s.trialCards);
}
/** Older campaign saves have no ledger. Reserve up to two Poro gift potions. */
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
/** Bounded 13 price buckets per potion. Missing legacy paid copies use the old fixed price. */
export function normalizePurchasedPotionPrices(s:Inventory,legacy=false):PurchasedPotionPrices {
  const paid=normalizePurchasedStock(s,legacy),ret:PurchasedPotionPrices={};
  for(const id of potions){
    let left=paid[id]??0;
    if(!left)continue;
    const lots:Record<number,number>={};
    const source=s.shopPurchasedPrices?.[id];
    for(const [raw,count] of Object.entries(source??{})){
      const price=Number(raw);
      if(!validPotionPaidPrice(id,price)||String(price)!==raw)continue;
      const n=Math.min(left,normalizePotionCount(count));
      if(n>0){lots[price]=n;left-=n;}
      if(left===0)break;
    }
    const base=shopOriginalPrice(id);
    if(left>0)lots[base]=(lots[base]??0)+left;
    ret[id]=lots;
  }
  return ret;
}
function ledger(s:Inventory):PurchasedStock {
  const paid=normalizePurchasedStock(s,true);
  s.shopPurchasedPrices=normalizePurchasedPotionPrices(s,true);
  return s.shopPurchased=paid;
}
function priceLots(id:ShopConsumable,s:Inventory):PriceLot[]{
  return id==='trial'?[{paid:TRIAL_COST,count:normalizePurchasedStock(s,true).trial??0}]
    : Object.entries(normalizePurchasedPotionPrices(s,true)[id]??{}).map(([paid,count])=>({paid:Number(paid),count})).sort((a,b)=>a.paid-b.paid);
}
export function markShopPurchase(s:Inventory,id:ShopConsumable,paidPrice=shopBuyPrice(id,s)):void {
  const paid=ledger(s);paid[id]=(paid[id]??0)+1;
  if(id==='hp'||id==='mp'){
    const price=validPotionPaidPrice(id,paidPrice)?paidPrice:shopOriginalPrice(id);
    const all=s.shopPurchasedPrices??={},lots=all[id]??={};lots[price]=(lots[price]??0)+1;
  }
}
function removePaidLots(s:Inventory,id:ShopConsumable,qty:number):void {
  const paid=ledger(s);paid[id]=(paid[id]??0)-qty;
  if(id==='hp'||id==='mp'){
    const lots=s.shopPurchasedPrices?.[id]??{};
    for(const key of Object.keys(lots).map(Number).sort((a,b)=>a-b)){
      const n=Math.min(qty,lots[key]);lots[key]-=n;qty-=n;
      if(!lots[key])delete lots[key];if(!qty)break;
    }
  }
}
/** Consume free copies first, then lowest recorded purchase price; return the price for a dropped copy. */
export function spendShopStockPrice(s:Inventory,id:ShopConsumable):number|undefined {
  const paid=normalizePurchasedStock(s,true),count=stock(s,id),n=paid[id]??0;
  if(!count||n<count)return;
  const price=priceLots(id,s)[0]?.paid??shopOriginalPrice(id);
  removePaidLots(s,id,1);return price;
}
export function spendShopStock(s:Inventory,id:ShopConsumable):boolean {return spendShopStockPrice(s,id)!==undefined;}
export function listShopSales(s:Inventory):ShopSale[] {
  const paid=normalizePurchasedStock(s,true);
  const ids:BagItemId[]=[...consumables,...Object.keys(IONIA_GEAR) as IoniaGear[]];
  return ids.flatMap(id=>{
    const equipped=isGear(id)&&isIoniaGearEquipped(s.ioniaGear,id);
    const count=isGear(id)?Number(!!s.ioniaGear?.[id]||!!s.ioniaGearStored?.[id]):paid[id]??0;
    if(!count)return [];
    const lots=isGear(id)?[{paid:shopOriginalPrice(id),count}]:priceLots(id,s);
    return [{id,label:BAG_ITEM_LABELS[id],count,price:Math.floor(lots[0].paid/3),maxPrice:Math.floor(lots.at(-1)!.paid/3),equipped,lots}];
  });
}
export function shopSaleGold(entry:ShopSale,qty:number):number|undefined {
  if(!Number.isSafeInteger(qty)||qty<1||qty>entry.count)return;
  let result=0,left=qty;
  for(const lot of entry.lots){const n=Math.min(left,lot.count);result+=n*Math.floor(lot.paid/3);left-=n;if(!left)break;}
  return !left&&Number.isSafeInteger(result)?result:undefined;
}
export function removeShopSale(s:PlayerSaveData,id:BagItemId,qty:number):number|undefined {
  const entry=listShopSales(s).find(e=>e.id===id);
  if(!entry)return;
  const gold=shopSaleGold(entry,qty);
  if(gold===undefined||!Number.isSafeInteger(s.gold+gold))return;
  if(isGear(id)){
    normalizeIoniaGearLoadout(s);
    s.ioniaGear={...s.ioniaGear,[id]:false};
    s.ioniaGearStored={...s.ioniaGearStored,[id]:false};
    if(id==='darkSeal')loseDarkSealStacks(s);
  }else{
    removePaidLots(s,id,qty);
    if(id==='hp')s.hpPotions-=qty;
    else if(id==='mp')s.manaPotions=(s.manaPotions??0)-qty;
    else s.trialCards=(s.trialCards??0)-qty;
  }
  s.gold+=gold;
  return gold;
}
