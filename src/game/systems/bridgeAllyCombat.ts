import { karmaHandOrigin, karmaProjectileFlight } from './karmaProjectileOrigin';
import type { BridgeAssist, BridgeAllyState, BridgeAllyId } from './bridgeEncounter';
import { grantBridgeAllyShield, BRIDGE_RETREAT_HP } from './bridgeEncounter';
import { bridgeArenaBounds, bridgeCinematicLocked, bridgePhaseHpFloor } from './bridgeBossPhases';
import type { GameEngineContext } from './context';
import type { DamageKind, Projectile } from '../types';
import { CHALLENGE_IONIAN_BOT_POLICIES, IONIAN_BOT_WINDUP } from '../champions/ionianBot';
import { createInitialAllyChampionState, getAllyChampionCooldowns, type AllyChampionState } from '../champions/ioniaAlliesCombat';
import { CHAMPION_RESOURCE, canSpendResource, championSkillCost, newCombatResource, spendResource, updateResource, type CombatResource } from './combatResource';
import { REGIONS, IRELIA_BOT_BASIC_CAST_REACH, IRELIA_BOT_BASIC_HIT_REACH, getChampionBasicAttackTime } from '../worldData';
import { IRELIA_E_MAGIC_RATIO, IRELIA_Q_ATTACK_RATIO, IRELIA_R_BLADE_ATTACK_RATIO } from '../champions/ireliaSkillBalance';
import { IRELIA_MARK_SECONDS, ireliaPassiveAttackBonus, ireliaPassiveAttackSpeedMultiplier, newIreliaPassiveCast, recordIreliaPassiveHit, tickIreliaPassive } from '../champions/ireliaPassive';
import { IRELIA_W_COOLDOWN, ireliaWStrikeRatio } from '../champions/ireliaWBalance';
import { IRELIA_E_CUT_DELAY_SECONDS, IRELIA_E_HALF_RANGE, endIreliaE, ireliaECutHits, placeIreliaE } from './ireliaE';
import { IRELIA_R_BLADE_LAYOUT, IRELIA_R_FLIGHT_SECONDS, IRELIA_R_FLIGHT_SPEED, newIreliaRVolleyVisual } from './ireliaRVisual';
import { IRELIA_W_ORBIT_SECONDS } from './ireliaWOrbit';
import { recordIreliaBasicVisual } from './ireliaBasicVisual';
import { getIreliaQLandingX, getIreliaQFacingAtLanding, IRELIA_Q_RANGE_X } from '../champions/ireliaQ';
import { beginIreliaQVisual } from './ireliaQVisual';
import { beginShenQ, beginShenW, shenQDamage, shenQSpeed, shenEDamage, shenRShield, tickShenKit, shenInsideRefuge, triggerShenPassive, refundShenEnergy, SHEN_R_CHANNEL_SECONDS, SHEN_R_SHIELD_SECONDS } from '../champions/shenKit';
import { KARMA_E, KARMA_MANTRA_E, KARMA_MANTRA_E_RADIUS, healFromKarmaE } from '../champions/karmaShield';
import { advanceKarmaW, KARMA_MANTRA_HOLD_SECONDS, KARMA_MANTRA_W_BURST_RATIO, KARMA_MANTRA_W_TICK_RATIO, KARMA_W_BURST_RATIO, KARMA_W_LINK_SECONDS, KARMA_W_TICK_RATIO, tickKarmaMantra, type KarmaWTimeline } from '../champions/karmaPassive';
import { KARMA_BLAST_POWER } from '../champions/karmaMantraBlast';
import { KARMA_BOT_BASIC_BOLT_SPEED, KARMA_BOT_BASIC_BOLT_LIFETIME, RANGED_BASIC_TURN_RATE } from './rangedBasicTarget';
import { spawnBurst, spawnDamageText, spawnFloatingText } from './combat';
import { soundFX } from '../audio';

type Move='basic'|'q'|'w'|'e'|'r';
type Recipient=BridgeAllyId|'player';
export interface BridgeAllyBrain {
  visual: AllyChampionState;
  resource?: CombatResource;
  cooldowns: Record<Move,number>;
  think: number;
  cast?: { move:Move; facing:1|-1; impactAt:number; resolved:boolean; mantra:boolean; recipient?:Recipient };
  markedUntil:number;
  tether?: KarmaWTimeline & { mantra:boolean; refunded:boolean };
}
export const bridgeAllyBox=(a:BridgeAllyState)=>({x:a.x-a.w/2,y:a.y,w:a.w,h:a.h,facing:a.facing??1});
const live=(a:BridgeAllyState)=>!a.defeated&&a.hp>0;
const names:Record<BridgeAllyId,string>={irelia:'IRELIA',shen:'SHEN',karma:'KARMA'};
const formation={irelia:{speed:232,range:IRELIA_BOT_BASIC_CAST_REACH-6,band:16},shen:{speed:218,range:65,band:16},karma:{speed:220,range:345,band:35}};
const gap=(x:number,y:number,b:{x:number;y:number;w:number;h:number})=>Math.hypot(x-Math.max(b.x,Math.min(x,b.x+b.w)),y-Math.max(b.y,Math.min(y,b.y+b.h)));
function ensureBrain(a:BridgeAllyState,level:number):BridgeAllyBrain {
  return a.brain??={visual:createInitialAllyChampionState(),resource:newCombatResource(CHAMPION_RESOURCE[a.id],level),
    cooldowns:{basic:0,q:0,w:0,e:0,r:0},think:0,markedUntil:0};
}
export function cancelBridgeAllyCasts(fight:BridgeAssist) {
  for(const ally of Object.values(fight.allies??{})){
    ally.moving=false;
    const b=ally.brain;if(!b)continue;
    if(b.cast?.move==='w'&&ally.id==='irelia')b.cooldowns.w=IRELIA_W_COOLDOWN;
    if(b.cast?.move==='e'&&ally.id==='irelia')b.cooldowns.e=getAllyChampionCooldowns('irelia',3).E;
    b.cast=undefined;b.tether=undefined;b.visual.beamEffect=null;b.visual.actionTimer=0;b.visual.actionKind='none';
    b.visual.ireliaEPlacement=undefined;b.visual.ireliaECutDelay=undefined;b.visual.ireliaWHold=undefined;
    b.visual.ireliaQVisual=undefined;b.visual.ireliaBasicVisual=undefined;b.visual.ireliaWFinish=undefined;
  }
}
/** Only assist damage: never trigger the boss's defeat or count as a player strike. */
export function bridgeAllyHit(ctx:GameEngineContext,id:BridgeAllyId,raw:number,kind:DamageKind,label:string):number {
  const fight=ctx.bridgeAssist,ally=fight?.allies?.[id],boss=fight?.enemy;
  if(!fight||!ally||!live(ally)||!boss||boss.dead||bridgeCinematicLocked(fight))return 0;
  const floor=Math.max(bridgePhaseHpFloor(fight)+1,fight.contributed?BRIDGE_RETREAT_HP+1:195);
  const amount=Math.max(0,Math.min(Math.round(raw),boss.hp-floor));
  if(amount<=0)return 0;
  boss.hp-=amount;boss.hitFlashTimer=.13;ctx.hudVitalDirty=true;
  spawnDamageText(ctx,boss.x+boss.w/2,boss.y-7,amount,kind,false);
  spawnFloatingText(ctx,boss.x+boss.w/2,boss.y-25,names[id]+' · '+label,'#a7e5ff',.72);
  spawnBurst(ctx,boss.x+boss.w/2,boss.y+boss.h*.48,id==='karma'?'#aaf6be':'#a7e5ff',6,112);
  return amount;
}
export function onBridgeAllyProjectileHit(ctx:GameEngineContext,proj:Projectile,multiplier=1):number {
  const id=proj.bridgeAlly;if(!id)return 0;
  const a=ctx.bridgeAssist?.allies?.[id],b=a?.brain;
  const amount=bridgeAllyHit(ctx,id,proj.damage*multiplier,proj.damageKind??'magic',proj.bridgeAllyMove?.toUpperCase()??'ĐÁNH');
  if(!b||amount<=0)return amount;
  if(id==='irelia'&&proj.bridgeAllyMove==='r'){
    b.markedUntil=ctx.time+IRELIA_MARK_SECONDS;
    recordIreliaPassiveHit(b.visual,newIreliaPassiveCast(),true);
  }
  if(id==='karma'&&proj.bridgeAllyMove==='q'){
    if(proj.karmaQVisual==='normal')b.cooldowns.r=Math.max(0,b.cooldowns.r-.75);
    ctx.bridgeAssist!.slowUntil=Math.max(ctx.bridgeAssist!.slowUntil,ctx.time+1.25);
  }
  return amount;
}
export function updateBridgeAllyTactics(ctx:GameEngineContext,fight:BridgeAssist,dt:number) {
  const allies=fight.allies;if(!allies||!fight.opened||bridgeCinematicLocked(fight)||fight.enemy.dead)return;
  const now=ctx.time,boss=fight.enemy,p=ctx.player,bx=boss.x+boss.w/2,by=boss.y+boss.h*.5;
  const deck=REGIONS.ionia_bridge.platforms.find(f=>f.style==='bridge');if(!deck)return;
  const deckY=deck.y;
  const arena=bridgeArenaBounds(fight);
  const clamp=(x:number,a:BridgeAllyState)=>Math.max((arena?.left??deck.x)+a.w/2+10,Math.min((arena?.right??deck.x+deck.w)-a.w/2-10,x));
  const attack=boss.atakhanAction,announced=!!attack&&!attack.resolved;
  const grounded=Math.abs(boss.y+boss.h-deck.y)<=100;
  const threatened=(body:{x:number;y:number;w:number;h:number},id:Recipient)=>{
    const inbound=ctx.projectiles.some(q=>!q.fromPlayer&&q.life>0&&Math.hypot(q.x-body.x-body.w/2,q.y-body.y-body.h/2)<165&&
      (body.x+body.w/2-q.x)*q.vx+(body.y+body.h/2-q.y)*q.vy>0);
    if(inbound)return true;
    if(!announced||!attack)return false;
    if(attack.kind==='volley'){
      const targeted=id==='player'?attack.targetRef?.kind==='player':attack.targetRef?.kind==='ally'&&attack.targetRef.id===id;
      return targeted;
    }
    return attack.zones.some(z=>body.x+body.w+7>z.x&&body.x-7<z.x+z.w&&body.y+body.h>z.y&&body.y<z.y+z.h);
  };
  const party=()=>[{id:'player' as const,body:p,hp:p.hp,maxHp:p.maxHp},...Object.values(allies).filter(live).map(a=>({id:a.id,body:bridgeAllyBox(a),hp:a.hp,maxHp:a.maxHp}))];
  const shield=(id:Recipient,amount:number,seconds:number,source:'karma'|'shen')=>{
    if(id==='player'){
      fight.guardHp=Math.max(ctx.time<fight.guardUntil?fight.guardHp:0,amount);
      fight.guardUntil=Math.max(fight.guardUntil,now+seconds);fight.guardSource=source;
      if(source==='karma')fight.playerKarmaShieldAt=now;
      spawnFloatingText(ctx,p.x+p.w/2,p.y-25,names[source]+' · LÁ CHẮN','#a7f3d0',.75);
    }else grantBridgeAllyShield(allies[id],amount,seconds,now,source==='karma');
  };
  for(const a of Object.values(allies)){
    a.moving=false;
    if(!live(a))continue;
    const id=a.id,brain=ensureBrain(a,ctx.save.level),v=brain.visual,cd=brain.cooldowns,box=bridgeAllyBox(a);
    const policy=CHALLENGE_IONIAN_BOT_POLICIES[id],dx=bx-a.x,d=Math.abs(dx),y=Math.abs(by-(a.y+a.h/2)),dir:1|-1=dx>=0?1:-1;
    const level=Math.max(3,Math.min(6,ctx.save.level)),atk=(id==='irelia'?25:id==='shen'?22:19)+(level-3)*2,ap=(id==='karma'?27:22)+(level-3)*2;
    const vulnerable=grounded&&y<95;
    brain.think=Math.max(0,brain.think-dt); for(const k of Object.keys(cd) as Move[])cd[k]=Math.max(0,cd[k]-dt);
    for(const k of ['actionTimer','hurtAnimTimer','shenDomeTimer','moveBoostTimer'] as const)v[k]=Math.max(0,v[k]-dt);
    if(v.ringEffect&&(v.ringEffect.life-=dt)<=0)v.ringEffect=null;
    updateResource(brain.resource,dt);
    if(id==='irelia')tickIreliaPassive(v,dt);
    if(id==='karma'){const late=tickKarmaMantra(v,dt);if(late!==null)cd.r=Math.max(0,getAllyChampionCooldowns(id,level).R-late);}
    if(id==='shen')tickShenKit(v,box,now,dt,[boss],()=>{fight.slowUntil=Math.max(fight.slowUntil,now+.25);return true;},party().map(x=>x.body));
    const damage=(raw:number,k:DamageKind,label:string)=>bridgeAllyHit(ctx,id,raw,k,label);
    const passive=()=>recordIreliaPassiveHit(v,newIreliaPassiveCast(),true);
    const shenPassive=()=>triggerShenPassive(v,a.maxHp,(n,s)=>shield(id,n,s,'shen'));
    if(id==='irelia'&&v.ireliaECutDelay!==undefined&&v.ireliaECut){
      v.ireliaECutDelay-=dt;
      if(v.ireliaECutDelay<=1e-8){v.ireliaECutDelay=undefined;v.ireliaECut.at=now;
        if(ireliaECutHits(v.ireliaECut,boss)&&damage(ap*IRELIA_E_MAGIC_RATIO,'magic','E ĐÁNH DẤU')>0){brain.markedUntil=now+IRELIA_MARK_SECONDS;passive();}}
    }
    if(id==='karma'&&brain.tether){
      const t=brain.tether;
      if(d>360||y>175){brain.tether=undefined;v.beamEffect=null;}
      else {
        const due=advanceKarmaW(t,dt);
        v.beamEffect={x1:a.x,y1:a.y+a.h/2,x2:bx,y2:by,color:'#34d399',life:.75,maxLife:.75};
        for(let i=0;i<due;i++){const dealt=damage(ap*(t.mantra?KARMA_MANTRA_W_TICK_RATIO:KARMA_W_TICK_RATIO),'magic','W DÂY');if(dealt&&!t.mantra&&!t.refunded){cd.r=Math.max(0,cd.r-.75);t.refunded=true;}}
        if(t.remaining<=1e-8){damage(ap*(t.mantra?KARMA_MANTRA_W_BURST_RATIO:KARMA_W_BURST_RATIO),'magic','W NỔ');fight.slowUntil=Math.max(fight.slowUntil,now+1.2);brain.tether=undefined;v.beamEffect=null;}
      }
    }
    const cast=brain.cast;
    if(cast){
      if(id==='irelia'&&cast.move==='w'&&!cast.resolved)v.ireliaWHold=Math.max(0,v.actionDuration-v.actionTimer);
      if(id==='irelia'&&cast.move==='e'&&v.ireliaEPlacement)v.ireliaEPlacement.remaining=Math.max(0,v.ireliaEPlacement.remaining-dt);
      if(!cast.resolved&&v.actionTimer<=v.actionDuration-cast.impactAt+1e-8){cast.resolved=true;resolve(cast);}
      if(v.actionTimer<=0){brain.cast=undefined;v.actionKind='none';}
      continue;
    }
    const danger=threatened(box,id);
    const needs=party().filter(t=>t.hp>0&&(threatened(t.body,t.id)||t.hp/t.maxHp<.48)).sort((x,y)=>x.hp/x.maxHp-y.hp/y.maxHp);
    const evadeCandidates=announced&&attack?.zones.length&&danger?attack.zones.flatMap(z=>[z.x-a.w/2-18,z.x+z.w+a.w/2+18]).map(x=>clamp(x,a)).filter(x=>!threatened({...box,x:x-a.w/2},id)).sort((x,y)=>Math.abs(x-a.x)-Math.abs(y-a.x)):[];
    const evade=evadeCandidates[0],canEvade=evade!==undefined&&Math.abs(evade-a.x)<=formation[id].speed*1.45*Math.max(.05,(attack?.windup??0)-(attack?.elapsed??0));
    const can=(m:Move)=>cd[m]<=1e-8&&(m==='basic'||canSpendResource(brain.resource,championSkillCost(id,m.toUpperCase() as 'Q'|'W'|'E'|'R')));
    let move:Move|undefined,recipient:Recipient|undefined;
    if(brain.think<=0){
      brain.think=policy.think;
      if(id==='irelia'){
        if(danger&&can('w')&&!canEvade)move='w';
        else if(!danger&&vulnerable){
          if(brain.markedUntil>now&&d<=IRELIA_Q_RANGE_X&&can('q'))move='q';
          else if(d>=42&&d<=IRELIA_E_HALF_RANGE+boss.w/2&&can('e'))move='e';
          else if(d>=100&&d<=395&&can('r'))move='r';
          else if(d>=90&&d<=IRELIA_Q_RANGE_X&&can('q'))move='q';
          else if(d<=IRELIA_BOT_BASIC_CAST_REACH+boss.w*.25&&can('basic'))move='basic';
          else if(d<165&&boss.aiState==='recover'&&can('w'))move='w';
        }
      }else if(id==='shen'){
        const injured=needs.find(t=>t.hp/t.maxHp<.68&&t.id!==id&&Math.abs(t.body.x+t.body.w/2-a.x)<=420);
        if(injured&&can('r')&&!danger){move='r';recipient=injured.id;}
        else if(needs.some(t=>v.shenBlade&&shenInsideRefuge(v.shenBlade,t.body))&&can('w'))move='w';
        else if(!danger&&vulnerable){
          if(d<=125&&can('q')&&v.shenEmpowerStacks===0)move='q';
          else if(d>=85&&d<=176&&can('e'))move='e';
          else if(d<=100&&can('basic'))move='basic';
        }
      }else{
        const needy=needs.find(t=>Math.hypot(t.body.x+t.body.w/2-a.x,t.body.y+t.body.h/2-a.y-a.h/2)<370);
        if(!v.karmaMantra&&can('r')&&(needy&&can('e')||!danger&&vulnerable&&can('q')&&d<=490))move='r';
        else if(needy&&can('e')){move='e';recipient=needy.id;}
        else if(!danger&&vulnerable){
          if(d<=520&&can('q'))move='q';
          else if(d<=360&&can('w')&&!brain.tether)move='w';
          else if(d<=470&&can('basic'))move='basic';
        }
      }
      if(move){start(move,recipient);continue;}
    }
    const spec=formation[id],desired=clamp(bx-dir*spec.range,a);
    const target=evade??desired;
    a.facing=dir;
    if(evade!==undefined||!danger&&Math.abs(d-spec.range)>spec.band&&!threatened({...box,x:target-a.w/2},id)){
      const step=Math.sign(target-a.x)*Math.min(Math.abs(target-a.x),spec.speed*(evade!==undefined?1.45:1)*Math.min(.05,dt));
      a.x=clamp(a.x+step,a);a.moving=Math.abs(step)>1e-5;
      if(id==='shen')v.shenRunDistance=(v.shenRunDistance+Math.abs(step))%98;
    }
    function start(move:Move,recipient?:Recipient){
      const durations=getAllyChampionCooldowns(id,level);
      let impactAt=IONIAN_BOT_WINDUP[move];
      if(id==='irelia'&&move==='w')impactAt=danger?Math.max(.23,Math.min(1.15,(attack?.windup??.5)-(attack?.elapsed??0)+.12)):.25;
      if(id==='shen'&&move==='r')impactAt=SHEN_R_CHANNEL_SECONDS;
      if(move==='basic')cd.basic=getChampionBasicAttackTime(id,level)/(id==='irelia'?ireliaPassiveAttackSpeedMultiplier(v.ireliaPassiveStacks):id==='shen'?shenQSpeed(v):1);
      else if(!(id==='karma'&&move==='r'))cd[move]=durations[move.toUpperCase() as 'Q'|'W'|'E'|'R'];
      if(move!=='basic')spendResource(brain.resource,championSkillCost(id,move.toUpperCase() as 'Q'|'W'|'E'|'R'));
      brain.cast={move,facing:dir,impactAt,resolved:false,mantra:id==='karma'&&v.karmaMantra&&move!=='r'&&move!=='basic',recipient};
      v.actionKind=move;v.actionTimer=v.actionDuration=impactAt+.2;a.facing=dir;
      if(id==='irelia'&&move==='e'){v.ireliaEPlacement=placeIreliaE(a.x,a.y+a.h/2,dir);soundFX.playIonianCue(id,'eplace',undefined,'bot');}
      if(id==='irelia'&&move==='w'){v.ireliaWHold=0;v.ireliaWReleased=false;v.ireliaWFinish=undefined;soundFX.playIreliaWCharge();}
      if(id==='shen'&&move==='basic')v.shenBasicEmpowered=v.shenEmpowerStacks>0;
      if(id==='shen'&&move==='r'&&recipient){const target=party().find(t=>t.id===recipient);if(target){shield(recipient,shenRShield(target,ap),SHEN_R_SHIELD_SECONDS,'shen');soundFX.playIonianCue(id,'r',undefined,'bot');}}
    }
    function resolve(c:NonNullable<BridgeAllyBrain['cast']>){
      const move=c.move,face=c.facing,ax=a.x,ay=a.y+a.h/2;
      const reach=(range:number,height=95)=>vulnerable&&d<=range&&y<=height&&dx*face>=-boss.w/2;
      const hit=(n:number,k:DamageKind,label:string,range:number)=>reach(range)?damage(n,k,label):0;
      if(!(id==='shen'&&move==='r')&&!(id==='irelia'&&move==='e'))soundFX.playIonianCue(id,id==='karma'&&c.mantra&&move==='q'?'mantraQ':id==='karma'&&c.mantra&&move==='e'?'mantraE':id==='shen'&&move==='basic'&&v.shenEmpowerStacks>0?'empoweredBasic':move,undefined,'bot');
      if(id==='irelia'){
        const power=atk+ireliaPassiveAttackBonus(v.ireliaPassiveStacks);
        if(move==='e'&&v.ireliaEPlacement){const first=v.ireliaEPlacement;v.ireliaEPlacement=undefined;let cut=endIreliaE(first,ax,ay,face,now);if(!ireliaECutHits(cut,boss))cut=endIreliaE(first,ax,ay,face===1?-1:1,now);v.ireliaECut=cut;v.ireliaECutDelay=IRELIA_E_CUT_DELAY_SECONDS;soundFX.playIonianCue(id,'e',undefined,'bot');}
        if(move==='q'&&reach(IRELIA_Q_RANGE_X,120)){const x=clamp(getIreliaQLandingX(box,boss,face)+a.w/2,a);a.x=x;a.facing=getIreliaQFacingAtLanding(bridgeAllyBox(a),boss,face);v.ireliaQVisual=beginIreliaQVisual(now,ax,x,a.y+a.h,face,{x:bx,y:by},a.facing);if(damage(power*IRELIA_Q_ATTACK_RATIO,'physical','Q ĐÂM KIẾM')>0){if(brain.markedUntil>now){cd.q=0;brain.markedUntil=0;}passive();}}
        if(move==='w'){const held=v.ireliaWHold??0;v.ireliaWHold=undefined;v.ireliaWReleased=true;cd.w=IRELIA_W_COOLDOWN;v.ireliaWFinish={at:now,facing:face,origin:{x:ax,y:a.y+a.h},aim:reach(205)?{x:bx,y:by}:{x:ax+face*108,y:ay},turns:held/IRELIA_W_ORBIT_SECONDS};if(hit(power*ireliaWStrikeRatio(held),'physical','W',205)>0){brain.markedUntil=now+IRELIA_MARK_SECONDS;passive();}}
        if(move==='basic'){const struck=hit(power*.82,'physical','ĐÁNH THƯỜNG',IRELIA_BOT_BASIC_HIT_REACH+boss.w*.25)>0;recordIreliaBasicVisual(v,now,face,struck?{x:bx,y:by}:{x:ax+face*76,y:ay},struck);}
        if(move==='r'){const volley=newIreliaRVolleyVisual(face);for(const blade of IRELIA_R_BLADE_LAYOUT)ctx.projectiles.push({bridgeAlly:id,bridgeAllyMove:'r',x:ax+face*(24+blade.x),y:ay+blade.y,vx:IRELIA_R_FLIGHT_SPEED*face,vy:0,radius:11,damage:power*IRELIA_R_BLADE_ATTACK_RATIO,ireliaRBladeId:blade.id,ireliaRVolleyVisual:volley,color:'#e0f2fe',glowColor:'rgba(56,189,248,.9)',fromPlayer:true,life:IRELIA_R_FLIGHT_SECONDS,style:'arrow',damageKind:'magic',isSkill:true});}
      }else if(id==='shen'){
        if(move==='q'){beginShenQ(v,bridgeAllyBox(a),now);shenPassive();}
        if(move==='w'){beginShenW(v,bridgeAllyBox(a),party().map(t=>t.body));shenPassive();}
        if(move==='r'&&c.recipient){const t=party().find(q=>q.id===c.recipient);if(t){a.x=clamp(t.body.x+t.body.w/2-face*44,a);v.shenBlade={x:a.x,y:a.y+a.h/2,hits:new Set()};shenPassive();}}
        if(move==='e'&&reach(176)){a.x=clamp(bx+face*32,a);if(damage(shenEDamage(a.maxHp,ap),'magic','E VÔ ẢNH BỘ')>0)refundShenEnergy(brain.resource);shenPassive();}
        if(move==='basic'&&hit(atk*.85,'physical','ĐÁNH THƯỜNG',100)>0&&v.shenEmpowerStacks>0){v.shenEmpowerStacks--;damage(Math.min(42,shenQDamage(boss.maxHp,ap,v.shenQStrong??false)),'magic','Q KIẾM HỒN');refundShenEnergy(brain.resource);}
      }else{
        const mantra=c.mantra&&v.karmaMantra;
        if(mantra){v.karmaMantra=false;v.karmaMantraTimer=0;cd.r=getAllyChampionCooldowns(id,level).R;}
        if(move==='r'){v.karmaMantra=true;v.karmaMantraTimer=KARMA_MANTRA_HOLD_SECONDS;}
        if(move==='e'){const effect=mantra?KARMA_MANTRA_E:KARMA_E;const selected=c.recipient??id;const target=party().find(t=>t.id===selected);if(target){const targets=mantra?party().filter(t=>Math.hypot(t.body.x+t.body.w/2-target.body.x-target.body.w/2,t.body.y-target.body.y)<=KARMA_MANTRA_E_RADIUS):[target];for(const t of targets){shield(t.id,Math.round(t.maxHp*effect.shieldRatio),effect.shieldSeconds,'karma');if(mantra)healFromKarmaE(t.id==='player'?p:allies![t.id],effect.healRatio);}ctx.hudVitalDirty=true;}}
        if(move==='w'&&d<=360){brain.tether={remaining:KARMA_W_LINK_SECONDS,ticks:0,mantra,refunded:false};}
        if((move==='q'&&d<=520)||(move==='basic'&&d<=480)){const skill=move==='q',speed=skill?620:KARMA_BOT_BASIC_BOLT_SPEED,source={...bridgeAllyBox(a),onGround:Math.abs(a.y+a.h-deckY)<2},origin=karmaHandOrigin(source,face),angle=Math.atan2(by-origin.y,bx-origin.x);ctx.projectiles.push({bridgeAlly:id,bridgeAllyMove:move,...origin,karmaFlight:karmaProjectileFlight(source,origin,boss),vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,homing:skill?undefined:{target:{kind:'enemy',uid:boss.uid},turnRate:RANGED_BASIC_TURN_RATE},lockedTargetOnly:!skill,radius:skill?(mantra?20:13):8,damage:skill?ap*(mantra?2.1:1.3):atk*.8,damageKind:skill?'magic':'physical',color:mantra?'#d9f99d':'#86efac',glowColor:'rgba(52,211,153,.9)',fromPlayer:true,life:skill?1:KARMA_BOT_BASIC_BOLT_LIFETIME,style:'orb',isSkill:skill,karmaQVisual:skill?(mantra?'mantra':'normal'):'basic',karmaMantraBlastDamage:mantra&&skill?ap*KARMA_BLAST_POWER:undefined});}
      }
    }
  }
}
