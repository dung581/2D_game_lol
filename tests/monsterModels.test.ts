import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {ENEMY_TEMPLATES,REGIONS} from '../src/game/worldData';
import {MONSTER_MODEL_SPECS,monsterModelSrc,drawMonsterModel,sampleMonsterPose} from '../src/game/systems/monsterModels';
import type {EnemyEntity,EnemyKind} from '../src/game/types';

test('Every campaign monster has an art source or retained bespoke champion/boss asset',()=>{
 const used=new Set(Object.values(REGIONS).flatMap(r=>r.spawns.map(s=>s.kind)));
 const retained=new Set<EnemyKind>(['dummy','boss_azakana','boss_yone']);
 for(const kind of used){if(retained.has(kind)||ENEMY_TEMPLATES[kind].botChampion)continue;assert.ok(monsterModelSrc(kind),kind);}
 for(const kind of Object.keys(MONSTER_MODEL_SPECS) as EnemyKind[]){
  const path=monsterModelSrc(kind);assert.ok(path);
  const bytes=readFileSync('public'+path);assert.equal(bytes.toString('ascii',8,12),'WEBP',kind);
  assert.ok(bytes.length>2000,kind);
 }
 assert.equal(Object.keys(MONSTER_MODEL_SPECS).length,14);
 for(const kind of retained)assert.equal(monsterModelSrc(kind),undefined);
});

test('Monster model anchors at feet, uses its own aspect, and preserves fallback when texture unavailable',()=>{
 const calls:unknown[][]=[];
 const ctx={save(){},restore(){},translate(){},rotate(){},scale(){},drawImage(...args:unknown[]){calls.push(args);}} as unknown as CanvasRenderingContext2D;
 const img={naturalWidth:300,naturalHeight:400} as HTMLImageElement;
 const e={kind:'temple_sentinel',uid:1,h:63,vx:0,onGround:true,aiState:'patrol',aiTimer:1,telegraphDuration:.5,hitFlashTimer:0} as EnemyEntity;
 assert.equal(drawMonsterModel(ctx,e,1,null),false);
 assert.equal(drawMonsterModel(ctx,e,1,img),true);
 const [_,x,y,w,h]=calls[0] as [unknown,number,number,number,number];
 assert.ok(x<0&&y<0);assert.equal(y+h,0);assert.ok(Math.abs(w/h-.75)<1e-9);
 assert.notDeepEqual(sampleMonsterPose(e,1),sampleMonsterPose({...e,vx:100},1));
 assert.equal(drawMonsterModel(ctx,{...e,kind:'boss_azakana'},1,img),false);
});

test('All 14 monsters have independently drawn 4×4 animation atlases and shared state sampling',async()=>{
 const {monsterAnimationSrc,sampleMonsterAnimation,drawMonsterAnimation,MONSTER_FRAME_SIZE}=await import('../src/game/systems/monsterAnimation');
 for(const kind of Object.keys(MONSTER_MODEL_SPECS) as EnemyKind[]){
   const src=monsterAnimationSrc(kind);assert.ok(src,kind);
   const bytes=readFileSync('public'+src);assert.equal(bytes.toString('ascii',8,12),'WEBP',kind);
   assert.ok(bytes.length>10000,kind);
 }
 const e={kind:'wasteland_stalker',uid:0,h:64,vx:0,aiState:'patrol',aiTimer:0,telegraphDuration:.5,hitFlashTimer:0} as EnemyEntity;
 assert.equal(sampleMonsterAnimation(e,0).state,'idle');
 assert.equal(sampleMonsterAnimation({...e,vx:100},.2).state,'move');
 assert.deepEqual(sampleMonsterAnimation({...e,aiState:'windup',aiTimer:.5},.2),{state:'attack',frame:0,row:2});
 assert.deepEqual(sampleMonsterAnimation({...e,aiState:'windup',aiTimer:.1},.2),{state:'attack',frame:1,row:2});
 assert.deepEqual(sampleMonsterAnimation({...e,aiState:'recover',aiTimer:.42},.2),{state:'attack',frame:2,row:2});
 assert.deepEqual(sampleMonsterAnimation({...e,aiState:'recover',aiTimer:.05},.2),{state:'attack',frame:3,row:2});
 assert.equal(sampleMonsterAnimation({...e,hitFlashTimer:.09},.2).row,3);
 const calls:unknown[][]=[];const ctx={save(){},restore(){},drawImage(...args:unknown[]){calls.push(args);}} as unknown as CanvasRenderingContext2D;
 const src={} as CanvasImageSource;
 assert.equal(drawMonsterAnimation(ctx,{...e,aiState:'recover',aiTimer:.42},0,1.16,src),true);
 assert.equal(calls.length,1);
 assert.deepEqual(calls[0].slice(1,5),[2*MONSTER_FRAME_SIZE,2*MONSTER_FRAME_SIZE,MONSTER_FRAME_SIZE,MONSTER_FRAME_SIZE]);
 assert.equal(drawMonsterAnimation(ctx,{...e,kind:'boss_azakana'},0,1.16,src),false);
});
