import type { Platform } from '../types';
import { getCachedImage } from './imageCache';
import { windBridgeSurfaceDip, type WindBridge } from './windBridge';

const base = '/assets/terrain/reference/';
const image = (name: string) => getCachedImage(base + name + '.webp');
export const REFERENCE_BRIDGE_ASSETS = ['anchor-left','anchor-right','bridge-deck','bridge-rails']
  .map(name => base + name + '.webp');

export function drawReferenceBridge(
  ctx: CanvasRenderingContext2D, bridge: WindBridge, cameraX: number, viewWidth: number,
): boolean {
  const deckArt = image('bridge-deck'), railArt = image('bridge-rails');
  if (!deckArt || !railArt) return false;
  const { x, y, w } = bridge.deck;
  const left = Math.max(x, cameraX - 120);
  const right = Math.min(x + w, cameraX + viewWidth + 120);
  if (right <= left) return true;
  // Slice the original full-span artwork into narrow bands to follow the same
  // spring simulation as the character feet. Sampling is continuous in world X.
  const slices = 12;
  const layer = (art: HTMLImageElement, offsetY: number, height: number, bend: number, cropEdge = 0) => {
    const start = Math.max(x + cropEdge, x + Math.floor((left - x) / slices) * slices);
    for (let at = start; at < Math.min(right, x + w - cropEdge); at += slices) {
      const next = Math.min(x + w - cropEdge, at + slices);
      const pre = windBridgeSurfaceDip(bridge, at) * bend, post = windBridgeSurfaceDip(bridge, next) * bend;
      const from = (at - x) / w * art.naturalWidth;
      const sourceWidth = Math.min(art.naturalWidth - from, (next - at + .32) / w * art.naturalWidth);
      if (!(sourceWidth > 0)) continue;
      ctx.save();
      ctx.transform(1, (post - pre) / (next - at), 0, 1, at, y + offsetY + pre);
      ctx.drawImage(art, from, 0, sourceWidth, art.naturalHeight, 0, 0,
        sourceWidth / art.naturalWidth * w, height);
      ctx.restore();
    }
  };
  // Reinstate the fine cable cores across the whole span after matting out the sky.
  // Keep exact painted lashings as a separate layer on top of these uninterrupted strands.
  const ropeY = (at: number, offset: number) =>
    y + offset + 78 * Math.sin(Math.PI * (at-x)/w) + windBridgeSurfaceDip(bridge,at)*.26;
  for (const offset of [47, 58]) {
    ctx.beginPath();
    if (left === x) {
      ctx.moveTo(x - 58, y + offset - 21);
      ctx.quadraticCurveTo(x - 25, y + offset - 10, x, y + offset);
    } else ctx.moveTo(left, ropeY(left, offset));
    for (let at = left + 10; at < right; at += 10) ctx.lineTo(at, ropeY(at, offset));
    ctx.lineTo(right, ropeY(right, offset));
    if (right === x + w) ctx.quadraticCurveTo(right + 25,y + offset - 10,right + 58,y + offset - 21);
    ctx.strokeStyle = '#514446'; ctx.lineWidth = 4.8; ctx.stroke();
    ctx.strokeStyle = '#c0a38e'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  const railNodes = [[-.045,-168], [.115,-84], [.278,-79], [.444,-69],
    [.592,-69], [.735,-79], [.886,-86], [1.045,-168]] as const;
  ctx.beginPath();
  for (let i = 0; i < railNodes.length; i++) {
    const [a,b] = railNodes[i], at = x + w*a, height = y + b + windBridgeSurfaceDip(bridge,at)*.8;
    if (!i) { ctx.moveTo(at,height); continue; }
    const [u,v] = railNodes[i-1];
    ctx.quadraticCurveTo(x+(u+a)*w*.5,y+(v+b)*.5+14,at,height);
  }
  ctx.strokeStyle = '#665044'; ctx.lineWidth = 4.3; ctx.stroke();
  ctx.strokeStyle = '#cead88'; ctx.lineWidth = 1.6; ctx.stroke();
  layer(railArt, -158, 151, 1, 66);
  layer(deckArt, -29, 82, 1, 10);
  drawBoardGrain(ctx, bridge, left, right);
  for (const [end, inward] of [[x, 1], [x + w, -1]] as const) {
    if (end >= cameraX - 120 && end <= cameraX + viewWidth + 120) drawAnchorJoint(ctx, end, y, inward);
  }
  return true;
}

export function drawReferenceBridgeBank(
  ctx: CanvasRenderingContext2D, plat: Platform, west: boolean
): boolean {
  const art = image(west ? 'anchor-left' : 'anchor-right');
  if (!art) return false;
  // The foundation follows the actual bank; the flag towers stay on the bank.
  ctx.drawImage(art, plat.x, plat.y - 240, plat.w, 565);
  return true;
}

/** Long fibers run rear-to-front along each crosswise plank. */
function drawBoardGrain(ctx: CanvasRenderingContext2D, bridge: WindBridge, left: number, right: number): void {
  const {x,y,w} = bridge.deck;
  const width = 28, inset = 7;
  const first = x + Math.max(2, Math.floor((left - x) / width)) * width;
  const palette = ['#875331','#a9663e','#b37a4e','#815131','#a26b48','#976343'];
  for (let at = first; at < Math.min(right, x+w-49); at += width) {
    const end = Math.min(at + width, x + w);
    if (end <= at) continue;
    const index = Math.round((at-x)/width);
    const da = windBridgeSurfaceDip(bridge, at), db = windBridgeSurfaceDip(bridge, end);
    ctx.save();
    ctx.transform(1,(db-da)/(end-at),0,1,at,y+da);
    ctx.beginPath();
    ctx.moveTo(inset,-25); ctx.lineTo(end-at+inset,-25);
    ctx.lineTo(end-at,9); ctx.lineTo(0,9); ctx.closePath();
    ctx.clip();
    ctx.globalCompositeOperation='multiply';
    ctx.globalAlpha=.55;
    ctx.fillStyle=palette[index%palette.length];ctx.fillRect(0,-26,end-at+inset,36);
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=1;
    ctx.beginPath();ctx.moveTo(inset+.5,-25);ctx.lineTo(.5,9);
    ctx.strokeStyle='rgba(67,42,31,.83)';ctx.lineWidth=1.7;ctx.stroke();
    ctx.beginPath();ctx.moveTo(inset+2,-24);ctx.lineTo(2,8);
    ctx.strokeStyle='rgba(242,185,123,.53)';ctx.lineWidth=1;ctx.stroke();
    for (let fiber=0;fiber<4;fiber++) {
      const seed=(Math.imul(index+23,61)+Math.imul(fiber+3,47))%101;
      const off=5 + fiber*5 + (seed%4);
      const start=-24+seed%9, tail=5-fiber%3;
      ctx.beginPath();ctx.moveTo(off+inset,start);
      ctx.bezierCurveTo(off+inset*.65+seed%3,-14,off+inset*.22-2,-4,off,tail);
      ctx.lineWidth=fiber===1?1.1:.65;
      ctx.strokeStyle=fiber%2 ? 'rgba(94,50,30,.59)' : 'rgba(248,194,128,.31)';ctx.stroke();
    }
    if(index%5===2){
      ctx.save();ctx.translate(16,-7);ctx.rotate(.23);
      ctx.beginPath();ctx.ellipse(0,0,2.7,6.1,0,0,Math.PI*2);
      ctx.lineWidth=.85;ctx.strokeStyle='rgba(82,44,27,.68)';ctx.stroke();ctx.restore();
    }
    for (const pin of [-21, 5]) {
      ctx.beginPath();ctx.arc(pin<0?inset+4:4,pin,1.1,0,Math.PI*2);
      ctx.fillStyle='#5f4432';ctx.fill();
    }
    ctx.restore();
  }
}

/** Hide the crop seam by overlapping a seated run of planks and one stone sill. */
function drawAnchorJoint(ctx: CanvasRenderingContext2D,x:number,y:number,inward:1|-1):void {
  ctx.save();ctx.translate(x,y);ctx.scale(inward,1);
  const bank = image(inward === 1 ? 'anchor-left' : 'anchor-right');
  const deck = image('bridge-deck');
  const face=(points:number[][],color:string) => {
    ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
    for(const [a,b] of points.slice(1))ctx.lineTo(a,b);
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
  };
  // The tread spans both the last stone tiles and the reference deck's first cut.
  face([[-47,-22],[-20,-28],[30,-27],[49,-23],[47,12],[-13,13],[-49,9]],'#956a50');
  if (deck) {
    const dw=deck.naturalWidth, dh=deck.naturalHeight;
    ctx.save();ctx.clip();
    ctx.drawImage(deck,dw*.35,dh*.12,dw*.064,dh*.34,-47,-27,98,41);
    ctx.restore();
  }
  face([[-49,9],[-14,12],[47,12],[47,24],[-12,29],[-49,22]],'#6b4740');
  if (deck) {
    const dw=deck.naturalWidth, dh=deck.naturalHeight;
    ctx.save();ctx.clip();
    ctx.drawImage(deck,dw*.34,dh*.55,dw*.062,dh*.16,-49,10,97,19);
    ctx.restore();
  }
  face([[-52,-22],[-27,-28],[-13,-24],[-21,-5],[-27,11],[-53,10]],'#8f857d');
  if(bank){
    ctx.save();ctx.clip();ctx.scale(inward,1);
    const bw=bank.naturalWidth,bh=bank.naturalHeight;
    ctx.drawImage(bank,bw*(inward===1?.42:.09),bh*.445,bw*.37,bh*.062,inward===1?-56:14,-27,43,39);
    ctx.restore();
  }
  face([[-53,7],[-27,9],[-25,21],[-52,22]],'#605653');
  face([[-60,18],[-48,16],[-40,24],[-44,37],[-57,39],[-64,30]],'#5e4b39');
  for (const k of [-60,-56,-52]) {
    ctx.beginPath();ctx.moveTo(k,22);ctx.lineTo(k+6,34);ctx.lineWidth=1.5;ctx.strokeStyle='#be9a6d';ctx.stroke();
  }
  ctx.restore();
}

/** Two detached deck meshes, severed rope ends and local fragments, not a whole background translation. */
export function drawCollapsedReferenceBridge(
  ctx: CanvasRenderingContext2D, bridge: WindBridge, elapsed: number, cameraX: number, viewWidth: number,
): void {
  const t=Math.max(0,elapsed),{x,y,w}=bridge.deck;
  const sag = 550*t*t;
  const separation=Math.min(76,14+62*t);
  const deckArt=image('bridge-deck'),rails=image('bridge-rails');
  const visible=(wx:number,margin=90)=>wx>=cameraX-margin && wx<=cameraX+viewWidth+margin;
  for(const side of [-1,1] as const) {
    const pivot=x+w*(side<0?.25:.75),width=w*.5;
    ctx.save();
    ctx.translate(pivot+side*separation*.5,y+sag+(side>0?36*t:0));
    ctx.rotate(-side*Math.min(.62,.08+.45*t));
    if (rails) {
      ctx.drawImage(rails,side<0?0:rails.naturalWidth/2,0,rails.naturalWidth/2,rails.naturalHeight,-width/2,-143,width,151);
    }
    if (deckArt) {
      ctx.drawImage(deckArt,side<0?0:deckArt.naturalWidth/2,0,deckArt.naturalWidth/2,deckArt.naturalHeight,-width/2,-29,width,82);
    } else {
      ctx.fillStyle='#684633';
      ctx.fillRect(-width/2,-14,width,34);
      ctx.strokeStyle='#c0936b';
      for(let u=-width/2+8;u<width/2;u+=28) {ctx.beginPath();ctx.moveTo(u,-14);ctx.lineTo(u,20);ctx.stroke();}
    }
    const seam=-side*width*.5;
    for (let i=0;i<4;i++) {
      ctx.strokeStyle=i%2?'#ad805e':'#47322b';
      ctx.lineWidth=2+i%2;
      ctx.beginPath();ctx.moveTo(seam+side*12,i*11-19);
      ctx.lineTo(seam-side*(12+i*3),i*11-12+Math.sin(t*13+i)*7);ctx.stroke();
    }
    ctx.restore();
  }
  for(const [anchor,dir] of [[x,1],[x+w,-1]] as const) {
    if (!visible(anchor)) continue;
    ctx.save();
    ctx.strokeStyle='#caaa86';ctx.lineWidth=3;
    for(let i=0;i<3;i++) {
      ctx.beginPath();ctx.moveTo(anchor-dir*35,y-82+i*32);
      ctx.quadraticCurveTo(anchor+dir*(20+i*7),y-32+i*39,anchor+dir*(33+i*9),y+30+i*37+t*46);
      ctx.stroke();
    }
    ctx.restore();
  }
  for(let i=0;i<40;i++) {
    const f=((i*47)%101)/101;
    const at=x+f*w+(i%2?1:-1)*t*(18+i%9*9);
    if(!visible(at)) continue;
    ctx.save();ctx.translate(at,y-20+(380+i%7*58)*t*t-(i%9)*t*6);
    ctx.rotate(i*.7+t*(i%2?-6:8));
    ctx.fillStyle=i%3===0?'#ca9667':'#69422d';
    ctx.fillRect(-2,-3,6+i%5*4,3+i%4);
    ctx.restore();
  }
}

export function drawBridgeFractureWarnings(
  ctx:CanvasRenderingContext2D,bridge:WindBridge,integrity:number,cameraX:number,viewWidth:number,time:number,
):void {
  if(integrity>66||integrity<=0)return;
  const {x,y,w}=bridge.deck;
  const severity=Math.min(1,(66-integrity)/40);
  ctx.save();
  for(const f of [.032,.18,.36,.62,.81,.968]){
    if(severity<.49 && f>.05 && f<.95)continue;
    const cx=x+w*f;
    if(cx<cameraX-60||cx>cameraX+viewWidth+60)continue;
    const floor=y+windBridgeSurfaceDip(bridge,cx);
    ctx.globalAlpha=.42+severity*.53;
    ctx.strokeStyle='#211921';ctx.lineWidth=2.2+severity;
    ctx.beginPath();ctx.moveTo(cx-10,floor-22);ctx.lineTo(cx+2,floor-12);
    ctx.lineTo(cx-5,floor-6);ctx.lineTo(cx+9,floor+5);ctx.lineTo(cx+2,floor+14);ctx.stroke();
    if(severity>.62){
      ctx.globalAlpha=.30+Math.sin(time*8+f*16)*.10+severity*.32;
      ctx.strokeStyle='#f5a878';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(cx+2,floor-12);ctx.lineTo(cx-4,floor-6);ctx.lineTo(cx+8,floor+4);ctx.stroke();
    }
  }
  ctx.restore();
}
