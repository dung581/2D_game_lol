type Body = { x: number; y: number; w: number; h: number };

// Matches the visible Q3 sprite: 134 px tall, with its foot 38 px below the anchor.
export const TORNADO_BOTTOM_OFFSET = 38;
export const TORNADO_DRAW_HEIGHT = 134;
const TORNADO_TOP_OFFSET = TORNADO_DRAW_HEIGHT - TORNADO_BOTTOM_OFFSET;

export function tornadoOverlapsHeight(body: Pick<Body, 'y' | 'h'>, y: number): boolean {
  return body.y <= y + TORNADO_BOTTOM_OFFSET && body.y + body.h >= y - TORNADO_TOP_OFFSET;
}

export function tornadoTouchesBody(body: Body, previousX: number, x: number, y: number, radius: number): boolean {
  const centerX = body.x + body.w / 2;
  const horizontalReach = radius + body.w * 0.45;
  return centerX >= Math.min(previousX, x) - horizontalReach &&
    centerX <= Math.max(previousX, x) + horizontalReach &&
    tornadoOverlapsHeight(body, y);
}

export function yoneRReachesBody(
  body: Body, x: number, y: number, facing: 1 | -1, reach: number, halfHeight: number
): boolean {
  const endX = x + facing * reach;
  return body.x <= Math.max(x, endX) && body.x + body.w >= Math.min(x, endX) &&
    body.y <= y + halfHeight && body.y + body.h >= y - halfHeight;
}
