import { YONE_Q3_DASH } from '../yone';
export const YONE_Q3_FORWARD_WIND_SRC='/assets/yone/q3-forward-wind.webp';
export function yoneQ3WindFrame(elapsed:number,width:number,height:number){
  const {start,end}=YONE_Q3_DASH;
  if(elapsed<start||elapsed>=end)return undefined;
  const frame=Math.min(7,Math.floor((elapsed-start)/(end-start)*8));
  const col=frame%4,row=Math.floor(frame/4);
  const sx=Math.round(col*width/4),sy=Math.round(row*height/2);
  return {frame,sx,sy,sw:Math.round((col+1)*width/4)-sx,sh:Math.round((row+1)*height/2)-sy};
}
export function drawYoneQ3ForwardWind(ctx:CanvasRenderingContext2D,sheet:HTMLImageElement|null,p:{x:number;y:number;w:number;h:number},facing:1|-1,elapsed:number){
  if(!sheet)return;
  const f=yoneQ3WindFrame(elapsed,sheet.naturalWidth,sheet.naturalHeight);
  if(!f)return;
  const size=Math.max(80,p.h*1.35);
  ctx.save();ctx.translate(p.x+p.w/2,p.y+p.h);ctx.scale(facing,1);
  const progress=(elapsed-YONE_Q3_DASH.start)/(YONE_Q3_DASH.end-YONE_Q3_DASH.start);
  const windTravel=22.5*progress; // the wind reaches 10% farther; the champion dash is unchanged
  ctx.drawImage(sheet,f.sx,f.sy,f.sw,f.sh,p.w/2-10+windTravel,-p.h*.56-size/2,size*1.10,size);
  ctx.restore();
}
