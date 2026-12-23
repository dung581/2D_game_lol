import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { spriteImageHeader } from './helpers/spriteImageHeader';
import { shenWeaponPose } from '../src/game/systems/shenWeaponPose';
import { SHEN_SPIRIT_BLADE_SRC, sampleShenSpiritBlade } from '../src/game/systems/shenSpiritBlade';
import { SHEN_W_DOME_SRC, shenRefugeFrame, shenRefugeLayout, shenRefugeExitSample } from '../src/game/systems/shenRefugeVisual';
import { getShenQBladeOrbit, drawPlayableIonianChampion, drawIonianModel } from '../src/game/systems/ioniaAlliesRenderer';
import { advanceShenRunDistance, getShenAirborneAnchor, getShenFrame, selectShenPose, shenSwingVariant, shenDefeatAge, SHEN_RUN_CYCLE_DISTANCE, SHEN_SHEETS, type ShenAnimation } from '../src/game/systems/shenSprites';
import { drawDevAnimation, previewPlayer } from '../src/game/systems/animationPreview';
import { ANIMATION_CLIPS } from '../src/game/systems/devAnimationCatalog';
import { createInitialAllyChampionState } from '../src/game/champions/ioniaAlliesCombat';
const hdr=(src:string)=>spriteImageHeader(readFileSync(new URL('../public'+src,import.meta.url)));
test('Shen remodel: all 16 transparent lossless assets and per-frame pivots',()=>{
  assert.equal(new Set(Object.values(SHEN_SHEETS).map(s=>s.src)).size,14);
  for(const kind of Object.keys(SHEN_SHEETS) as ShenAnimation[]){
    const sheet=SHEN_SHEETS[kind];
    assert.deepEqual(hdr(sheet.src),{width:sheet.count*440,height:400,alpha:true,lossless:true,format:'webp'});
    for(let i=0;i<(sheet.sequence?.length??sheet.count);i++){
      const frame=getShenFrame({kind,frame:i},0);
      assert.ok(frame.sx>=0&&frame.sx+frame.sw<=sheet.count*440);
      assert.equal(frame.anchorX,220);assert.equal(frame.footY,345);
    }
  }
  assert.deepEqual(hdr(SHEN_SPIRIT_BLADE_SRC),{width:600,height:320,alpha:true,lossless:true,format:'webp'});
  assert.deepEqual(hdr(SHEN_W_DOME_SRC),{width:2048,height:256,alpha:true,lossless:true,format:'webp'});
  for(const f of ['shen.webp','shen/idle.webp','shen/run.webp','shen/jump.webp','shen/hit.webp','shen/attack.png','shen/skill.png','shen/run-legs.png','shen/spirit-blade.svg','shen/steel-scabbard.svg']){
    assert.equal(existsSync(new URL('../public/assets/ionia-allies/'+f,import.meta.url)),false,f);
  }
});
test('Shen uses the new specific poses, empowered final swing, and defeat before other animations',()=>{
  const p={onGround:true,vx:0,vy:0,hitFlashTimer:0},s={actionTimer:0,actionDuration:1,actionKind:'none',hurtAnimTimer:0};
  assert.equal(selectShenPose(p,s).kind,'idle');
  assert.equal(selectShenPose(p,{...s,shenEmpowerStacks:3}).kind,'idle-q');
  assert.equal(selectShenPose({...p,vx:85},s).kind,'move');
  for(const [vy,frame] of [[-650,0],[-390,1],[-100,2],[0,3],[290,4]])assert.deepEqual(selectShenPose({...p,onGround:false,vy},s),{kind:'jump',frame});
  assert.deepEqual(selectShenPose(p,{...s,shenLandingTimer:.08}),{kind:'jump',frame:5});
  for(const actionKind of ['q','w','e','r'])assert.equal(selectShenPose(p,{...s,actionKind,actionTimer:.2}).kind,actionKind);
  const basic={...s,actionTimer:.2,actionKind:'basic'};
  assert.equal(selectShenPose(p,basic,1).kind,'attack');
  assert.equal(selectShenPose(p,basic,2).kind,'attack-2');
  assert.equal(selectShenPose(p,{...basic,shenBasicEmpowered:true,shenEmpowerStacks:0},1).kind,'attack-q-1');
  assert.equal(selectShenPose(p,{...basic,shenBasicEmpowered:true},2).kind,'attack-q-2');
  assert.equal(selectShenPose(p,{...basic,hurtAnimTimer:.2}).kind,'hit');
  assert.equal(selectShenPose({...p,defeatTimer:.4},{...basic,hurtAnimTimer:.2}).kind,'defeat');
});
test('run distance and alternating swings stay stable throughout one action',()=>{
 const p={onGround:true,vx:85,vy:0,hitFlashTimer:0},s={actionTimer:0,actionDuration:1,actionKind:'none',hurtAnimTimer:0,shenRunDistance:0};
 assert.deepEqual(Array.from({length:6},(_,i)=>{s.shenRunDistance=advanceShenRunDistance(0,SHEN_RUN_CYCLE_DISTANCE*i/5+.00001);return getShenFrame(selectShenPose(p,s),0).index;}),[0,1,2,3,4,0]);
 const a={},b={};assert.equal(shenSwingVariant(a,true,.3),1);assert.equal(shenSwingVariant(a,true,.15),1);assert.equal(shenSwingVariant(a,true,.3),2);assert.equal(shenSwingVariant(b,true,.3),1);shenSwingVariant(a,false,0);assert.equal(shenSwingVariant(a,true,.3),1);
 assert.equal(getShenAirborneAnchor(getShenFrame({kind:'jump',frame:2},0),.4,3),345);
 assert.equal(shenDefeatAge(a,false,1),undefined);assert.equal(shenDefeatAge(a,true,2),0);assert.equal(shenDefeatAge(a,true,2.5),.5);
});
test('Spirit Blade retains real anchor; W uses arming, active, and end frames',()=>{
  const a=sampleShenSpiritBlade(0,0,90,1,0,3,0,{x:50,y:66});
  assert.equal(a.x,50);assert.equal(a.y,66);assert.equal(a.charged,true);assert.equal(a.frame,0);
  assert.equal(a.angle,0);
  for(const facing of [1,-1] as const)for(const t of [.2,1,2])for(const recall of [0,.5,1]){
    const blade=sampleShenSpiritBlade(0,0,90,facing,t,3,recall,{x:50,y:66});
    assert.equal(blade.angle,0);assert.equal(blade.x,50);assert.ok(Math.abs(blade.y-66)<=90*.06+1e-8);
  }
  assert.equal(sampleShenSpiritBlade(0,0,90,1,.3,0).frame,2);
  assert.equal(shenRefugeFrame(0,true),0);assert.equal(shenRefugeFrame(1.75),3);
  assert.ok(shenRefugeFrame(1)>1&&shenRefugeFrame(1)<6);
  assert.equal(shenRefugeFrame(.2),6);assert.equal(shenRefugeFrame(.08),7);
  assert.equal(shenWeaponPose(0,true,true),'spirit');
  assert.deepEqual(getShenQBladeOrbit(0,0,.05,2),getShenQBladeOrbit(0,0,.05,3).slice(0,2));
});
test('actual Dev player, NPC and shared champion renderer draw only new Shen sprites',()=>{
  const old=globalThis.Image;
  class TestImage{complete=true;src='';get naturalWidth(){return hdr(this.src).width}get naturalHeight(){return hdr(this.src).height}}
  globalThis.Image=TestImage as unknown as typeof Image;
  const events:string[]=[];const noop=()=>{};
  const ctx=new Proxy({globalAlpha:1},{get(t,k){if(k==='globalAlpha')return t.globalAlpha;if(k==='drawImage')return (im:TestImage)=>events.push(im.src);if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop:noop});return noop;},set(t,k,v){if(k==='globalAlpha')t.globalAlpha=v;return true}}) as unknown as CanvasRenderingContext2D;
  try{
    const expected:Record<string,string>={idle:'idle',run:'move',jump:'move',hurt:'hit',defeat:'defeat',basic:'attack-1',shenBasic2:'attack-2',shenIdleQ:'idle-q',shenRunQ:'move-q',q:'q',w:'w',e:'e',r:'r',empowered:'attack-q-1',shenEmpowered2:'attack-q-2'};
    for(const clip of ANIMATION_CLIPS.shen){
      events.length=0;
      assert.ok(drawDevAnimation(ctx,'shen',clip.id,clip.id==='w'?.2:clip.duration/2,previewPlayer('idle',0,1,1)));
      assert.ok(events.some(x=>x.endsWith('/remodel/'+expected[clip.id]+'.webp')),clip.id+' '+events.join(','));
      if(clip.id==='w'){
        const body=events.findIndex(x=>x.endsWith('/remodel/w.webp'));
        const back=events.indexOf(SHEN_W_DOME_SRC),front=events.lastIndexOf(SHEN_W_DOME_SRC);
        assert.ok(back>=0&&back<body&&body<front,'W back layer, body, front layer');
        assert.equal(events.filter(x=>x===SHEN_W_DOME_SRC).length,2);
      }
      assert.ok(events.every(x=>x.includes('/remodel/')));
    }
    events.length=0;drawIonianModel(ctx,'shen',20,100,90,1,false,0,false,1);
    assert.ok(events.some(x=>x.endsWith('/remodel/idle.webp')));
    events.length=0;const state=createInitialAllyChampionState();
    state.actionKind='e';state.actionTimer=.2;state.actionDuration=.4;
    drawPlayableIonianChampion(ctx,'shen',previewPlayer('idle',0,1,1),state,0,1);
    assert.ok(events.some(x=>x.endsWith('/remodel/e.webp')));
  }finally{globalThis.Image=old;}
});

test('W dome stays centered with identical ground radius across all eight source frames',()=>{
  const expected=Array.from({length:8},()=>[128,177,160]);
  for(let index=0;index<8;index++){
    const [px,py,w]=expected[index],d=shenRefugeLayout(index,220,180,86);
    assert.ok(Math.abs(d.x+px*d.width/256-220)<1e-8);
    assert.ok(Math.abs(d.y+py*d.height/256-180)<1e-8);
    assert.ok(Math.abs(w*d.width/256-172)<1e-8);
  }
});

test('W dome appears immediately and keeps its normal dissolve frames',()=>{
  assert.equal(shenRefugeFrame(1.75),3);
  assert.equal(shenRefugeFrame(1.701),3);
  assert.equal(shenRefugeFrame(1.70),3);
  assert.equal(shenRefugeFrame(1.651),3);
  assert.equal(shenRefugeFrame(1.65),3);
  assert.equal(shenRefugeFrame(.2),6);
  assert.equal(shenRefugeFrame(.08),7);
});



test('New W sheet uses one exact registered transform for all eight frames',()=>{
  const first=shenRefugeLayout(0,220,180,86);
  for(let i=1;i<8;i++)assert.deepEqual(shenRefugeLayout(i,220,180,86),first);
});

test('W fades both 2.5D layers smoothly to zero and interpolates the ending poses',()=>{
  assert.equal(shenRefugeExitSample(.24).opacity,1);
  assert.equal(shenRefugeExitSample(.12).opacity,.5);
  assert.equal(shenRefugeExitSample(0).opacity,0);
  assert.equal(shenRefugeExitSample(0,true).opacity,1);
  let previous=1;
  for(let i=0;i<=24;i++){
    const s=shenRefugeExitSample(.24-i*.01);
    assert.ok(s.opacity<=previous+1e-8);
    assert.ok(Math.abs(s.frames.reduce((n,f)=>n+f.weight,0)-1)<1e-8);
    previous=s.opacity;
  }
  const start=shenRefugeExitSample(.239);
  assert.equal(start.frames[0].index,shenRefugeFrame(.24));
  assert.deepEqual(shenRefugeExitSample(.06).frames.map(f=>f.index),[6,7]);
});

test('Shen keeps the Q blade while running and jumping until stacks expire',()=>{
  const p={onGround:true,vx:90,vy:0,hitFlashTimer:0};
  const state={actionTimer:0,actionDuration:1,actionKind:'none',hurtAnimTimer:0,shenRunDistance:40,shenEmpowerStacks:2};
  const q=selectShenPose(p,state),normal=selectShenPose(p,{...state,shenEmpowerStacks:0});
  assert.equal(q.kind,'move-q');assert.equal(normal.kind,'move');
  assert.equal(q.progress,normal.progress);
  assert.equal(selectShenPose({...p,onGround:false},state).kind,'jump-q');
  assert.equal(selectShenPose({...p,onGround:false},{...state,shenEmpowerStacks:0}).kind,'jump');
});
