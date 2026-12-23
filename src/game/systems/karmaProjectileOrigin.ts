import { windBridgeBodyOffset, type WindBridge } from './windBridge';

type Body = { x:number; y:number; w:number; h:number; onGround:boolean };
type Point = { x:number; y:number };
export interface KarmaProjectileFlight {
  source: Body;
  target?: Body;
  origin: Point;
}

// The clean cast frames place the extended palm ~31px in front and
// 53px above the feet at the shared 91px Karma model size.
export function karmaHandOrigin(body: Body, facing: 1|-1): Point {
  return { x: body.x+body.w/2+facing*31, y: body.y+body.h-53 };
}
const snapshot=(body:Body):Body=>({x:body.x,y:body.y,w:body.w,h:body.h,onGround:body.onGround});

export function karmaProjectileFlight(source:Body, origin:Point, target?:Body):KarmaProjectileFlight {
  return {source:snapshot(source),origin:{...origin},target:target?snapshot(target):undefined};
}

// Physics keeps the bridge flat; the sprite renderer bends it visually.
// Interpolate the two visual offsets along the shot, without moving hitboxes.
export function karmaProjectileDeckOffset(bridge:WindBridge, flight:KarmaProjectileFlight, point:Point, liveTarget?:Body):number {
  const start=windBridgeBodyOffset(bridge,flight.source);
  const target=liveTarget??flight.target;
  if(!target)return start;
  const dx=target.x+target.w/2-flight.origin.x,dy=target.y+target.h/2-flight.origin.y;
  const progress=Math.max(0,Math.min(1,((point.x-flight.origin.x)*dx+(point.y-flight.origin.y)*dy)/Math.max(1,dx*dx+dy*dy)));
  return start+(windBridgeBodyOffset(bridge,target)-start)*progress;
}
