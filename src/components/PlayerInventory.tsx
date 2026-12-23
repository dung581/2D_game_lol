import {ItemTooltip,describeItem,itemPriceLabel,itemLevelLabel} from './ItemTooltip';
import {listShopSales} from '../game/systems/shopResale';
import { TRIAL_ITEM_ICON, type TrialChampion } from '../game/systems/championTrial';
import { useEffect,useRef,useState } from 'react';
import type { HudSnapshot } from '../game/types';
import { BAG_ITEM_LABELS,MANA_POTION_ICON_SRC,isGear,type BagAction,type BagItemId } from '../game/systems/bagItems';
import { IONIA_GEAR, IONIA_GEAR_IDS, IONIA_EQUIPMENT_CAPACITY, equipmentDisplaySlots, equippedGearCount, IONIA_GEAR_SLOT_LABELS, equippedGearInSlot, isIoniaGearEquipped, getIoniaGearIcon } from '../game/systems/ioniaGear';
import { PORO_POTION_ICON_SRC,CHAMPION_NAMES,CHAMPION_PORTRAITS } from '../game/worldData';

export type BagItemAction = (item:BagItemId,action:BagAction)=>{ok:boolean;message:string};
const icons:Record<BagItemId,string>={hp:PORO_POTION_ICON_SRC,mp:MANA_POTION_ICON_SRC,trial:TRIAL_ITEM_ICON,...Object.fromEntries(IONIA_GEAR_IDS.map(id=>[id,getIoniaGearIcon(id)])) as Record<import('../game/systems/ioniaGear').IoniaGear,string>};
const itemIds:BagItemId[]=['hp','mp','trial',...IONIA_GEAR_IDS];
export const BAG_PAGE_SIZE=64;
export const BAG_PAGE_COUNT=2;
export function bagPageSlots<T>(items:readonly T[],page:number):(T|undefined)[]{
  const normalized=Math.max(0,Math.min(BAG_PAGE_COUNT-1,Math.floor(page)||0));
  return Array.from({length:BAG_PAGE_SIZE},(_,i)=>items[normalized*BAG_PAGE_SIZE+i]);
}
const SLOT_SIZE = 'block w-full aspect-square shrink-0';
const EQUIP_SLOT_SIZE='size-8 sm:size-9 shrink-0';
const button = 'min-h-9 rounded border border-slate-600 px-3 py-1 text-xs font-semibold text-slate-100 cursor-pointer hover:border-teal-400 focus-visible:ring-2 focus-visible:ring-teal-300 disabled:opacity-40 disabled:cursor-not-allowed';

function ItemSlot({id,count,selected,onSelect,equipped=false,description,price}:{
  id:BagItemId;count:number;selected:boolean;onSelect:()=>void;equipped?:boolean;description:string;price?:string;
}) {
  return <ItemTooltip id={id} description={description} price={price} detail={equipped?"Đang trang bị":undefined}><button type="button" onClick={onSelect} aria-pressed={selected}
    aria-label={BAG_ITEM_LABELS[id]+(equipped?', đang trang bị':'')}
    className={`relative ${equipped?EQUIP_SLOT_SIZE:SLOT_SIZE} cursor-pointer rounded border p-0.5 focus-visible:ring-2 focus-visible:ring-teal-300 ${selected?'border-amber-200 bg-amber-900/35':'border-amber-700/50 bg-gradient-to-b from-[#202034] to-[#111726] hover:border-amber-300'}`}>
    <img src={icons[id]} alt="" className="h-full w-full rounded-sm object-contain" />
    {count>1 && <span className="absolute bottom-0 right-0 rounded bg-black/85 px-[2px] text-[9px] leading-none font-bold text-amber-100">{count}</span>}
    {equipped && <span aria-hidden="true" className="absolute left-0.5 top-0.5 size-1.5 rounded-full bg-teal-300" />}
  </button></ItemTooltip>;
}

export function PlayerInventory({hud,onAction,onTrial,left}:{
  hud:HudSnapshot;onAction?:BagItemAction;onTrial?:(champion:TrialChampion)=>{ok:boolean;message:string};left:React.ReactNode;
}) {
  const [selection,setSelection]=useState<BagItemId>();
  const [bagPage,setBagPage]=useState(0);
  const [feedback,setFeedback]=useState('');
  const [trialPicker,setTrialPicker]=useState(false);
  const [pendingDrop,setPendingDrop]=useState(false);
  const equipped=(id:BagItemId)=>isGear(id)&&isIoniaGearEquipped(hud.ioniaGear,id);
  const present=(id:BagItemId)=>id==='hp'?hud.hpPotions:id==='mp'?(hud.manaPotions??0):id==='trial'?(hud.trialCards??0):Number(Boolean(hud.ioniaGearStored?.[id]));
  const items=itemIds.filter(id=>present(id)>0);
  const pageItems=bagPageSlots(items,bagPage);
  const changeBagPage=(page:number)=>{setBagPage(page);setSelection(undefined);setPendingDrop(false);setTrialPicker(false);setFeedback('');};
  const selected=selection&&(equipped(selection)||present(selection)>0)?selection:undefined;
  const choose=(id:BagItemId)=>{setPendingDrop(false);setTrialPicker(false);setFeedback('');setSelection(id);};
  const perform=(id:BagItemId,action:BagAction)=>{
    const result=onAction?.(id,action);
    setPendingDrop(false);
    if(result) setFeedback(result.message);
  };
  const description=(id:BagItemId)=>describeItem(id,hud);
  const sales=listShopSales(hud);
  const sellPrice=(id:BagItemId)=>{
    const entry=sales.find(e=>e.id===id);
    return entry?itemPriceLabel('sell',entry.price,entry.maxPrice):'Không có giá bán lại';
  };
  return <div className="grid items-start gap-2 md:grid-cols-[minmax(0,1fr)_minmax(0,382px)]">
    <div className="min-w-0">
      {left}
      <section aria-label="Trang bị đang mang" className="mt-2 rounded border border-slate-700 bg-[#111829] p-2">
        <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-xs font-bold text-teal-200">Trang bị đang mang</h3><span data-equipment-count="" className="text-[10px] font-mono-num text-slate-300">{equippedGearCount(hud.ioniaGear)}/{IONIA_EQUIPMENT_CAPACITY}</span></div>
        <div data-equipment-grid="" className="grid w-full grid-cols-6 justify-items-center gap-1 md:grid-cols-3 lg:grid-cols-6">
          {equipmentDisplaySlots(hud.ioniaGear).map((slot,index)=>{
            const id=slot?equippedGearInSlot(hud.ioniaGear,slot):undefined;
            return <div key={slot??index} data-equipment-slot={slot??"empty"} className="flex flex-col items-center gap-0.5">
              {id?<ItemSlot id={id} description={description(id)} price={sellPrice(id)} count={1} onSelect={()=>choose(id)} selected={selected===id} equipped />
               :<div aria-label={slot==='boots'?'Ô Giày trống':`Ô trang bị ${index+1} trống`} className={`${EQUIP_SLOT_SIZE} rounded border border-dashed border-slate-600 bg-slate-950/50`}/>}
              <span className="text-[10px] text-slate-400">{slot==='boots'?'Giày':String(index+1)}</span>
            </div>;
          })}
        </div>
      </section>
    </div>
    <section aria-label="Ba lô" className="w-full min-w-0 max-w-[382px] justify-self-center rounded border border-amber-800/70 bg-[#141b2c] p-2">
      <div className="mb-2 flex items-center justify-between gap-2 text-sm font-bold">
        <h3 className="text-amber-200">Ba lô <span className="text-[10px] font-normal text-slate-400">{items.length}/{BAG_PAGE_SIZE*BAG_PAGE_COUNT}</span></h3><span aria-label="Vàng" className="inline-flex shrink-0 items-center gap-1 font-mono-num text-sm font-semibold text-amber-300"><img src="/assets/icons/money_icon.svg" alt="" className="h-4 w-4" />{hud.gold.toLocaleString('vi-VN')}</span>
      </div>
      <div className="w-full" key={bagPage}>
        <div data-bag-grid className="grid w-full grid-cols-8 gap-1">
          {pageItems.map((id,i)=><div data-bag-slot={bagPage*BAG_PAGE_SIZE+i+1} key={id??i} className="min-w-0 aspect-square [&>span]:flex [&>span]:w-full">
            {id ? <ItemSlot id={id} description={description(id)} price={sellPrice(id)} count={present(id)} selected={selected===id} onSelect={()=>choose(id)} />
              : <div aria-hidden="true" className={`${SLOT_SIZE} rounded border border-amber-800/35 bg-slate-950/60`}/>}
          </div>)}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-1 text-xs" role="group" aria-label="Trang ba lô">
        <span className="text-slate-400">64 ô / trang</span>
        <div className="flex gap-1">
          {Array.from({length:BAG_PAGE_COUNT},(_,i)=><button type="button" key={i} data-bag-page={i+1} aria-label={`Trang ${i+1}`} aria-pressed={bagPage===i}
            className={`min-h-8 min-w-8 rounded border px-2 text-xs ${bagPage===i?'border-amber-400 bg-amber-900/40 text-amber-100':'border-slate-600 text-slate-300'}`} onClick={()=>changeBagPage(i)}>{i+1}</button>)}
        </div>
      </div>
      <div className="mt-2 min-h-12 rounded border border-slate-700 bg-slate-950/50 p-2">
        {selected ? <>
          <h4 className="text-sm font-bold text-slate-100">{BAG_ITEM_LABELS[selected]}</h4>
          <p className="mt-1 text-xs text-slate-300">{description(selected)}</p>
          <p className="mt-1 text-[10px] text-amber-300">{[itemLevelLabel(selected),sellPrice(selected)].filter(Boolean).join(" · ")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {isGear(selected) ? <button type="button" className={button} onClick={()=>perform(selected,equipped(selected)?'unequip':'equip')}>{equipped(selected)?'Gỡ':equippedGearInSlot(hud.ioniaGear,IONIA_GEAR[selected].slot)?'Đổi trang bị':'Trang bị'}</button>
              : <button type="button" className={button} disabled={selected==='mp'&&hud.resource?.kind!=='mana'} onClick={()=>selected==='trial'?setTrialPicker(true):perform(selected,'use')}>Sử dụng</button>}
            {!equipped(selected) && (pendingDrop
              ? <><button type="button" className={button+' border-rose-400 text-rose-200'} onClick={()=>perform(selected,'drop')}>Xác nhận thả một món</button>
                  <button type="button" className={button} onClick={()=>setPendingDrop(false)}>Hủy</button></>
              : <button type="button" className={button} onClick={()=>setPendingDrop(true)}>Vứt ra đất</button>)}
          </div>
        </> : <p className="text-xs text-slate-400">Chọn vật phẩm hoặc trang bị để xem và thao tác.</p>}
        {trialPicker && selected==='trial' && <TrialChampionDialog hud={hud} onCancel={()=>setTrialPicker(false)}
          onConfirm={champion=>{
            const result=onTrial?.(champion)??{ok:false,message:'Chưa sẵn sàng.'};
            if(result.ok){setFeedback(result.message);setTrialPicker(false);}
            return result;
          }} />}
        {feedback && <p role="status" className="mt-2 text-xs text-teal-200">{feedback}</p>}
      </div>
    </section>
  </div>;
}

/** Native modal popup sits in the browser top layer, above the bag and mobile scroll area. */
export function TrialChampionDialog({hud,onCancel,onConfirm}:{hud:HudSnapshot;onCancel:()=>void;onConfirm:(champion:TrialChampion)=>{ok:boolean;message:string}}) {
  const ref=useRef<HTMLDialogElement>(null);
  const [choice,setChoice]=useState<TrialChampion>();
  const [feedback,setFeedback]=useState('');
  useEffect(()=>{
    const dialog=ref.current;
    if(dialog&&!dialog.open)dialog.showModal();
    return ()=>{if(dialog?.open)dialog.close();};
  },[]);
  const champions=hud.metChampions??[];
  return <dialog ref={ref} aria-modal="true" aria-label="Chọn tướng thử" onCancel={e=>{e.preventDefault();onCancel();}}
    onKeyDown={e=>e.stopPropagation()}
    className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[22rem] overflow-y-auto rounded-lg border border-amber-400/70 bg-[#101827] p-4 text-slate-100 shadow-2xl backdrop:bg-black/75">
    <div className="mb-3 flex items-center justify-between border-b border-slate-700 pb-2">
      <h3 className="font-display text-base font-bold text-amber-200">Chọn tướng đã gặp</h3>
      <button type="button" className={button} onClick={onCancel} aria-label="Đóng chọn tướng">×</button>
    </div>
    <p className="mb-2 text-xs text-slate-300">Thử tướng trong 90 giây. Chỉ trừ thẻ sau khi xác nhận.</p>
    {champions.length ? <div className="grid grid-cols-3 gap-2">
      {champions.map(champion=><button type="button" key={champion} onClick={()=>setChoice(champion)}
        aria-pressed={choice===champion} className={button+(choice===champion?' border-amber-300 bg-amber-950':'')}>
        <img src={CHAMPION_PORTRAITS[champion]} alt="" className="mx-auto mb-1 size-10 rounded object-cover"/>{CHAMPION_NAMES[champion]}
      </button>)}
    </div> : <p className="my-3 text-xs text-slate-300">Chưa gặp tướng nào trong chiến dịch.</p>}
    {feedback&&<p role="status" className="mt-2 text-xs text-rose-200">{feedback}</p>}
    <div className="mt-4 flex justify-end gap-2">
      <button type="button" className={button} onClick={onCancel}>Hủy</button>
      <button type="button" className={button+' border-amber-300 bg-amber-900/60'} disabled={!choice||!champions.includes(choice)||!!hud.trialRemaining||!(hud.trialCards??0)||hud.isDevMode}
        onClick={()=>{if(choice){const result=onConfirm(choice);if(!result.ok)setFeedback(result.message);}}}>Xác nhận thử tướng</button>
    </div>
  </dialog>;
}
