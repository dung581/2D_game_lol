import type { GameEngineContext } from './context';
import type { PlayerSaveData } from '../types';
import {isIoniaGearEquipped} from './ioniaGear';
type Gear=PlayerSaveData['ioniaGear'];
export const BOOT_PROC_SECONDS=2.5;
export const skillCooldownScale=(gear:Gear)=>isIoniaGearEquipped(gear,'bootsInsight')?.95:1;
export const crowdControlScale=(gear:Gear)=>isIoniaGearEquipped(gear,'bootsAgility')?.775:1;
export const jumpSpeedScale=(gear:Gear)=>isIoniaGearEquipped(gear,'bootsSilver')?Math.sqrt(1.08):1;
export const deathGoldScale=(gear:Gear)=>isIoniaGearEquipped(gear,'bootsInsight')?.95:1;
export function bootProc(ctx:GameEngineContext):number {
 const p=ctx.bootProc;
 return p&&ctx.player.hp>0&&ctx.time<p.until&&isIoniaGearEquipped(ctx.save.ioniaGear,p.id)?p.bonus:0;
}
export function grantBootKill(ctx:GameEngineContext,boss:boolean):void{
 if(ctx.player.hp<=0)return;
 if(isIoniaGearEquipped(ctx.save.ioniaGear,'bootsGlutton'))ctx.bootProc={id:'bootsGlutton',bonus:.02,until:ctx.time+BOOT_PROC_SECONDS};
 if(isIoniaGearEquipped(ctx.save.ioniaGear,'bootsImmortal'))ctx.bootProc={id:'bootsImmortal',bonus:Math.max(boss?.04:.02,bootProc(ctx)),until:ctx.time+BOOT_PROC_SECONDS};
}
export function bootOmnivamp(ctx:GameEngineContext):number{
 return isIoniaGearEquipped(ctx.save.ioniaGear,'bootsGlutton')?bootProc(ctx):0;
}
export function bootSkillDamageScale(ctx:GameEngineContext,boss:boolean):number {
 return isIoniaGearEquipped(ctx.save.ioniaGear,'bootsImmortal')?1+(boss?.06:.05)+bootProc(ctx):1;
}
