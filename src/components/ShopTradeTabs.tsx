import { ItemTooltip, describeItem, itemPriceLabel } from './ItemTooltip';
import { useEffect, useState } from 'react';
import type { HudSnapshot } from '../game/types';
import { listShopSales,shopBuyPrice,shopSaleGold } from '../game/systems/shopResale';
import { BAG_ITEM_LABELS,isGear,MANA_POTION_ICON_SRC,type BagItemId } from '../game/systems/bagItems';
import { getIoniaGearIcon } from '../game/systems/ioniaGear';
import { TRIAL_ITEM_ICON } from '../game/systems/championTrial';
import { PORO_POTION_ICON_SRC } from '../game/worldData';

export type ShopSellAction=(item:BagItemId,quantity:number)=>{ok:boolean;message:string};
type ShopResult={ok:boolean;message:string};
export type ShopOffer={id:BagItemId;description:string;count:number;disabledReason?:string;buy:()=>ShopResult;actionLabel?:string;
  upgrade?:{label:string;disabled:boolean;run:()=>ShopResult};level?:number};
function itemIcon(id:BagItemId):string {
  if(id==='hp')return PORO_POTION_ICON_SRC;
  if(id==='mp')return MANA_POTION_ICON_SRC;
  if(id==='trial')return TRIAL_ITEM_ICON;
  if(isGear(id))return getIoniaGearIcon(id);
  return '';
}
const goldIcon='/assets/icons/money_icon.svg';
const gold=(value:number)=>value.toLocaleString('vi-VN');
function Price({value,max=value}:{value:number;max?:number}){return <span className="inline-flex items-center justify-center gap-0.5 whitespace-nowrap font-bold text-amber-300">{gold(value)}{max>value?`–${gold(max)}`:null}<img src={goldIcon} alt="" className="size-3 shrink-0"/></span>;}
const primary='min-h-8 rounded border border-amber-600 bg-amber-950/50 px-2 py-1 text-[11px] font-bold text-amber-100 hover:border-amber-300 disabled:opacity-40 disabled:cursor-not-allowed';
export const PURCHASE_SWEEP_MS=250;
type PurchaseReceipt={serial:number;at:number};
export function purchaseSweepAngle(at:number,now:number):number {
  return 360*Math.max(0,Math.min(1,1-(now-at)/PURCHASE_SWEEP_MS));
}
/** The same clockwise reveal as the status-bar cooldown, only for purchase feedback. */
function PurchaseClock({at}:{at:number}) {
  const [angle,setAngle]=useState(()=>purchaseSweepAngle(at,performance.now()));
  useEffect(()=>{
    let frame=0;
    const tick=(now:number)=>{
      const next=purchaseSweepAngle(at,now);
      setAngle(next);
      if(next>0)frame=requestAnimationFrame(tick);
    };
    frame=requestAnimationFrame(tick);
    return ()=>cancelAnimationFrame(frame);
  },[at]);
  if(angle<=0)return null;
  return <span data-purchase-sweep="" aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded"
    style={{background:`conic-gradient(from 0deg, transparent 0deg ${360-angle}deg, rgba(2,6,23,0.86) ${360-angle}deg 360deg)`}}/>;
}
function ShopSlot({id,price,maxPrice=price,count,selected,onSelect,mode,description,detail,unavailable,receipt}:{id:BagItemId;price:number;maxPrice?:number;count:number;selected:boolean;onSelect:()=>void;mode:'buy'|'sell';description:string;detail?:string;unavailable?:boolean;receipt?:PurchaseReceipt}){
 return <ItemTooltip id={id} description={description} price={itemPriceLabel(mode,price,maxPrice)} detail={detail}><button type="button" data-shop-item={id} data-shop-mode={mode} aria-label={BAG_ITEM_LABELS[id]+' · '+price+(maxPrice>price?'–'+maxPrice:'')+' vàng'} aria-pressed={selected}
   onClick={onSelect} data-unavailable={unavailable||undefined} className={`flex min-w-0 flex-col items-center gap-0.5 text-[11px] leading-tight ${unavailable?'opacity-45 grayscale-[35%]':''}`}>
   <span className={`relative size-[42px] shrink-0 rounded border p-0.5 sm:size-[40px] ${selected?'border-amber-200 bg-amber-900/35 ring-1 ring-amber-200':'border-amber-700/70 bg-gradient-to-b from-[#202034] to-[#111726] hover:border-amber-300'}`}>
    <img src={itemIcon(id)} alt="" className="h-full w-full rounded-sm object-contain"/>
    {receipt&&<PurchaseClock key={receipt.serial} at={receipt.at}/>}
    {count>0&&<span className="absolute bottom-0 right-0 rounded bg-black/85 px-0.5 text-[9px] leading-none font-bold text-amber-100">{count}</span>}
   </span><Price value={price} max={maxPrice}/>
 </button></ItemTooltip>;
}

export function ShopTradeTabs({hud,onSell,offers}:{hud:HudSnapshot;onSell?:ShopSellAction;offers:ShopOffer[]}) {
  const [tab,setTab]=useState<'buy'|'sell'>('buy');
  const [selected,setSelected]=useState<BagItemId|undefined>(offers[0]?.id);
  const [quantity,setQuantity]=useState(1);
  const [message,setMessage]=useState<ShopResult>();
  const [receipts,setReceipts]=useState<Partial<Record<BagItemId,PurchaseReceipt>>>({});
  const buyWithFeedback=(id:BagItemId,run:()=>ShopResult)=>{
    const result=run();
    setMessage(result);
    if(result.ok){
      const at=performance.now();
      setReceipts(prev=>({...prev,[id]:{at,serial:(prev[id]?.serial??0)+1}}));
    }
  };
  const sales=listShopSales(hud);
  const offer=offers.find(o=>o.id===selected);
  const sale=sales.find(o=>o.id===selected);
  const select=(id:BagItemId)=>{setSelected(id);setQuantity(1);setMessage(undefined);};
  const grid='grid w-fit max-w-full grid-cols-4 gap-x-2 gap-y-1 sm:grid-cols-6';
  const changeTab=(v:'buy'|'sell')=>{setTab(v);setSelected(v==='buy'?offers[0]?.id:undefined);setQuantity(1);setMessage(undefined);};
  return <>
    <div className="mb-2 flex items-center justify-between gap-2 text-xs font-mono-num">
      <div role="group" aria-label="Mua hoặc bán vật phẩm" className="flex min-w-0 flex-1 gap-1">
        {(['buy','sell'] as const).map(v=><button key={v} type="button" aria-pressed={tab===v}
          onClick={()=>changeTab(v)}
          className={`min-h-7 flex-1 cursor-pointer whitespace-nowrap border px-2 text-[11px] font-semibold ${tab===v?'border-teal-400 bg-teal-950/45 text-teal-100':'border-slate-700 text-slate-300'}`}>
          {v==='buy'?'Mua':`Bán (${sales.length})`}
        </button>)}
      </div>
      <span className="shrink-0" aria-label="Vàng hiện có"><Price value={hud.gold}/></span>
    </div>
    {tab==='buy'?<section aria-label="Vật phẩm có thể mua">
      {offers.length===0&&<p className="border border-slate-800 p-3 text-center text-xs text-slate-400">Hiện không có vật phẩm đang bán.</p>}
      <div data-shop-grid="buy" className={grid}>{offers.map(o=><ShopSlot key={o.id} id={o.id} mode="buy" description={o.description} detail={o.disabledReason} unavailable={!!o.disabledReason} receipt={receipts[o.id]} price={shopBuyPrice(o.id,hud)} count={o.count} selected={o.id===selected} onSelect={()=>select(o.id)}/>)}</div>
      {offer&&<section className="mt-2 space-y-1.5 rounded border border-slate-700 bg-slate-950/55 p-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <h3 className="text-xs font-bold text-amber-200">{BAG_ITEM_LABELS[offer.id]}</h3>
          <span className="text-[10px] text-slate-400">Có: {offer.count}{offer.level&&offer.level>1?` · Cấp ${offer.level}`:''}</span>
        </div>
        <p className="text-[11px] leading-snug text-slate-300">{offer.description}</p>
        <div className="flex flex-wrap gap-1">
          <button type="button" disabled={!!offer.disabledReason} onClick={()=>buyWithFeedback(offer.id,offer.buy)} className={primary+' flex-1'}>{offer.disabledReason??(offer.actionLabel??'Mua')+' · '+gold(shopBuyPrice(offer.id,hud))+' vàng'}</button>
          {offer.upgrade&&<button type="button" disabled={offer.upgrade.disabled} onClick={()=>buyWithFeedback(offer.id,offer.upgrade!.run)} className={primary+' flex-1 border-teal-600 bg-teal-950/45 text-teal-100'}>{offer.upgrade.label}</button>}
        </div>
      </section>}
    </section>:<section aria-label="Vật phẩm có thể bán">
      <p className="mb-1.5 text-[10px] leading-snug text-slate-400">Giá bán lại bằng 1/3 giá mua gốc. Chỉ bán đồ đã mua từ cửa hàng.</p>
      {sales.length===0?<p className="border border-slate-800 p-3 text-center text-xs text-slate-400">Không có vật phẩm nào có thể bán.</p>:<div data-shop-grid="sell" className={grid}>
        {sales.map(entry=><ShopSlot key={entry.id} id={entry.id} mode="sell" description={describeItem(entry.id,hud)} detail={entry.equipped?"Đang trang bị":undefined} price={entry.price} maxPrice={entry.maxPrice} count={entry.count} selected={entry.id===selected} onSelect={()=>select(entry.id)}/>)}
      </div>}
      {sale&&<section className="mt-2 space-y-1.5 rounded border border-slate-700 bg-slate-950/55 p-2">
        <h3 className="text-xs font-bold text-amber-200">{sale.label}</h3>
        <p className="text-[11px] leading-snug text-slate-300">{describeItem(sale.id,hud)}</p>
        <p className="text-xs text-slate-300">Có thể bán: {sale.count} · Bán {gold(sale.price)}{sale.maxPrice>sale.price?`–${gold(sale.maxPrice)}`:null} vàng/món</p>
        {sale.equipped&&<p className="text-xs text-rose-300">Bán trang bị này sẽ tháo khỏi nhân vật.</p>}
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
          <label className="flex items-center gap-2">Số lượng
            <input type="number" min={1} max={sale.count} value={quantity||''} onChange={e=>setQuantity(Number(e.currentTarget.value))}
              className="h-8 w-14 border border-slate-600 bg-slate-900 px-2 text-slate-100"/>
          </label>
          <button type="button" onClick={()=>setQuantity(sale.count)} className="min-h-8 border border-slate-700 px-2">Tất cả</button>
          <span className="ml-auto font-bold text-amber-300">+{Number.isSafeInteger(quantity)&&quantity>=1&&quantity<=sale.count?gold(shopSaleGold(sale,quantity)??0):0} vàng</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={()=>setSelected(undefined)} className="min-h-8 border border-slate-700 text-xs text-slate-300">Hủy</button>
          <button type="button" disabled={!Number.isSafeInteger(quantity)||quantity<1||quantity>sale.count||!onSell}
            onClick={()=>{const result=onSell?.(sale.id,quantity);if(result){setMessage(result);setSelected(undefined);}}}
            className="min-h-8 border border-rose-600 bg-rose-950/50 text-xs font-bold text-rose-100 disabled:opacity-40">Xác nhận bán</button>
        </div>
      </section>}
    </section>}
    {message&&<p role="status" className={`mt-1.5 border px-2 py-1 text-[11px] ${message.ok?'border-teal-500/40 bg-teal-950/40 text-teal-200':'border-rose-500/40 bg-rose-950/40 text-rose-200'}`}>{message.message}</p>}
  </>;
}
