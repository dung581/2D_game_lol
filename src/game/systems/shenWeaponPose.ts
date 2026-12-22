import type { ShenPose } from './shenSprites';
import { SHEN_SPIRIT_BLADE_SRC } from './shenSpiritBlade';
import { getCachedImage } from './imageCache';

export const SHEN_SCABBARD_SRC = '/assets/ionia-allies/shen/steel-scabbard.svg';
export type ShenWeaponPose = 'sheathed' | 'steel' | 'spirit';

export function shenWeaponPose(stacks: number, inBasic: boolean, lastSwingEmpowered?: boolean): ShenWeaponPose {
  if (inBasic) return (lastSwingEmpowered ?? stacks > 0) ? 'spirit' : 'steel';
  return stacks > 0 ? 'spirit' : 'sheathed';
}

export function drawShenScabbard(ctx: CanvasRenderingContext2D, size: number, pose: ShenPose, drawHilt: boolean): void {
  if (typeof Image === 'undefined') return;
  const art = getCachedImage(SHEN_SCABBARD_SRC);
  if (!art) return;
  ctx.save();
  ctx.translate(-size * (pose.kind === 'move' ? .29 : .27), -size * (pose.kind === 'jump' ? .96 : .82));
  ctx.rotate(pose.kind === 'move' ? -.74 : -.56);
  const width = size * .118, height = size * .68;
  if (drawHilt) ctx.drawImage(art,-width/2,0,width,height);
  else ctx.drawImage(art,0,26,32,154,-width/2,height*26/180,width,height*154/180);
  ctx.restore();
}

const auraGrip: Record<ShenPose['kind'], readonly [number,number,number]> = {
  idle: [.22,-.37,-.27],
  move: [.25,-.55,-.68],
  jump: [.29,-.48,-.42],
  attack: [.22,-.37,-.27],
  skill: [.27,-.60,-.68],
  hit: [.25,-.44,-.38],
};

/** Draw a held echo only when the selected body frame has no drawn swing weapon. */
export function drawShenHeldEcho(ctx: CanvasRenderingContext2D, pose: ShenPose, index: number, size: number): void {
  if (typeof Image === 'undefined' || (pose.kind === 'attack' && index > 0 && index < 5)) return;
  const art = getCachedImage(SHEN_SPIRIT_BLADE_SRC);
  if (!art) return;
  const [x,y,angle] = auraGrip[pose.kind];
  const height = size * .53, width = height * 96 / 224;
  ctx.save();
  ctx.translate(x*size,y*size);
  ctx.rotate(angle);
  ctx.shadowColor = '#b4a1ff';
  ctx.shadowBlur = size*.07;
  ctx.drawImage(art,-width/2,-height*.16,width,height);
  ctx.restore();
}

const swordPixels = new WeakMap<HTMLImageElement, Map<string,HTMLCanvasElement>>();
type Frame = { index:number; sx:number; sw:number };

/** Re-tint only weapon-colored pixels in combat sheets. Leave the mask and eye untouched. */
export function shenWeaponFrame(
  sprite: HTMLImageElement, pose: ShenPose, f: Frame, arms: ShenWeaponPose,
): HTMLCanvasElement | undefined {
  if (typeof document === 'undefined') return;
  const regions = swordPixels.get(sprite) ?? new Map<string,HTMLCanvasElement>();
  swordPixels.set(sprite,regions);
  const style = pose.kind === 'attack' && arms === 'spirit' ? 'spirit' : 'steel';
  const key = f.index + ':' + style;
  const cached = regions.get(key);
  if (cached) return cached;
  const frame = document.createElement('canvas');
  frame.width = f.sw;
  frame.height = sprite.naturalHeight;
  const paint = frame.getContext('2d',{willReadFrequently:true});
  if (!paint || !frame.height) return;
  paint.drawImage(sprite,f.sx,0,f.sw,frame.height,0,0,frame.width,frame.height);
  const data = paint.getImageData(0,0,frame.width,frame.height), px = data.data;
  for (let y=0;y<frame.height;y++) for (let x=0;x<frame.width;x++) {
    if (pose.kind === 'attack') {
      if (f.index===0 && (x > 173 || y < 108)) continue;
      if (f.index===1 && !(y < 76 && (x < 140 || x > 225))) continue;
      if (f.index===2 && !(y < 83 && x < 190)) continue;
      if (f.index===3 && !(x > 184 && y > 101 && y < 201)) continue;
      if (f.index===4 && !(x > 212 && y > 179)) continue;
      if (f.index===5 && !(x < 150 && y > 107)) continue;
    } else if (x > frame.width * .54 || y < frame.height*.35 || y > frame.height*.70) continue;
    const i=(y*frame.width+x)*4;
    const [r,g,b]=[px[i],px[i+1],px[i+2]];
    if (px[i+3] < 2 || g-r < 21 || b-r < 26 || g < 125) continue;
    if (style === 'spirit') {
      px[i]=Math.round(r*.60+111);
      px[i+1]=Math.round(g*.48+71);
      px[i+2]=Math.min(255,Math.round(b*.61+112));
    } else {
      const silver=Math.round((r+g*2+b)/4);
      px[i]=silver; px[i+1]=Math.min(255,silver+6); px[i+2]=Math.min(255,silver+15);
    }
  }
  paint.putImageData(data,0,0);
  regions.set(key,frame);
  return frame;
}
