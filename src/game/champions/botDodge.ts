import { TORNADO_BOTTOM_OFFSET, TORNADO_DRAW_HEIGHT, tornadoOverlapsHeight } from '../systems/attackGeometry';

type Body = { x: number; y: number; w: number; h: number };
export const BOT_DODGE_JUMP_SPEED = 765;
export const BOT_DODGE_COOLDOWN = 1.65;
export const BOT_DODGE_GRAVITY = 1580;

type Projectile = { x: number; y: number; vx: number; radius: number; life: number; windup?: number };
type Strike = { x: number; y: number; facing: number; reach: number; height: number; at: number; bodyHit: boolean };

function liftAt(time: number) {
  return BOT_DODGE_JUMP_SPEED * time - BOT_DODGE_GRAVITY * time * time / 2;
}

export function shouldDodgeTornado(body: Body, tor: Projectile): boolean {
  const gap = (body.x + body.w / 2 - tor.x) * Math.sign(tor.vx);
  const reach = tor.radius + body.w * 0.45;
  if (!tor.vx || gap < -reach || !tornadoOverlapsHeight(body, tor.y)) return false;
  const speed = Math.abs(tor.vx);
  const windup = tor.windup ?? 0;
  const enter = windup + Math.max(0, (gap - reach) / speed);
  const leave = windup + Math.min((gap + reach) / speed, tor.life);
  const liftNeeded = body.y + body.h - (tor.y + TORNADO_BOTTOM_OFFSET - TORNADO_DRAW_HEIGHT) + 4;
  return enter <= 0.37 && enter <= leave &&
    Math.min(liftAt(enter), liftAt(leave)) > liftNeeded;
}

export function shouldDodgeLine(body: Body, strike: Strike): boolean {
  if (strike.at <= 0 || strike.at > 0.46) return false;
  const endX = strike.x + strike.facing * strike.reach;
  if (body.x > Math.max(strike.x, endX) || body.x + body.w < Math.min(strike.x, endX)) return false;
  const reference = body.y + (strike.bodyHit ? body.h : body.h / 2);
  const liftNeeded = reference - (strike.y - strike.height) + 4;
  return liftNeeded > 4 && liftAt(strike.at) > liftNeeded;
}

// Give yourself room to react to the visible Q3-ready cue, but don't retreat
// automatically from a close trade already in progress.
export function shouldSpaceReadyTornado(distance: number, height: number, q3Ready: boolean): boolean {
  return q3Ready && height <= 65 && distance >= 155 && distance < 250;
}

type Dash = { distance: number; start: number; end: number };

// The dash has no invulnerability. Check the closest approach during every
// linear segment, including the wind-up and the tail of the tornado's flight.
export function tornadoEscapeDashDirection(
  body: Body, tor: Projectile, dash: Dash, minX: number, maxX: number
): -1 | 1 | 0 {
  if (!tor.vx || tor.life <= 0 || !tornadoOverlapsHeight(body, tor.y)) return 0;
  const direction = tor.vx > 0 ? 1 : -1;
  const gap = (body.x + body.w / 2 - tor.x) * direction;
  const reach = tor.radius + body.w * 0.45;
  const speed = Math.abs(tor.vx);
  const windup = tor.windup ?? 0;
  const flightEnd = windup + tor.life;
  if (gap <= reach || gap - speed * tor.life > reach) return 0;
  const endX = Math.max(minX, Math.min(maxX, body.x + dash.distance * direction));
  const travel = (endX - body.x) * direction;
  return [windup, Math.max(windup, Math.min(dash.start, flightEnd)), Math.max(windup, Math.min(dash.end, flightEnd)), flightEnd].every((time) => {
    const progress = Math.max(0, Math.min(1, (time - dash.start) / (dash.end - dash.start)));
    return gap + travel * progress - speed * (time - windup) > reach + 4;
  }) ? direction : 0;
}
