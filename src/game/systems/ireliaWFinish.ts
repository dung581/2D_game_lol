import type { IreliaBodyFrameIndex } from './ireliaBasicSheets';
import { drawIreliaBlades, IRELIA_BLADE_AXES } from './ireliaBlades';
import { IRELIA_W_BLADE_LENGTH, ireliaWBladeOrbit } from './ireliaWOrbit';

export const IRELIA_W_STRIKE_DURATION = .26;
export const IRELIA_W_FINISH_DURATION = .58;
const TURN_BACK_AT = .244;
type Point = { x: number; y: number };
export type IreliaWFinish = {
  at: number; facing: 1 | -1; origin: Point; aim: Point; turns: number;
};
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => n * n * (3 - 2 * n);
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const SPACING = .078;
const STEPS = 48;
const CURVE = [{x:-.53,y:-.91},{x:-.74,y:-.18},{x:.08,y:.15},{x:.86,y:.46}] as const;

type Cubic = readonly [Point, Point, Point, Point];

function curveAt(t: number, curve: Cubic = CURVE) {
  const [a,b,c,d] = curve, u = 1 - t;
  const get = (axis: 'x' | 'y') => u*u*u*a[axis] + 3*u*u*t*b[axis] + 3*u*t*t*c[axis] + t*t*t*d[axis];
  const derivative = (axis: 'x' | 'y') => 3*u*u*(b[axis]-a[axis]) + 6*u*t*(c[axis]-b[axis]) + 3*t*t*(d[axis]-c[axis]);
  return {x:get('x'), y:get('y'), heading:Math.atan2(derivative('y'),derivative('x'))};
}

const lengths = [0];
for (let i=1; i<=STEPS; i++) {
  const a=curveAt((i-1)/STEPS), b=curveAt(i/STEPS);
  lengths.push(lengths[i-1] + Math.hypot(b.x-a.x,b.y-a.y));
}

/** The four centers share one curve, spaced by traveled distance instead of t. */
export function ireliaWFinishCurve(fraction: number) {
  const distance = clamp(fraction) * lengths[STEPS];
  let lo=0,hi=STEPS;
  while (hi-lo>1) {
    const mid=(hi+lo)>>1;
    if (lengths[mid]<distance) lo=mid; else hi=mid;
  }
  return curveAt((lo+(distance-lengths[lo])/(lengths[hi]-lengths[lo]))/STEPS);
}

const strikeLength = lengths[STEPS];
const RETURN_STEPS = 48;
type Route = { size: number; homeX: number; homeY: number; total: number; point: (distance: number) => ReturnType<typeof curveAt> };
const routes = new WeakMap<IreliaWFinish, Route>();

function finishRoute(fx: IreliaWFinish, size: number, home: Point = fx.origin): Route {
  const cached = routes.get(fx);
  if (cached && cached.size === size && cached.homeX === home.x && cached.homeY === home.y) return cached;
  const hx = (home.x - fx.aim.x) * fx.facing / size, hy = (home.y - fx.aim.y) / size;
  // Sweep beyond the target's far side, rise above its head, then curl in
  // towards Irelia's upper body. Adjacent tangents agree at both joins.
  const outer: Cubic = [CURVE[3], {x:1.22,y:.60}, {x:1.23,y:-.65}, {x:.55,y:-.88}];
  const homeward: Cubic = [outer[3], {x:.17,y:-1.01}, {x:hx+.36,y:hy-1.08}, {x:hx+.04,y:hy-.76}];
  const at = (t: number) => t < .5 ? curveAt(t*2,outer) : curveAt(t*2-1,homeward);
  const arc = [0];
  for(let i=1;i<=RETURN_STEPS;i++){
    const a=at((i-1)/RETURN_STEPS), b=at(i/RETURN_STEPS);
    arc.push(arc[i-1]+Math.hypot(b.x-a.x,b.y-a.y));
  }
  const total = 1 + arc[RETURN_STEPS] / strikeLength;
  const route: Route = {size,homeX:home.x,homeY:home.y,total,point(distance){
    if (distance <= 1) return ireliaWFinishCurve(distance);
    const d = Math.min(arc[RETURN_STEPS],(distance-1)*strikeLength);
    let lo=0,hi=RETURN_STEPS;
    while(hi-lo>1) {
      const mid=(lo+hi)>>1;
      if(arc[mid]<d) lo=mid; else hi=mid;
    }
    return at((lo+(d-arc[lo])/(arc[hi]-arc[lo]))/RETURN_STEPS);
  }};
  routes.set(fx,route);
  return route;
}

export function ireliaWFinishBodyIndex(fx: IreliaWFinish, time: number): IreliaBodyFrameIndex | undefined {
  const p = (time - fx.at) / IRELIA_W_STRIKE_DURATION;
  if (p < 0 || p >= 1) return undefined;
  // The diagonal sheet has a hop between ready and raised. Skip the hop for W.
  if (p < .10) return 0;
  if (p < .32) return 2;
  if (p < .48) return 3;
  if (p < .68) return 4;
  if (p < .79) return 5;
  if (p < .90) return 6;
  return 7;
}

export function sampleIreliaWFinish(fx: IreliaWFinish, time: number, size: number, home?: Point) {
  const elapsed = time - fx.at;
  if (elapsed < 0 || elapsed >= IRELIA_W_FINISH_DURATION) return undefined;
  const orbit = ireliaWBladeOrbit(fx.turns);
  const fromX = (fx.origin.x - fx.aim.x) * fx.facing / size;
  const fromY = (fx.origin.y - fx.aim.y) / size;
  const p = elapsed / IRELIA_W_STRIKE_DURATION;
  const gather = ease(clamp(p / .24));
  const route = finishRoute(fx,size,home);
  const lead = elapsed <= TURN_BACK_AT
    ? mix(3 * SPACING, 1, ease(clamp((p - .24) / (TURN_BACK_AT / IRELIA_W_STRIKE_DURATION - .24))))
    : mix(1, route.total + 3 * SPACING, (elapsed - TURN_BACK_AT) / (IRELIA_W_FINISH_DURATION - TURN_BACK_AT));
  return orbit.map((b, id) => {
    const distance = lead - id * SPACING;
    const onCurve = route.point(distance);
    const cuttingTurn = onCurve.heading + Math.PI / 2 - IRELIA_BLADE_AXES[id];
    const delta = Math.atan2(Math.sin(cuttingTurn - b.turn), Math.cos(cuttingTurn - b.turn));
    return {
      id, front: true, heading: onCurve.heading, scale: .94,
      distance, alpha: 1 - ease(clamp((distance - route.total + .20) / .20)), gather,
      x: mix(fromX + b.x, onCurve.x, gather),
      y: mix(fromY + b.y, onCurve.y, gather),
      turn: b.turn + delta * gather,
    };
  });
}

export function drawIreliaWFinish(ctx: CanvasRenderingContext2D, fx: IreliaWFinish, poses: NonNullable<ReturnType<typeof sampleIreliaWFinish>>, size: number, home?: Point): void {
  ctx.save();
  ctx.translate(fx.aim.x, fx.aim.y);
  ctx.scale(fx.facing, 1);
  const opacity = ctx.globalAlpha;
  const route = finishRoute(fx,size,home);
  const lead = Math.min(poses[0].distance, route.total), tail = Math.max(0, poses[3].distance - .13);
  ctx.globalAlpha = opacity * Math.max(...poses.map(b=>b.alpha));
  if (poses[0].gather > .9 && lead > tail) {
    const from = route.point(tail), to = route.point(lead);
    const g = ctx.createLinearGradient(from.x*size,from.y*size,to.x*size,to.y*size);
    g.addColorStop(0, 'rgba(26,14,28,0)');
    g.addColorStop(.65, 'rgba(196,94,144,.45)');
    g.addColorStop(1, 'rgba(255,236,244,.88)');
    ctx.strokeStyle = g;
    ctx.lineCap = 'round';
    ctx.lineWidth = size * .046;
    ctx.beginPath();
    ctx.moveTo(from.x*size,from.y*size);
    for(let i=1;i<=16;i++) {
      const b=route.point(mix(tail,lead,i/16));
      ctx.lineTo(b.x*size,b.y*size);
    }
    ctx.stroke();
  }
  for(const blade of poses) {
    if (blade.alpha <= 0) continue;
    ctx.globalAlpha = opacity * blade.alpha;
    drawIreliaBlades(ctx, [{...blade,scale:blade.scale * IRELIA_W_BLADE_LENGTH}], size, true);
  }
  ctx.restore();
}
