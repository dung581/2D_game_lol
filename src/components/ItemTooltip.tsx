import {cloneElement,useEffect,useId,useRef,useState,type ReactElement} from 'react';
import {createPortal} from 'react-dom';
import type {HudSnapshot} from '../game/types';
import {BAG_ITEM_LABELS,sanitizeManaPotionPercent,MANA_POTION_SECONDS,type BagItemId,isGear} from '../game/systems/bagItems';
import {IONIA_GEAR,getGearDescription,sanitizeDarkSealStacks} from '../game/systems/ioniaGear';
import {TRIAL_SECONDS} from '../game/systems/championTrial';

export function describeItem(id:BagItemId,hud:HudSnapshot):string {
  if(id==='hp')return `Hồi ${hud.hpPotionHealPercent}% HP tối đa trong 6 giây.`;
  if(id==='mp')return `Hồi ${sanitizeManaPotionPercent(hud.manaPotionHealPercent)}% MP tối đa trong ${MANA_POTION_SECONDS} giây. Chỉ tướng có Mana mới dùng được.`;
  if(id==='trial')return `Hóa thành một tướng đã gặp trong chiến dịch trong ${TRIAL_SECONDS} giây.`;
  return getGearDescription(id)+(id==='doranHelmet'? ` · Chống chịu đang tích +${((hud.doranHelmetStacks??0)/2).toLocaleString('vi-VN')}/15 mỗi loại`:'')+(id==='darkSeal'? ` · Đã tích +${(sanitizeDarkSealStacks(hud.darkSealStacks)/2).toLocaleString('vi-VN')}/30 SMPT`:'');
}

export function itemPriceLabel(mode:'buy'|'sell',price:number,max=price):string {
  return (mode==='buy'?'Giá mua: ':'Giá bán: ')+price.toLocaleString('vi-VN')+(max>price?'–'+max.toLocaleString('vi-VN'):'')+' vàng/món';
}

export function itemLevelLabel(id:BagItemId):string|undefined {
  return isGear(id)?`Yêu cầu Lv${IONIA_GEAR[id].minLevel}`:undefined;
}

export function itemTooltipPosition(rect:Pick<DOMRect,'left'|'right'|'top'|'bottom'>,viewportWidth:number,viewportHeight:number,tipWidth:number,tipHeight:number){
  const gap=8;
  const left=Math.max(gap,Math.min(viewportWidth-tipWidth-gap,(rect.left+rect.right-tipWidth)/2));
  const above=rect.top-tipHeight-gap;
  const top=Math.max(gap,Math.min(viewportHeight-tipHeight-gap,above>=gap?above:rect.bottom+gap));
  return {left,top};
}

/** Shared shop/inventory tooltip, independent of scroll-clipping modal containers. */
export function ItemTooltip({id,description,price,detail,children}:{id:BagItemId;description:string;price?:string;detail?:string;children:ReactElement<{'aria-describedby'?:string}>}){
  const uid=useId(),anchor=useRef<HTMLSpanElement>(null),tip=useRef<HTMLDivElement>(null);
  const [open,setOpen]=useState(false);
  const [position,setPosition]=useState<{left:number;top:number}>();
  const dismiss=()=>{setOpen(false);setPosition(undefined);};
  const reveal=()=>{setPosition(undefined);setOpen(true);};
  const level=itemLevelLabel(id);
  useEffect(()=>{
    if(!open||!anchor.current||!tip.current)return;
    const rect=anchor.current.getBoundingClientRect(),size=tip.current.getBoundingClientRect();
    setPosition(itemTooltipPosition(rect,window.innerWidth,window.innerHeight,size.width,size.height));
    window.addEventListener('scroll',dismiss,true);window.addEventListener('resize',dismiss);
    return ()=>{window.removeEventListener('scroll',dismiss,true);window.removeEventListener('resize',dismiss);};
  },[open,description,price,detail]);
  return <span ref={anchor} data-item-tooltip={id} className="inline-flex min-w-0 justify-center"
    onPointerEnter={e=>{if(e.pointerType==='mouse'||e.pointerType==='pen')reveal();}} onPointerLeave={dismiss}
    onFocus={e=>{if((e.target as HTMLElement).matches(':focus-visible'))reveal();}} onBlur={dismiss}
    onPointerDown={e=>{if(e.pointerType==='touch')dismiss();}} onKeyDown={e=>{if(e.key==='Escape')dismiss();}}>
    {cloneElement(children,{'aria-describedby':uid})}
    <span id={uid} className="sr-only">{BAG_ITEM_LABELS[id]} · {description}{level?' · '+level:''}{price?' · '+price:''}{detail?' · '+detail:''}</span>
    {open&&typeof document!=='undefined'&&createPortal(<div ref={tip} role="tooltip" aria-hidden="true" data-item-tooltip-popup={id}
      className="pointer-events-none fixed z-[1000] w-60 max-w-[calc(100vw-16px)] rounded border border-amber-500/70 bg-[#090f1c]/98 p-2.5 text-left text-[11px] leading-snug text-slate-200 shadow-xl"
      style={{left:position?.left??0,top:position?.top??0,visibility:position?'visible':'hidden'}}>
      <div className="mb-1 text-xs font-bold text-amber-200">{BAG_ITEM_LABELS[id]}</div>
      <p>{description}</p>
      {level&&<p className="mt-1 text-slate-400">{level}</p>}
      {detail&&<p className="mt-1 text-teal-200">{detail}</p>}
      {price&&<p className="mt-1 flex items-center gap-1 font-semibold text-amber-300">{price}<img src="/assets/icons/money_icon.svg" alt="" className="size-3"/></p>}
    </div>,document.body)}
  </span>;
}
