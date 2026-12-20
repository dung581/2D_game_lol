import { YONE_FRAMES } from '../yoneFrames';

type Point = readonly [number, number];

// Outlines in the first Idle cell; only arms, hands and weapons are articulated.
// The head, face/mask, hair, wrappings, sash, divided skirt, pants and shoes
// are sampled directly from the existing Idle atlas, at its original scale.
const steel: readonly Point[] = [[72,62],[75,68],[70,79],[63,91],[61,102],[55,110],[7,158],[0,158],[0,150],[43,106],[47,96],[51,93],[57,87],[64,75],[67,66]];
const demon: readonly Point[] = [[103,73],[109,77],[118,74],[135,55],[150,19],[155,0],[160,0],[160,29],[145,61],[126,84],[120,88],[115,94],[106,95],[103,90],[96,86],[94,81],[97,75]];
const rootSteel: Point = [70, 67];
const rootDemon: Point = [98, 79];

// Both blades point up-forward during anticipation, then down-forward together.
const steelAngles = [0,-137,-173,-96,-81,0];
const demonAngles = [0,-6,-26,90,105,0];
const radians = Math.PI / 180;

function trace(ctx: CanvasRenderingContext2D, points: readonly Point[]) {
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
}

function drawArc(ctx: CanvasRenderingContext2D, shift: number, tint: string, core: string, strength: number) {
  ctx.save();
  ctx.globalAlpha *= strength;
  ctx.translate(shift, -8 + shift * .5);
  const fade = ctx.createLinearGradient(107,31,174,125);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(.41,tint);
  fade.addColorStop(.72,core);
  fade.addColorStop(1,'transparent');
  ctx.fillStyle = fade;
  ctx.beginPath();
  ctx.moveTo(64,25);
  ctx.bezierCurveTo(113,37,151,65,181,126);
  ctx.quadraticCurveTo(149,106,130,81);
  ctx.quadraticCurveTo(103,45,64,25);
  ctx.fill();
  ctx.restore();
}

export function drawYoneWIdleRig(ctx: CanvasRenderingContext2D, atlas: CanvasImageSource, frame: number, x: number, foot: number, facing: 1 | -1) {
  const [sx,sy,w,h,center] = YONE_FRAMES.idle[0];
  const draw = () => ctx.drawImage(atlas,sx,sy,w,h,0,0,w,h);
  ctx.save();
  ctx.translate(x,foot + 3);
  ctx.scale(facing * .57,.57);
  ctx.translate(-center,-h);
  if (frame === 0 || frame === 5) {
    draw();
  } else {
    const layer = (points: readonly Point[], [px,py]: Point, angle: number) => {
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(angle * radians);
      ctx.translate(-px,-py);
      ctx.beginPath();
      trace(ctx,points);
      ctx.clip();
      draw();
      ctx.restore();
    };
    layer(demon,rootDemon,demonAngles[frame]);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0,0,w,h);
    trace(ctx,steel);
    trace(ctx,demon);
    ctx.clip('evenodd');
    draw();
    ctx.restore();
    layer(steel,rootSteel,steelAngles[frame]);
    if (frame === 3 || frame === 4) {
      const strength = frame === 3 ? .9 : .38;
      drawArc(ctx,2,'#95d3fa','#f6fbff',strength);
      drawArc(ctx,14,'#9e1338','#ff315b',strength);
    }
  }
  ctx.restore();
}
