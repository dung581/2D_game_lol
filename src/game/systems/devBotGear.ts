import type {ChampionKind,EnemyEntity,PlayerSaveData} from '../types';
import {IONIA_GEAR,ioniaGearBonus,isIoniaGearEquipped,getEquippedMoveSpeedBonus,getOmnivampHeal,DORAN_RING_INTERVAL,DORAN_RING_RESTORE,type IoniaGear} from './ioniaGear';
import {helmetDefense,recordHelmetHit,type DoranHelmetState} from './doranHelmet';
import {skillCooldownScale,crowdControlScale,jumpSpeedScale} from './bootEffects';
import {changeResource} from './combatResource';
import {ENEMY_TEMPLATES} from '../worldData';
export const DEV_POTION_STOCK=99;
const BUILDS:Record<ChampionKind,readonly IoniaGear[]>={
 yasuo:['doranBlade','scythe','bootsGlutton'],
 yone:['doranBlade','scythe','bootsImmortal'],
 zed:['doranBlade','scythe','bootsImmortal'],
 irelia:['doranBlade','doranHelmet','bootsSilver'],
 karma:['doranRing','darkSeal','bootsInsight'],
 shen:['doran','doranHelmet','bootsAgility'],
};
export interface DevBotGearState {
 gear:NonNullable<PlayerSaveData['ioniaGear']>;
 helmet?:DoranHelmetState;
 ringRemaining?:number;
 mpPotions:number;
 mpCooldown:number;
 mpRegen:number;
 mpTick:number;
}
export function createDevBotGear(champion:ChampionKind,level:number):DevBotGearState{
 const gear:DevBotGearState['gear']={};
 for(const id of BUILDS[champion])if(level>=IONIA_GEAR[id].minLevel)gear[id]=true;
 if(level>=IONIA_GEAR.boots.minLevel&&level<10)gear.boots=true;
 return {gear,mpPotions:champion==='karma'||champion==='irelia'?DEV_POTION_STOCK:0,mpCooldown:0,mpRegen:0,mpTick:0};
}
export const botGear=(e:EnemyEntity)=>e.bot?.devGear?.gear;
export const botMoveSpeed=(e:EnemyEntity)=>ENEMY_TEMPLATES[e.kind].speed+getEquippedMoveSpeedBonus(botGear(e));
export const botSkillCooldownScale=(e:EnemyEntity)=>skillCooldownScale(botGear(e));
export const botCrowdControlScale=(e:EnemyEntity)=>crowdControlScale(botGear(e));
export const botJumpSpeedScale=(e:EnemyEntity)=>jumpSpeedScale(botGear(e));
export function botGearDefense(e:EnemyEntity,time:number):number{
 const s=e.bot?.devGear;if(!s)return 0;
 return ioniaGearBonus(s.gear).defense+helmetDefense({save:{ioniaGear:s.gear},time,doranHelmet:s.helmet});
}
export function botGearShield(e:EnemyEntity):boolean{return isIoniaGearEquipped(botGear(e),'doran');}
export function botHelmetHit(e:EnemyEntity,time:number,damage:number):void{
 const s=e.bot?.devGear;if(!s||e.hp<=0)return;
 const holder={save:{ioniaGear:s.gear},time,doranHelmet:s.helmet};recordHelmetHit(holder,damage);s.helmet=holder.doranHelmet;
}
export function botResolvedHit(source:EnemyEntity|undefined,damage:number,execute=false):void{
 const s=source?.bot?.devGear;if(!s||!source||source.dead||source.hp<=0||execute||damage<=0)return;
 const heal=getOmnivampHeal(damage,source.hp,source.maxHp,ioniaGearBonus(s.gear).omnivamp);
 source.hp=Math.min(source.maxHp,source.hp+heal);
 if(isIoniaGearEquipped(s.gear,'doranRing')&&source.resource?.kind==='mana'&&s.ringRemaining===undefined)s.ringRemaining=DORAN_RING_INTERVAL;
}
export function botSkillDamageScale(e:EnemyEntity|undefined):number{
 return e&&isIoniaGearEquipped(botGear(e),'bootsImmortal')?1.05:1;
}
/** Ring uses the exact player interval; mana potions are independent of HP potions. */
export function tickBotManaGear(e:EnemyEntity,dt:number,mayDrink:boolean):{used:boolean;restored:number}{
 const s=e.bot?.devGear,resource=e.resource;
 if(!s||resource?.kind!=='mana'||e.dead||e.hp<=0)return {used:false,restored:0};
 const before=resource.current;
 if(s.ringRemaining!==undefined){
  s.ringRemaining-=dt;if(s.ringRemaining<=1e-8){s.ringRemaining=undefined;changeResource(resource,DORAN_RING_RESTORE);}
 }
 s.mpCooldown=Math.max(0,s.mpCooldown-dt);
 if(s.mpRegen>0){
  const slice=Math.min(dt,s.mpRegen);s.mpRegen=Math.max(0,s.mpRegen-slice);s.mpTick+=slice;
  while(s.mpTick>=1-1e-6){s.mpTick-=1;changeResource(resource,resource.max*.10/6);}
  if(s.mpRegen<=1e-8)s.mpRegen=s.mpTick=0;
 }
 const used=mayDrink&&s.mpPotions>0&&s.mpCooldown<=0&&s.mpRegen<=0&&resource.current<resource.max*.45;
 if(used){s.mpPotions--;s.mpCooldown=1;s.mpRegen=6;s.mpTick=0;}
 return {used,restored:resource.current-before};
}
