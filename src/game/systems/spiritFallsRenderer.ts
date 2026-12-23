import { FALLS_GROTTO, FALLS_MARKER_X, FALLS_ROPE } from './spiritFalls';

export function drawSpiritFalls(ctx:CanvasRenderingContext2D,cameraX:number,w:number,time:number,front=false):void {
  const {left,right,floor}=FALLS_GROTTO;
  if (!front && cameraX-55<=FALLS_ROPE.x && cameraX+w+55>=FALLS_ROPE.x) {
    const {x,topY,lowY}=FALLS_ROPE;
    ctx.save();
    ctx.strokeStyle='#2b3438';ctx.lineWidth=8;ctx.beginPath();ctx.moveTo(x,topY-14);ctx.lineTo(x,lowY-5);ctx.stroke();
    ctx.strokeStyle='#d0af7b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,topY-14);ctx.lineTo(x,lowY-5);ctx.stroke();
    ctx.strokeStyle='#ad8f65';ctx.lineWidth=3;
    for(let y=topY+10;y<lowY-6;y+=21){ctx.beginPath();ctx.moveTo(x-5,y+2);ctx.lineTo(x+5,y-1);ctx.stroke();}
    ctx.restore();
  }

  if (right>=cameraX-60 && left<=cameraX+w+60) {
    ctx.save();
    if(!front) {
      ctx.fillStyle='rgba(15,33,54,.72)';
      ctx.beginPath();ctx.moveTo(left,floor);ctx.lineTo(left+34,floor-93);
      ctx.bezierCurveTo(left+82,floor-207,right-90,floor-197,right-41,floor-95);ctx.lineTo(right,floor);ctx.closePath();ctx.fill();
      ctx.fillStyle='rgba(52,167,166,.17)';ctx.fillRect(left,floor-7,right-left,12);
    }
    const first=Math.max(left+28,cameraX-45),last=Math.min(right-22,cameraX+w+45);
    ctx.globalAlpha=front?.22:.40;
    for(let x=first;x<last;x+=10) {
      const width=4+(Math.floor(x/10)%7);
      const y=floor-291+((time*265+x*1.73)%265);
      ctx.fillStyle=Math.floor(x/10)%3===0?'#d2fffa':'#73dfe4';
      ctx.fillRect(x+Math.sin(x*.011+time*.65)*3,y,width,49);
    }
    ctx.restore();
  }
  if(!front && Math.abs(FALLS_MARKER_X-cameraX-w/2)<w/2+90) {
    ctx.save();ctx.fillStyle='#375762';ctx.strokeStyle='#8ee4c6';ctx.lineWidth=2;
    ctx.beginPath();ctx.roundRect(FALLS_MARKER_X-16,floor-56,32,56,5);ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(FALLS_MARKER_X-7,floor-31);ctx.lineTo(FALLS_MARKER_X,floor-41);
    ctx.lineTo(FALLS_MARKER_X+7,floor-31);ctx.lineTo(FALLS_MARKER_X,floor-23);ctx.closePath();ctx.stroke();ctx.restore();
  }
}
