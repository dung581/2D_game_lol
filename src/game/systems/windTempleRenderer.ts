import { BELL_SEQUENCE, TEMPLE_BELLS, TEMPLE_CLUE_X, TEMPLE_GATE_X, TEMPLE_GATE_Y, type TempleBell } from './windTemple';

function glyph(ctx:CanvasRenderingContext2D,kind:TempleBell,x:number,y:number,lit:boolean):void {
  ctx.save();
  ctx.translate(x,y);
  ctx.strokeStyle=lit?'#a5ffdb':'#ffe6a7';
  ctx.lineWidth=2.2;ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();
  if (kind==='leaf') {
    ctx.moveTo(-8,7);ctx.quadraticCurveTo(-13,-7,9,-9);ctx.quadraticCurveTo(9,9,-8,7);
    ctx.moveTo(-10,9);ctx.lineTo(4,-4);
  } else if (kind==='wave') {
    ctx.moveTo(-11,0);ctx.bezierCurveTo(-8,-9,-3,-9,1,-2);ctx.quadraticCurveTo(5,4,11,-2);
    ctx.moveTo(-11,6);ctx.quadraticCurveTo(-4,2,1,6);ctx.quadraticCurveTo(6,9,11,5);
  } else {
    ctx.moveTo(6,-10);ctx.bezierCurveTo(-12,-11,-14,12,7,10);ctx.bezierCurveTo(-2,6,-3,-3,6,-10);
  }
  ctx.stroke();ctx.restore();
}

export function drawWindTemple(ctx:CanvasRenderingContext2D,floor:number,step:number,time:number,rings:Partial<Record<TempleBell,number>>,
  cameraX:number,w:number):void {
  function visible(x:number) {return x>=cameraX-105 && x<=cameraX+w+105;}
  if (visible(TEMPLE_CLUE_X)) {
    const x=TEMPLE_CLUE_X,y=floor-44;
    ctx.save();
    ctx.fillStyle='#202c37';ctx.strokeStyle='#a48e61';ctx.lineWidth=2;
    ctx.beginPath();ctx.roundRect(x-52,y-32,104,65,8);ctx.fill();ctx.stroke();
    ctx.font='700 11px "Beaufort for LoL", Georgia, serif';ctx.textAlign='center';ctx.fillStyle='#f9e0a4';
    ctx.fillText('PHÙ ĐIÊU GIÓ',x,y-16);
    BELL_SEQUENCE.forEach((id,i)=>glyph(ctx,id,x+(i-1)*29,y+4,i<step));
    ctx.restore();
  }

  for(const [i,bell] of TEMPLE_BELLS.entries()) {
    if(!visible(bell.x)) continue;
    const {x,y}=bell;
    const age=time-(rings[bell.id]??-100);
    const struck=age>=0 && age<.65;
    const lit=i<step;
    ctx.save();
    ctx.fillStyle='#4b3e38';ctx.fillRect(x-36,y-4,72,4);ctx.fillRect(x-29,y-93,5,92);ctx.fillRect(x+24,y-93,5,92);
    ctx.fillStyle='#63514b';ctx.fillRect(x-36,y-96,72,7);
    ctx.strokeStyle='#cfa56f';ctx.lineWidth=2;
    ctx.strokeRect(x-35,y-96,70,7);
    ctx.translate(x,y-82);
    if(struck) ctx.rotate(Math.sin(age*23)*.30*Math.max(0,1-age/.65));
    ctx.fillStyle='#a48160';ctx.fillRect(-1,-5,2,13);
    ctx.beginPath();
    ctx.moveTo(-10,9);ctx.bezierCurveTo(-21,21,-10,33,-24,40);ctx.quadraticCurveTo(0,50,24,40);
    ctx.bezierCurveTo(10,33,21,21,10,9);ctx.quadraticCurveTo(0,4,-10,9);
    ctx.fillStyle=lit?'#416c60':'#746359';ctx.fill();ctx.strokeStyle=lit?'#8ee8bb':'#b18e60';ctx.stroke();
    ctx.fillStyle=lit?'#a5ffdb':'#e1af7f';ctx.beginPath();ctx.arc(0,45,3,0,Math.PI*2);ctx.fill();
    glyph(ctx,bell.id,0,26,lit);ctx.restore();
    ctx.save();ctx.font='700 12px "Beaufort for LoL", Georgia, serif';ctx.textAlign='center';ctx.strokeStyle='#253138';
    ctx.lineWidth=3;ctx.strokeText(bell.label,x,y-16);ctx.fillStyle='#fff2d5';ctx.fillText(bell.label,x,y-16);ctx.restore();
  }

  if(visible(TEMPLE_GATE_X)) {
    const x=TEMPLE_GATE_X,y=TEMPLE_GATE_Y;
    ctx.save();
    ctx.fillStyle='#4d6261';ctx.strokeStyle='#96a493';ctx.lineWidth=2;
    ctx.fillRect(x-77,y-147,28,147);ctx.fillRect(x+49,y-147,28,147);ctx.fillRect(x-87,y-154,174,18);
    ctx.strokeRect(x-86,y-154,172,18);
    ctx.fillStyle=step>=3?'#294a4d':'#394445';ctx.fillRect(x-49,y-136,98,136);
    if(step>=3) {ctx.fillStyle='#6ea69a';ctx.globalAlpha=.28;ctx.fillRect(x-37,y-133,74,130);ctx.globalAlpha=1;}
    else {ctx.strokeStyle='#243339';ctx.beginPath();ctx.moveTo(x,y-105);ctx.lineTo(x,y);ctx.stroke();}
    BELL_SEQUENCE.forEach((id,i)=>glyph(ctx,id,x+(i-1)*29,y-116,i<step));
    ctx.restore();
  }
}
