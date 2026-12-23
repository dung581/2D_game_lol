// Offline only. Both sides automated: challenger uses ordinary player controls,
// defender uses the actual production Dev bot. They are not mechanically symmetric.
import {YasuoGameEngine} from '../src/game/engine';
import {soundFX} from '../src/game/audio';
import {HARD_DEV_YASUO_BOT_POLICY,HARD_DEV_YONE_BOT_POLICY,type YasuoBotPolicy,type YoneBotPolicy} from '../src/game/championBot';
import {CHALLENGE_IONIAN_BOT_POLICIES,getIonianBotPolicy,type IonianBotPolicy} from '../src/game/champions/ionianBot';
import {createInitialAllyChampionState} from '../src/game/champions/ioniaAlliesCombat';
import type {GameEngineContext} from '../src/game/systems/context';
import type {ChampionKind} from '../src/game/types';
import {REGIONS} from '../src/game/worldData';
import {createDevBotGear} from '../src/game/systems/devBotGear';
import {computeChampionStats} from '../src/game/systems/combat';
import {ioniaGearBonus} from '../src/game/systems/ioniaGear';
import type {PlayerSaveData} from '../src/game/types';
export const CHAMPS=['yasuo','yone','karma','shen','irelia'] as const;
export type Style={name:string;range:number;retreat:number;think:number;defend:boolean;combo:boolean};
export const STYLES:Style[]=[
 {name:'rush',range:72,retreat:0,think:.12,defend:false,combo:false},
 {name:'bait',range:153,retreat:115,think:.15,defend:true,combo:false},
 {name:'kite',range:310,retreat:245,think:.09,defend:true,combo:false},
 {name:'combo',range:80,retreat:58,think:.085,defend:true,combo:true},
];
export type Defense=YasuoBotPolicy|YoneBotPolicy|IonianBotPolicy;
export function baseline(champ:ChampionKind):Defense {
 if(champ==='zed')throw new Error('Zed self-play policy not implemented yet');
 return champ==='yasuo'?HARD_DEV_YASUO_BOT_POLICY:champ==='yone'?HARD_DEV_YONE_BOT_POLICY:CHALLENGE_IONIAN_BOT_POLICIES[champ];
}
export function variants(champ:ChampionKind,base:Defense):Defense[]{
 if(champ==='yasuo')return [base,{...base,pursuitSpacing:60,closeGap:280,punishOpening:true,readMotion:true,thinkPeriod:.055},{...base,pursuitSpacing:90,retreatBefore:45,closeGap:210,punishOpening:true,thinkPeriod:.09}];
 if(champ==='yone')return [base,{...base,pursuitSpacing:55,reactR:true,earlyQ:true,prioritizeW:true,thinkPeriod:.055},{...base,pursuitSpacing:85,retreatBefore:44,reactR:true,lowHpRecall:.35,thinkPeriod:.09}];
 if(champ==='karma')return [base,{...base,approach:390,retreat:265,think:.075,smartWindows:true},{...base,approach:265,retreat:150,think:.08,pursueTether:true,preferShieldPunch:true}];
 if(champ==='shen')return [base,{...base,approach:43,think:.06,prioritizeGapClose:true,smartWindows:true,shenDomeRange:170,shenHoldR:true},{...base,approach:68,think:.095,preferShieldPunch:true,nearSkill:98,shenDomeRange:112}];
 return [base,{...base,approach:48,think:.065,prioritizeGapClose:true,ireliaCombo:true,holdWForThreat:true,predictCut:true,smartWindows:true},{...base,approach:64,think:.095,ireliaCombo:true,nearSkill:42}];
}
export const rng=(seed:number)=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const noop=()=>{};
export function duel(left:ChampionKind,right:ChampionKind,style:Style,policy:Defense,seed:number,record=true,loadout:{equipped?:boolean;stock?:number;leftGear?:PlayerSaveData['ioniaGear'];rightGear?:PlayerSaveData['ioniaGear'];level?:number}={}){
 if(left==='zed'||right==='zed')throw new Error('Zed self-play policy not implemented yet');
 const original=Math.random,random=rng(seed);Math.random=rng(seed);
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
 soundFX.setMuted(true);
 const engine=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as unknown as HTMLCanvasElement,
 {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 const {state:c,update}=engine as unknown as {state:GameEngineContext;update(dt:number):void};
 const tap=(key:string)=>{engine.setTouchKey(key,true);engine.setTouchKey(key,false);};
 const events:{ms:number;side:'challenger'|'defender';action:string;accepted?:boolean}[]=[];
 try{
  engine.startDevMode();if(loadout.level!==undefined)engine.setDevConfig({level:loadout.level});engine.selectDevUnit(left);engine.selectDevUnit(`${right}_bot`);
  c.dev.panelOpen=false;c.dev.enemyAiActive=true;c.dev.godMode=false;c.dev.noCooldown=false;c.dev.timeScale=1;
  const p=c.player,e=c.enemies.find(e=>e.bot&&e.bot.champion===right)!;
  if(!e?.bot)throw Error('No bot');
  const b=e.bot;c.enemies=[e];
  if(right==='yasuo')b.yasuoPolicy=policy as YasuoBotPolicy;
  else if(right==='yone')b.yonePolicy=policy as YoneBotPolicy;
  else b.ionian={visual:createInitialAllyChampionState(),marked:0,tether:0,policy:(policy===baseline(right)?getIonianBotPolicy(right,left,true):policy) as IonianBotPolicy};
  const useGear=loadout.equipped??true,stock=loadout.stock??99;
  if(useGear){
   c.save.ioniaGear=loadout.leftGear??createDevBotGear(left,c.save.level).gear;c.recalcPlayerStats(true);
   if(loadout.rightGear){b.devGear=createDevBotGear(right,c.save.level);b.devGear.gear=loadout.rightGear;const stats=computeChampionStats(c.save.level,right),bonus=ioniaGearBonus(loadout.rightGear);e.hp=e.maxHp=stats.maxHp+bonus.maxHp;e.atk=Math.round(stats.attack*.84)+bonus.attack;e.magicPower=stats.magicPower+bonus.magicPower;}
  }
  else {c.save.ioniaGear={};c.recalcPlayerStats(true);b.devGear=undefined;const stats=computeChampionStats(c.save.level,right);e.hp=e.maxHp=stats.maxHp;e.atk=Math.round(stats.attack*.84);e.magicPower=stats.magicPower;}
  p.invulnTimer=0;c.save.hpPotions=b.hpPotions=stock;
  c.save.manaPotions=p.resource?.kind==='mana'?stock:0;
  if(b.devGear)b.devGear.mpPotions=e.resource?.kind==='mana'?stock:0;
  const dir=seed%2?1:-1;p.x=950;e.x=p.x+dir*(155+225*random());p.facing=dir;e.facing=dir===1?-1:1;
  const frames:unknown[][]=[];const dt=1/60;let next=0,hold=-1,lastE=-1,move=0,elapsed=0,cumulative=0,prevP=1,prevE=1,stall=0,close=0;
  let lastBot='',previousMove=0,lastMoveMs=-200;
  let attempted:{key:string;ms:number;slot:number;before:number;special:string}|undefined;
  const norm=(x:number,max:number)=>Math.max(0,x)/Math.max(1,max);
  const hp=()=>[norm(p.hp,p.maxHp),norm(e.hp,e.maxHp)];
  const round=(n:number)=>Math.round(n*1000)/1000;
  const cooldowns=()=>[p.basicAttackCooldown,p.cdQ,p.cdW,p.cdE,p.cdR];
  const special=()=>[p.qStacks,c.allyChampion.actionKind,c.allyChampion.ireliaEPlacement?1:0,c.allyChampion.ireliaWHold!==undefined?1:0,c.allyChampion.karmaMantra?1:0,c.yone.action?.kind||'',c.yone.spirit?1:0].join('|');
  function action(key:string,t:number){
   const slot=['KeyA','KeyQ','KeyW','KeyE','KeyR'].indexOf(key);
   attempted={key:key==='KeyQ'&&left==='yasuo'&&p.dashingTimer>0?'EQ'+Math.min(3,p.qStacks+1):key,ms:Math.round(t*1000),slot,before:cooldowns()[slot]??0,special:special()};
   tap(key);
  }
  const snap=(t:number)=>{
   const [a,z]=hp();const reward=(prevE-z)-(prevP-a);cumulative+=reward;
   if(Math.abs(reward)<.0001)stall+=.2;
   prevP=a;prevE=z;
   const projectiles=c.projectiles.filter(x=>x.life>0).slice(0,12).map(x=>[Math.round(x.x),Math.round(x.y),Math.round(x.vx),Math.round(x.vy),Number(x.fromPlayer)]);
   if(record)frames.push([Math.round(t*1000),Math.round(p.x),Math.round(p.y),Math.round(p.vx),Math.round(p.vy),p.facing,round(a),Math.round(c.yone.shield),Math.round(p.resource?.current??0),...([p.cdQ,p.cdW,p.cdE,p.cdR].map(round)),Number(p.onGround),p.qStacks,
    Math.round(e.x),Math.round(e.y),Math.round(e.vx),Math.round(e.vy),e.facing,round(z),Math.round(b.shield),Math.round(e.resource?.current??0),...([b.cooldowns.q,b.cooldowns.w,b.cooldowns.e,b.cooldowns.r].map(round)),Number(e.onGround),b.qStacks,round(reward),round(cumulative),projectiles]);
  };
  snap(0);
  for(let tick=0;tick<2520&&p.hp>0&&e.hp>0&&!e.dead;tick++){
   const t=tick*dt;elapsed=t;
   const dx=e.x+e.w/2-p.x-p.w/2,face=dx>=0?1:-1,distance=Math.abs(dx),aligned=Math.abs(p.y+p.h-e.y-e.h)<65;
   if(distance<140&&aligned)close+=dt;
   const ranged=left==='karma',ideal=ranged?Math.max(230,style.range):Math.min(style.range,155);
   const danger=Boolean(b.action||b.ionian?.cast),opening=(e.stunTimer??0)>0||e.airborneTimer>0||b.cooldowns.q>.3&&b.cooldowns.e>.3;
   move=distance>ideal+20?face:distance<Math.min(ideal-18,style.retreat)&&(ranged||p.cdQ>.15&&danger)?-face:0;
   const width=REGIONS[c.save.currentRegion].width;if(p.x<105&&move<0||p.x>width-155&&move>0)move=face;
   if(hold>=0&&t>=hold){engine.setTouchKey('KeyW',false);hold=-1;}
   if(left==='yasuo'&&style.combo&&p.dashingTimer>.02&&p.cdQ<=0&&distance<155&&aligned){action('KeyQ',t);next=t+style.think;}
   else if(t>=next){
    next=t+style.think+random()*.045;
    if(p.hp<p.maxHp*.76&&c.save.hpPotions>0&&p.hpPotionRegenTimer<=0)tap('Digit1');
    if(p.resource?.kind==='mana'&&p.resource.current<p.resource.max*.45&&(c.save.manaPotions??0)>0&&(p.manaPotionRegen??0)<=0)engine.triggerSkillFromUi('MP');
    const projectile=c.projectiles.some(x=>!x.fromPlayer&&x.life>0&&(p.x-x.x)*x.vx>0&&Math.abs(p.x-x.x)<210&&Math.abs(p.y+p.h/2-x.y)<95);
    const tornado=c.tornadoes.some(x=>x.owner&&(p.x-x.x)*x.vx>0&&Math.abs(p.x-x.x)<255);
    if(style.defend&&(projectile||tornado)&&p.onGround){
     if(left==='yasuo'&&p.cdW<=0&&p.facing===face)action('KeyW',t);else{tap('Space');if(record)events.push({ms:Math.round(t*1000),side:'challenger',action:'JUMP'});}
    }else if(p.facing!==face){if(!ranged||p.cdQ<=0||distance>260)move=face;}
    else if(aligned){
     if(hold>=0)move=0;
     else if(left==='irelia'&&style.combo&&c.allyChampion.ireliaEPlacement&&t-lastE>.28){action('KeyE',t);move=0;}
     else if(left==='irelia'&&style.combo&&p.cdW<=0&&danger&&distance<160){engine.setTouchKey('KeyW',true);hold=t+.36;move=0;}
     else if(left==='irelia'&&style.combo&&p.cdR<=0&&distance>=45&&distance<390&&!c.windWalls.length)action('KeyR',t);
     else if(left==='irelia'&&style.combo&&p.cdE<=0&&!c.allyChampion.ireliaEPlacement&&distance<180){action('KeyE',t);lastE=t;}
     else if(left==='karma'&&style.combo&&p.cdR<=0&&p.cdQ<=0&&distance<470&&!c.allyChampion.karmaMantra)action('KeyR',t);
     else if(left==='yasuo'&&p.cdR<=0&&e.airborneTimer>0&&distance<350)action('KeyR',t);
     else if(left==='yone'&&p.cdR<=0&&distance<280&&(opening||danger))action('KeyR',t);
     else if(left==='shen'&&p.cdR<=0&&p.hp<p.maxHp*.34&&distance<220)action('KeyR',t);
     else if(left==='shen'&&p.cdE<=0&&distance>=80&&distance<155&&(!style.defend||opening))action('KeyE',t);
     else if(left==='yasuo'&&p.cdE<=0&&distance>100&&distance<220&&(!style.defend||opening||style.combo&&p.cdQ<=0))action('KeyE',t);
     else if(left==='yone'&&style.combo&&c.yone.spirit&&(c.yone.spirit.remaining<.35||p.hp<p.maxHp*.25))action('KeyE',t);
     else if(left==='yone'&&p.cdE<=0&&!c.yone.spirit&&distance>70&&distance<220&&style.combo)action('KeyE',t);
     else if(left==='karma'&&p.cdE<=0&&distance<190&&(danger||p.hp<p.maxHp*.8))action('KeyE',t);
     else if(left==='karma'&&p.cdW<=0&&distance<185)action('KeyW',t);
     else if(p.cdQ<=0&&distance<(ranged?480:p.qStacks>=2?325:left==='irelia'?260:140))action('KeyQ',t);
     else if(left==='yone'&&p.cdW<=0&&distance<145)action('KeyW',t);
     else if(left==='shen'&&p.cdW<=0&&distance<100&&danger)action('KeyW',t);
     else if(p.basicAttackCooldown<=0&&distance<(ranged?400:80))action('KeyA',t);
    }
   }
   if(record&&move!==previousMove&&t*1000-lastMoveMs>=100){lastMoveMs=t*1000;events.push({ms:Math.round(t*1000),side:'challenger',action:move===0?'STOP':move===face?'APPROACH':'RETREAT'});previousMove=move;}
   engine.setTouchKey('ArrowLeft',move<0);engine.setTouchKey('ArrowRight',move>0);
   update.call(engine,dt);
   if(attempted){const accepted=(cooldowns()[attempted.slot]??0)>attempted.before+.005||special()!==attempted.special;if(record)events.push({ms:attempted.ms,side:'challenger',action:attempted.key,accepted});attempted=undefined;}
   const botAction=b.action?.move||b.ionian?.cast?.move||'';
   if(record&&botAction!==lastBot&&botAction)events.push({ms:Math.round(t*1000),side:'defender',action:botAction.toUpperCase()});
   lastBot=botAction;
   if((tick+1)%12===0)snap((tick+1)*dt);
  }
  snap(elapsed+dt);
  const [ph,eh]=hp();
  const winner=ph<=0&&eh<=0?'draw':ph<=0?'defender':eh<=0||e.dead?'challenger':'timeout';
  const utility=eh-ph+(winner==='defender'?.5:winner==='challenger'?-.5:0);
  // No win bonus for timeouts; idle time is diagnostic, not positive reward.
  return {schema:2,seed,challenger:left,defender:right,style,policy,level:c.save.level,seconds:round(elapsed+dt),
   winner,challengerHp:round(ph),defenderHp:round(eh),defenderUtility:round(utility),closeSeconds:round(close),inactiveSeconds:round(stall),frames,events};
 }finally{engine.destroy();Math.random=original;}
}

export function probeTerrain(champ:ChampionKind,policy:Defense){
 const original=Math.random;Math.random=rng(61001);
 Object.assign(globalThis,{window:{innerWidth:1280,innerHeight:720,addEventListener:noop,removeEventListener:noop},Image:class{}});
 soundFX.setMuted(true);
 const engine=new YasuoGameEngine({clientWidth:1280,clientHeight:720,getContext:()=>({setTransform:noop})} as unknown as HTMLCanvasElement,
 {onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
 const {state:c,update}=engine as unknown as {state:GameEngineContext;update(dt:number):void};
 const results:{map:string;route:string;pass:boolean;seconds:number;finalX:number;finalY:number}[]=[];
 try{
  engine.startDevMode();engine.selectDevUnit('karma');
  for(const region of ['ionia_wind_temple','ionia_spirit_falls'] as const){
   c.loadRegion(region);engine.selectDevUnit(`${champ}_bot`);
   c.dev.panelOpen=false;c.dev.enemyAiActive=true;c.dev.godMode=false;c.dev.noCooldown=false;
   const e=c.enemies.find(x=>x.bot?.champion===champ)!;if(!e?.bot)throw Error('route bot not spawned');
   c.enemies=[e];const p=c.player,b=e.bot;
   if(champ==='yasuo')b.yasuoPolicy=policy as YasuoBotPolicy;
   else if(champ==='yone')b.yonePolicy=policy as YoneBotPolicy;
   else b.ionian={visual:createInitialAllyChampionState(),marked:0,tether:0,policy:policy as IonianBotPolicy};
   const place=(body:typeof p|typeof e,x:number,foot:number)=>Object.assign(body,{x:x-body.w/2,y:foot-body.h,vx:0,vy:0,onGround:true});
   const falls=region==='ionia_spirit_falls',up=falls?465:645,down=falls?765:750;
   place(e,falls?690:640,700);place(p,1000,up);
   if(!falls){p.onGround=false;p.y-=65;p.vy=240;}
   const run=(route:string,y:number)=>{
    let ticks=0;let pass=false;
    for(;ticks<720;ticks++){update.call(engine,1/60);if(e.onGround&&Math.abs(e.y+e.h-y)<.01){pass=true;break;}}
    results.push({map:region,route,pass,seconds:Math.min(12,(ticks+1)/60),finalX:Math.round(e.x),finalY:Math.round(e.y+e.h)});
   };
   run('up',up);place(p,falls?1470:1660,down);run('down',down);
  }
  return results;
 }finally{engine.destroy();Math.random=original;}
}
