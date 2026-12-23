import {isIoniaGearEquipped} from './ioniaGear';
import type {PlayerSaveData} from '../types';
export const HELMET_MAX_STACKS=30;
export const HELMET_STACK_COOLDOWN=.5;
export const HELMET_HOLD_SECONDS=6;
export const HELMET_DECAY_SECONDS=2;
export interface DoranHelmetState {stacks:number;lastHitAt:number;lastStackAt:number}
type HelmetContext={save:Pick<PlayerSaveData,'ioniaGear'>;time:number;doranHelmet?:DoranHelmetState};
export function helmetStacks(ctx:HelmetContext):number{
 if(!isIoniaGearEquipped(ctx.save.ioniaGear,'doranHelmet')||!ctx.doranHelmet)return 0;
 const h=ctx.doranHelmet;
 const decay=Math.max(0,Math.min(1,(ctx.time-h.lastHitAt-HELMET_HOLD_SECONDS)/HELMET_DECAY_SECONDS));
 // Quadratic depletion: slow at first, accelerating until exactly zero at 8 s.
 return Math.max(0,Math.ceil(h.stacks*(1-decay*decay)-1e-8));
}
export function helmetDefense(ctx:HelmetContext):number{return helmetStacks(ctx)/2;}
export function recordHelmetHit(ctx:HelmetContext,damage:number):void{
 if(!isIoniaGearEquipped(ctx.save.ioniaGear,'doranHelmet')||!Number.isFinite(damage)||damage<=0)return;
 const current=helmetStacks(ctx);
 const prev=ctx.doranHelmet;
 const canStack=!prev||ctx.time-prev.lastStackAt>=HELMET_STACK_COOLDOWN-1e-8;
 ctx.doranHelmet={stacks:Math.min(HELMET_MAX_STACKS,current+(canStack?1:0)),lastHitAt:ctx.time,lastStackAt:canStack?ctx.time:prev!.lastStackAt};
}
