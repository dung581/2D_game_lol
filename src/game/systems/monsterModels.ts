import {drawMonsterAnimation} from './monsterAnimation';
import type { EnemyEntity, EnemyKind } from '../types';
import { getCachedImage } from './imageCache';

/** Original painted monster art. Existing champion, Atakhan and dummy atlases stay independent. */
export const MONSTER_MODEL_SPECS = {
  wasteland_stalker: { anchor: .56, scale: 1.16 },
  wasteland_scout: { anchor: .55, scale: 1.18 },
  spirit_wisp: { anchor: .55, scale: 1.17 },
  shadow_archer: { anchor: .54, scale: 1.18 },
  temple_sentinel: { anchor: .50, scale: 1.14 },
  temple_echo: { anchor: .50, scale: 1.20 },
  falls_skimmer: { anchor: .50, scale: 1.14 },
  falls_channeler: { anchor: .50, scale: 1.18 },
  noxus_trooper: { anchor: .51, scale: 1.17 },
  noxus_cannoneer: { anchor: .47, scale: 1.17 },
  boss_darius: { anchor: .48, scale: 1.16 },
  sand_sentinel: { anchor: .47, scale: 1.16 },
  sun_mage: { anchor: .47, scale: 1.17 },
  boss_azir: { anchor: .49, scale: 1.16 },
} as const satisfies Partial<Record<EnemyKind,{anchor:number;scale:number}>>;
export type MonsterModelKind=keyof typeof MONSTER_MODEL_SPECS;
export function monsterModelSrc(kind:EnemyKind):string|undefined {
  return Object.hasOwn(MONSTER_MODEL_SPECS,kind)?'/assets/monsters/'+kind+'.webp':undefined;
}
export function sampleMonsterPose(e:Pick<EnemyEntity,'uid'|'vx'|'onGround'|'aiState'|'aiTimer'|'telegraphDuration'>,time:number){
  const running=e.onGround&&Math.abs(e.vx)>12;
  const phase=time*(running?17:3.2)+e.uid*.43;
  const anticipation=e.aiState==='windup'?Math.max(0, Math.min(1,1-e.aiTimer/Math.max(.1,e.telegraphDuration))):0;
  const strike=e.aiState==='recover'&&e.aiTimer>.16;
  return {sx:1+.015*Math.sin(phase)+anticipation*.04,sy:1+.02*Math.sin(phase)-anticipation*.07,
    angle:anticipation*-.08+(strike?.10:0)+(running?Math.sin(phase)*.028:0),bob:running?-Math.abs(Math.sin(phase))*1.8:0};
}
/** Called in the existing body transform: origin at feet, +X facing forward. */
export function drawMonsterModel(ctx:CanvasRenderingContext2D,e:EnemyEntity,time:number,image?:CanvasImageSource|null):boolean {
  const src=monsterModelSrc(e.kind);
  if(!src)return false;
  const spec=MONSTER_MODEL_SPECS[e.kind as MonsterModelKind];
  if(image===undefined&&drawMonsterAnimation(ctx,e,time,spec.scale))return true;
  const model=image===undefined?getCachedImage(src):image;
  if(!model)return false;
  const img=model as HTMLImageElement;
  const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
  if(!iw||!ih)return false;
  const height=e.h*spec.scale,width=height*iw/ih;
  const pose=sampleMonsterPose(e,time);
  ctx.save();ctx.translate(0,pose.bob);ctx.rotate(pose.angle);ctx.scale(pose.sx,pose.sy);
  if(e.hitFlashTimer>0)ctx.filter='brightness(1.55)';
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  ctx.drawImage(model,-width*spec.anchor,-height,width,height);
  ctx.restore();return true;
}
