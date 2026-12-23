import type { WindWallEntity } from '../types';

type Point = { x: number; y: number };

/** Test the actual wire, not its bounding box or the defender's sprite. */
export function karmaWireBlocked(walls: readonly WindWallEntity[], from: Point, to: Point, fromPlayer: boolean): boolean {
  return walls.some(wall => {
    if (wall.life <= 0 || Boolean(wall.owner) !== fromPlayer) return false;
    let enter = 0, exit = 1;
    for (const [a,b,low,high] of [
      [from.x,to.x,wall.x,wall.x+wall.w],
      [from.y,to.y,wall.y,wall.y+wall.h],
    ]) {
      if (a === b) {
        if (a < low || a > high) return false;
      } else {
        const t0=(low-a)/(b-a), t1=(high-a)/(b-a);
        enter=Math.max(enter,Math.min(t0,t1));
        exit=Math.min(exit,Math.max(t0,t1));
        if(enter>exit) return false;
      }
    }
    return true;
  });
}
