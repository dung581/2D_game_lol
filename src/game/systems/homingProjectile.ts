export type HomingTarget =
  | { kind: 'player' }
  | { kind: 'enemy'; uid: number }
  | { kind: 'ally'; id: string }
  | { kind: 'point'; x: number; y: number };
export type ProjectileHoming = { target: HomingTarget; turnRate: number };
type Point = { x: number; y: number };
type Body = Point & { w: number; h: number };

export function resolveHomingTarget(
  target: HomingTarget,
  player: Body,
  enemies: readonly (Body & { uid: number; dead: boolean })[],
  allies?: Readonly<Record<string, Body & { defeated?: boolean; hp?: number }>>,
): Point | undefined {
  if (target.kind === 'point') return target;
  if (target.kind === 'ally') {
    const ally = allies?.[target.id];
    if (!ally || ally.defeated || (ally.hp !== undefined && ally.hp <= 0)) return undefined;
    return { x: ally.x + ally.w / 2, y: ally.y + ally.h / 2 };
  }
  const body = target.kind === 'player' ? player : enemies.find((e) => e.uid === target.uid && !e.dead);
  return body && { x: body.x + body.w / 2, y: body.y + body.h / 2 };
}

/** Steer toward the supplied point without changing speed, collision or damage. */
export function steerHomingProjectile(shot: Point & { vx: number; vy: number }, target: Point, turnRate: number, dt: number): void {
  if (dt <= 0 || turnRate <= 0 || (target.x === shot.x && target.y === shot.y)) return;
  const speed = Math.hypot(shot.vx, shot.vy);
  if (speed === 0) return;
  const angle = Math.atan2(shot.vy, shot.vx);
  const desired = Math.atan2(target.y - shot.y, target.x - shot.x);
  const delta = Math.atan2(Math.sin(desired - angle), Math.cos(desired - angle));
  const next = angle + Math.max(-turnRate * dt, Math.min(turnRate * dt, delta));
  shot.vx = Math.cos(next) * speed;
  shot.vy = Math.sin(next) * speed;
}
