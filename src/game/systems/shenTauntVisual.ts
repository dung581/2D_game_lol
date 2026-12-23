import type { EnemyEntity } from '../types';
// Head label is intentionally static; status bar owns the countdown.
import { getCachedImage } from './imageCache';
import { ireliaMarkAnchor } from './ireliaMarkVisual';
export const TAUNT_ICON='/assets/icons/lol-taunt.png';
export function drawShenTaunt(ctx:CanvasRenderingContext2D,e:EnemyEntity,time:number,bob=0,image:CanvasImageSource|null=(e.shenTauntedUntil??0)>time?getCachedImage(TAUNT_ICON):null){
  if(e.dead||(e.shenTauntedUntil??0)<=time||!image)return;
  const head=ireliaMarkAnchor(e,bob),size=17,gap=3;
  const y=head.y-((e.ireliaMarkTimer??0)>0||e.markedByETimer>0?28:0),label='Khiêu khích';
  ctx.save();
  ctx.font='700 11px "Beaufort for LoL", Georgia, serif';
  ctx.textAlign='left';ctx.textBaseline='middle';
  const x=head.x-(size+gap+ctx.measureText(label).width)/2;
  ctx.drawImage(image,x,y-size/2,size,size);
  ctx.strokeStyle='#0b1020';ctx.lineWidth=3;ctx.lineJoin='round';
  ctx.strokeText(label,x+size+gap,y);
  ctx.fillStyle='#fdba74';ctx.fillText(label,x+size+gap,y);
  ctx.restore();
}
