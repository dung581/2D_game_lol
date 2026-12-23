import type { ChampionKind } from '../types';
import type { RenderPlayerState } from '../renderer';
import { drawYasuo, drawTornado, drawWindWall } from '../champions/yasuoRenderer';
import { drawYone } from '../champions/yoneRenderer';
import { drawZed } from '../champions/zedRenderer';
import { createZedState } from '../champions/zedCombat';
import { KARMA_MANTRA_HOLD_SECONDS } from '../champions/karmaPassive';
import { createInitialAllyChampionState } from '../champions/ioniaAlliesCombat';
import { drawPlayableIonianChampion } from './ioniaAlliesRenderer';
import { beginIreliaQVisual } from './ireliaQVisual';
import { YONE_MOVES, type YoneAction } from '../yone';
import type { YasuoAnimName } from '../sprites';

import { getDevAnimation } from './devAnimationCatalog';
export function previewPlayer(id:string,t:number,duration:number,facing:1|-1):RenderPlayerState {
  const progress=Math.min(.9999,Math.max(0,t/duration));
  return {x:0,y:0,w:42,h:64,vx:(id==='run'||id==='shenRunQ')?210:0,vy:id==='jump'?-650+progress*1300:0,
    facing,onGround:id!=='jump',hp:id==='defeat'?0:100,hpPotionRegenTimer:0,
    defeatTimer:id==='defeat'?Math.max(.001,progress*.72):0,scaleX:1,scaleY:1,
    hitFlashTimer:id==='hurt'?.16*(1-progress):0,invulnTimer:0,dashingTimer:0,wAnimTimer:0,ultTimer:0,
    attackAnimTimer:0,attackAnimKind:'basic',basicAttackVariant:1,qStacks:0,qStackTimer:0,q3ReadyFadeTimer:0,scarfPoints:[],afterimages:[]};
}

/** Isolated visual preview; no input events, damage, cooldowns, save or engine mutation. */
export function drawDevAnimation(ctx:CanvasRenderingContext2D,champion:ChampionKind,id:string,time:number,player:RenderPlayerState):boolean {
  const clip=getDevAnimation(champion,id);
  if(!clip)return false;
  const facing=player.facing;
  const t=((time%clip.duration)+clip.duration)%clip.duration;
  const p=previewPlayer(clip.id,t,clip.duration,facing);
  Object.assign(p,{x:player.x,y:player.y,w:player.w,h:player.h});
  const cx=player.x+player.w/2, floor=player.y+player.h;
  const progress=t/clip.duration;
  ctx.save();
  if(clip.id==='jump')p.y-=Math.sin(progress*Math.PI)*28;
  if(champion==='yasuo'){
    if(clip.id==='r')p.ultTimer=.96-t;
    else if(clip.id==='jump')p.devYasuoAnimOverride='auto';
    else if(clip.id==='q3_aura') {p.qStacks=2;p.qStackTimer=8-t;}
    else if(clip.id==='wind_wall')drawWindWall(ctx,{x:cx+facing*62-12,y:floor-123,w:24,h:126,facing,life:3.8-t,maxLife:3.8},t);
    else if(clip.id==='q3_tornado')drawTornado(ctx,{x:cx+facing*(35+progress*95),y:floor-36,vx:576*facing,radius:52,life:.65-t,damage:0,hitIds:new Set(),rotation:t*10},t);
    else p.devYasuoAnimOverride=clip.id as YasuoAnimName;
    drawYasuo(ctx,p,t);
  }else if(champion==='yone'){
    const kind=clip.id as keyof typeof YONE_MOVES;
    const move=YONE_MOVES[kind];
    const action:YoneAction|null=move?{kind,elapsed:progress*move.duration,duration:move.duration,x:p.x,y:p.y,endX:p.x,facing,impacts:[]}:null;
    const spirit=clip.id==='spirit'||clip.id==='eBack'||clip.id==='eStart'?{x:p.x-facing*70,y:p.y,facing,remaining:1}:null;
    drawYone(ctx,p,{action,spirit,shield:0},t);
  }else if(champion==='zed'){
    if(['basic','q','w','e','r'].includes(clip.id)){
      p.attackAnimKind=(clip.id==='q'?'q1':clip.id) as typeof p.attackAnimKind;
      p.attackAnimTimer=clip.duration-t;
    }
    if(clip.id==='defeat')ctx.globalAlpha*=1-progress;
    drawZed(ctx,p,createZedState(),t);
  }else{
    const state=createInitialAllyChampionState();
    const id=clip.id;
    const action=id==='basic'||id==='basicDown'||id==='basicUp'||id==='empowered'||id==='shenBasic2'||id==='shenEmpowered2'?'basic':id==='mantra'?'r':id;
    if(['basic','q','w','e','r'].includes(action)){
      state.actionKind=action as 'basic'|'q'|'w'|'e'|'r';
      state.actionDuration=clip.duration;
      state.actionTimer=clip.duration-t;
    }
    if(id==='hurt')state.hurtAnimTimer=.48*(1-progress);
    if(champion==='karma'&&id==='mantra'){state.karmaMantra=true;state.karmaMantraTimer=KARMA_MANTRA_HOLD_SECONDS-t;}
    if(champion==='shen'&&(id==='empowered'||id==='shenEmpowered2'||id==='shenIdleQ'||id==='shenRunQ')){state.shenEmpowerStacks=3;state.shenBasicEmpowered=true;}
    if(champion==='shen'&&(id==='run'||id==='shenRunQ'))state.shenRunDistance=(t*210)%98;
    if(champion==='shen'&&id==='w')state.shenDomeTimer=clip.duration-t;
    if(champion==='shen'&&id==='w'){state.actionDuration=.5;state.actionTimer=Math.max(0,.5-t);}
    if(champion==='irelia'){
      if(id==='basicDown'||id==='basicUp')state.ireliaBasicVisual={startedAt:0,swing:id==='basicDown'?'down':'up',facing,aim:{x:cx+facing*60,y:floor-36},hit:true};
      if(id==='q')state.ireliaQVisual=beginIreliaQVisual(0,cx-facing*55,cx,floor,facing);
      if(id==='w')state.ireliaWHold=t;
    }
    drawPlayableIonianChampion(ctx,champion,p,{...state,shenPreviewVariant:id==='shenBasic2'||id==='shenEmpowered2'?2:1},0,t,[],undefined,true);
  }
  ctx.restore();
  return true;
}
