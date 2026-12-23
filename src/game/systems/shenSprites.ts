import { getCachedImage } from './imageCache';
export type ShenAnimation = 'idle' | 'idle-q' | 'move' | 'move-q' | 'jump' | 'jump-q' | 'attack' | 'attack-2' | 'attack-q-1' | 'attack-q-2' | 'skill' | 'q' | 'w' | 'e' | 'r' | 'hit' | 'defeat';
export type ShenPose = { kind: ShenAnimation; frame?: number; progress?: number; speed?: number };
export const SHEN_HURT_DURATION = 0.36;
export const SHEN_LANDING_DURATION = 0.09;
export const SHEN_RUN_CYCLE_DISTANCE = 98;
export const SHEN_DEFEAT_SECONDS = .8;
export const SHEN_REMODEL_ROOT = '/assets/ionia-allies/shen/remodel';
export function advanceShenRunDistance(distance: number, travelled: number): number {
  return (distance + Math.abs(travelled)) % SHEN_RUN_CYCLE_DISTANCE;
}
function sheet(name: string, count: number, fps: number, sequence?: readonly number[]) {
  return { src: `${SHEN_REMODEL_ROOT}/${name}.webp`, height:400, bodyHeight:224, fps, count, sequence };
}
// No separately drawn weapon, legs or fabric. Jump uses three airborne poses
// from the new run sheet, since the supplied set contains no dedicated jump strip.
export const SHEN_SHEETS: Record<ShenAnimation, ReturnType<typeof sheet>> = {
  idle:sheet('idle',4,7), 'idle-q':sheet('idle-q',4,7), move:sheet('move',5,12),
  'move-q':sheet('move-q',5,12),
  jump:sheet('move',5,12,[1,2,2,2,4,1]),
  'jump-q':sheet('move-q',5,12,[1,2,2,2,4,1]),
  attack:sheet('attack-1',5,15), 'attack-2':sheet('attack-2',5,15),
  'attack-q-1':sheet('attack-q-1',5,15), 'attack-q-2':sheet('attack-q-2',5,15),
  skill:sheet('q',5,14), q:sheet('q',5,14), w:sheet('w',5,14), e:sheet('e',5,14), r:sheet('r',5,14),
  hit:sheet('hit',4,17), defeat:sheet('defeat',5,7),
};
export function getShenFrame(pose: ShenPose, time: number, width?: number) {
  const spec=SHEN_SHEETS[pose.kind], count=spec.sequence?.length??spec.count, total=width??spec.count*440;
  const current=pose.frame??(pose.progress!==undefined?Math.floor(pose.progress*count):Math.floor(Math.max(0,time)*spec.fps)%count);
  const index=Math.max(0,Math.min(count-1,current)), cell=spec.sequence?.[index]??index;
  const sx=Math.round(cell*total/spec.count), sw=Math.round((cell+1)*total/spec.count)-sx;
  return {index,sx,sw,anchorX:220,footY:345};
}
export function getShenAirborneAnchor(frame: ReturnType<typeof getShenFrame>, scale: number, clearance: number): number {
  // The packed strip has a shared baseline; a folded pose never extends below it.
  return frame.footY;
}
const swingState=new WeakMap<object,{active:boolean; timer:number; variant:1|2}>();
export function shenSwingVariant(owner:object,active:boolean,timer:number):1|2 {
  let s=swingState.get(owner);
  if(!s){s={active:false,timer:0,variant:2};swingState.set(owner,s);}
  if(active&&(!s.active||timer>s.timer+1e-5))s.variant=s.variant===1?2:1;
  s.active=active;s.timer=timer;
  return s.variant;
}
const defeatStarts=new WeakMap<object,number>();
export function shenDefeatAge(owner:object,dead:boolean,time:number):number|undefined {
  if(!dead){defeatStarts.delete(owner);return;}
  if(!defeatStarts.has(owner))defeatStarts.set(owner,time);
  return Math.max(0,time-defeatStarts.get(owner)!);
}
export function selectShenPose(
  p:{onGround:boolean;vx:number;vy:number;hitFlashTimer:number;defeatTimer?:number},
  state?:{actionTimer:number;actionDuration:number;actionKind:string;hurtAnimTimer:number;shenLandingTimer?:number;shenRunDistance?:number;shenEmpowerStacks?:number;shenBasicEmpowered?:boolean},
  variant:1|2=1,
):ShenPose {
  if((p.defeatTimer??0)>0)return {kind:'defeat',progress:p.defeatTimer!/SHEN_DEFEAT_SECONDS};
  if(state&&state.hurtAnimTimer>0)return {kind:'hit',progress:1-state.hurtAnimTimer/SHEN_HURT_DURATION};
  if(!state&&p.hitFlashTimer>0)return {kind:'hit',progress:1-p.hitFlashTimer/.2};
  if(state&&state.actionTimer>0&&state.actionKind!=='none'){
    const progress=1-state.actionTimer/Math.max(.01,state.actionDuration);
    if(state.actionKind==='basic'){
      const empowered=state.shenBasicEmpowered??(state.shenEmpowerStacks??0)>0;
      return {kind:empowered?(variant===1?'attack-q-1':'attack-q-2'):(variant===1?'attack':'attack-2'),progress};
    }
    const kind=state.actionKind;
    return {kind:kind==='q'||kind==='w'||kind==='e'||kind==='r'?kind:'skill',progress};
  }
  const charged=(state?.shenEmpowerStacks??0)>0;
  if(!p.onGround)return {kind:charged?'jump-q':'jump',frame:p.vy < -510?0:p.vy < -280?1:p.vy < -70?2:p.vy < 135?3:4};
  if((state?.shenLandingTimer??0)>0)return {kind:charged?'jump-q':'jump',frame:5};
  if(Math.abs(p.vx)<=15)return {kind:(state?.shenEmpowerStacks??0)>0?'idle-q':'idle'};
  const moving=charged?'move-q':'move';
  return state?.shenRunDistance===undefined?{kind:moving,speed:Math.abs(p.vx)}:
    {kind:moving,speed:Math.abs(p.vx),progress:state.shenRunDistance/SHEN_RUN_CYCLE_DISTANCE};
}
export function prewarmShenSprites(){
  for(const src of new Set(Object.values(SHEN_SHEETS).map(s=>s.src)))getCachedImage(src);
}
