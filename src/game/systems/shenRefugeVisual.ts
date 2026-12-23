import { getCachedImage } from './imageCache';
import { SHEN_W_SECONDS } from '../champions/shenKit';
export const SHEN_W_DOME_SRC='/assets/ionia-allies/shen/remodel/w-dome.webp';
export function shenRefugeFrame(remaining:number,arming=false):number {
  if(arming)return 0;
  if(remaining<=0)return 7;
  if(remaining<.24)return remaining>.12?6:7;
  const elapsed=Math.max(0,SHEN_W_SECONDS-remaining);
  // The active refuge appears fully formed in the very first frame.
  return [3,4,5,4][Math.floor(elapsed*9)%4];
}
// Blend animation poses during the final 240 ms instead of popping between them.
export function shenRefugeExitSample(remaining:number,arming=false) {
  if(arming || remaining>=.24)return {opacity:1,frames:[{index:shenRefugeFrame(remaining,arming),weight:1}]};
  const t=Math.max(0,Math.min(1,1-remaining/.24));
  const opacity=1-t*t*(3-2*t);
  const progress=t*2,step=Math.min(1,Math.floor(progress)),mix=progress-step;
  const first=shenRefugeFrame(.24);
  const seq=[first,6,7];
  return {opacity,frames:[{index:seq[step],weight:1-mix},{index:seq[step+1],weight:mix}]};
}
// All eight frames share the same ground pivot and fixed lower pixels.
export function shenRefugeLayout(index:number,x:number,groundY:number,radius:number) {
  const scale=radius*2/160;
  return {x:x-128*scale,y:groundY-177*scale,width:256*scale,height:256*scale,
    centerX:x,groundY,radius};
}
export function drawShenRefuge(ctx:CanvasRenderingContext2D,x:number,y:number,radius:number,remaining:number,arming=false,layer: "back"|"front"|"all"="all"):void {
  const art=getCachedImage(SHEN_W_DOME_SRC);if(!art)return;
  const sample=shenRefugeExitSample(remaining,arming),cell=art.naturalWidth/8;
  const d=shenRefugeLayout(sample.frames[0].index,x,y,radius);
  ctx.save();
  const opacity=ctx.globalAlpha*sample.opacity*(arming?.45:1);
  // 2.5D: rear ring and rising energy behind the actor; near ring over the feet.
  const split=177/256;
  const start=layer==="front"?split:0;
  const end=layer==="back"?split:1;
  // All front-half pixels are identical, so render once at full shared fade.
  const frames=layer==="front"?[{index:sample.frames[0].index,weight:1}]:sample.frames;
  for(const frame of frames){
    if(frame.weight<=0||opacity<=0)continue;
    ctx.globalAlpha=opacity*frame.weight;
    ctx.drawImage(art,frame.index*cell,art.naturalHeight*start,cell,art.naturalHeight*(end-start),
      d.x,d.y+d.height*start,d.width,d.height*(end-start));
  }
  ctx.restore();
}
