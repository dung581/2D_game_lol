import type { EnemyEntity,EnemyKind } from '../types';
import { getCachedImage } from './imageCache';
import metadata from './monsterAnimationData.json';

const atlasData=metadata as Partial<Record<EnemyKind,{idleHeight:number;frameCount:number}>>;
export const MONSTER_FRAME_SIZE=256;
export const MONSTER_FRAME_ANCHOR={x:128,y:239};
export const MONSTER_ANIMATION_ROWS={idle:0,move:1,attack:2,hit:3} as const;
export type MonsterAnimationState=keyof typeof MONSTER_ANIMATION_ROWS;
export function monsterAnimationSrc(kind:EnemyKind):string|undefined {
  return atlasData[kind]?'/assets/monsters/animations/'+kind+'.webp':undefined;
}
export function sampleMonsterAnimation(e:Pick<EnemyEntity,'uid'|'vx'|'aiState'|'aiTimer'|'telegraphDuration'|'hitFlashTimer'>,time:number){
  let state:MonsterAnimationState='idle',frame:number;
  const phase=e.uid*.37;
  if(e.aiState==='windup'){
    state='attack';const progress=1-e.aiTimer/Math.max(.1,e.telegraphDuration);
    frame=progress<.50?0:1;
  }else if(e.aiState==='recover'){
    state='attack';frame=e.aiTimer>.16?2:3;
  }else if(e.hitFlashTimer>0){
    state='hit';frame=Math.floor(Math.max(0,1-e.hitFlashTimer/.12)*4);
  }else if(Math.abs(e.vx)>12){
    state='move';frame=Math.floor(Math.max(0,time*11+phase))%4;
  }else{
    frame=Math.floor(Math.max(0,time*7+phase))%4;
  }
  return {state,frame:Math.max(0,Math.min(3,frame)),row:MONSTER_ANIMATION_ROWS[state]};
}
export function drawMonsterAnimation(ctx:CanvasRenderingContext2D,e:EnemyEntity,time:number,scale:number,source?:CanvasImageSource|null):boolean{
  const path=monsterAnimationSrc(e.kind),meta=atlasData[e.kind];
  if(!path||!meta)return false;
  const atlas=source===undefined?getCachedImage(path):source;
  if(!atlas)return false;
  const {row,frame}=sampleMonsterAnimation(e,time);
  const size=MONSTER_FRAME_SIZE,ratio=e.h*scale/meta.idleHeight;
  // Draw one real pose from the atlas in the normal game renderer.
  ctx.save();
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(atlas,frame*size,row*size,size,size,-MONSTER_FRAME_ANCHOR.x*ratio,-MONSTER_FRAME_ANCHOR.y*ratio,size*ratio,size*ratio);
  ctx.restore();return true;
}
