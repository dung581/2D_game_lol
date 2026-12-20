import type { EnemyEntity, Platform, RegionDef } from '../types';

export interface WalkableSpan {
  /** Left world edge of the merged platform surface. */
  minX: number;
  /** Right world edge of the merged platform surface. */
  maxX: number;
  /** Platform surface Y coordinate. */
  y: number;
  /** Minimum safe center X keeping the body visibly supported. */
  minCenter: number;
  /** Maximum safe center X keeping the body visibly supported. */
  maxCenter: number;
  /** True when the surface spans the entire playable map width. */
  isFullWidth: boolean;
}

const SUPPORT_Y_TOLERANCE = 6;
const MERGE_GAP_TOLERANCE = 4;
const WORLD_MARGIN = 20;

function computeEdgePad(bodyWidth: number): number {
  return Math.max(8, Math.min(24, bodyWidth * 0.28));
}

function makeSpan(region: RegionDef, minX: number, maxX: number, y: number, bodyWidth: number): WalkableSpan {
  const edgePad = computeEdgePad(bodyWidth);
  const worldMinCenter = WORLD_MARGIN + bodyWidth / 2;
  const worldMaxCenter = Math.max(worldMinCenter, region.width - WORLD_MARGIN - bodyWidth / 2);

  let minCenter = Math.max(worldMinCenter, minX + edgePad);
  let maxCenter = Math.min(worldMaxCenter, maxX - edgePad);
  if (minCenter > maxCenter) {
    const mid = Math.max(worldMinCenter, Math.min(worldMaxCenter, (minX + maxX) / 2));
    minCenter = mid;
    maxCenter = mid;
  }

  return {
    minX,
    maxX,
    y,
    minCenter,
    maxCenter,
    isFullWidth: minX <= WORLD_MARGIN && maxX >= region.width - WORLD_MARGIN,
  };
}

/**
 * Finds the continuous horizontal walkable span supporting an entity at `(centerX, footY)`,
 * merging overlapping or abutting platforms at the same elevation (e.g. bridges).
 */
export function getWalkableSpanAt(
  region: RegionDef,
  centerX: number,
  footY: number,
  bodyWidth: number
): WalkableSpan | null {
  const sameLevel = region.platforms
    .filter((plat) => Math.abs(plat.y - footY) <= SUPPORT_Y_TOLERANCE)
    .sort((a, b) => a.x - b.x);

  if (sameLevel.length === 0) return null;

  const merged: Array<{ minX: number; maxX: number; y: number }> = [];
  for (const plat of sameLevel) {
    const last = merged[merged.length - 1];
    if (last && plat.x <= last.maxX + MERGE_GAP_TOLERANCE) {
      last.maxX = Math.max(last.maxX, plat.x + plat.w);
    } else {
      merged.push({ minX: plat.x, maxX: plat.x + plat.w, y: plat.y });
    }
  }

  const hit = merged.find((seg) => centerX >= seg.minX - 6 && centerX <= seg.maxX + 6);
  if (!hit) return null;

  return makeSpan(region, hit.minX, hit.maxX, hit.y, bodyWidth);
}

/** Returns true if moving from the current position in `dir` stays on the supporting platform. */
export function canStepInDirection(
  region: RegionDef,
  centerX: number,
  footY: number,
  bodyWidth: number,
  dir: 1 | -1,
  lookAhead = 8
): boolean {
  const span = getWalkableSpanAt(region, centerX, footY, bodyWidth);
  if (!span) return true;
  if (dir > 0) return centerX + lookAhead <= span.maxCenter;
  return centerX - lookAhead >= span.minCenter;
}

/** Clamps a desired left-edge X coordinate so the entity center stays on its current platform span. */
export function clampLeftXToSpan(x: number, bodyWidth: number, span: WalkableSpan): number {
  const center = x + bodyWidth / 2;
  const clamped = Math.max(span.minCenter, Math.min(span.maxCenter, center));
  return clamped - bodyWidth / 2;
}

/**
 * Computes a safe horizontal speed for a grounded leap attack so the entity lands
 * on its current platform instead of launching over a cliff or ledge edge.
 */
export function getSafeLeapSpeed(
  region: RegionDef,
  e: Pick<EnemyEntity, 'x' | 'y' | 'w' | 'h' | 'facing' | 'onGround'>,
  desiredSpeed: number,
  estimatedAirTime = 0.45
): number {
  if (!e.onGround) return desiredSpeed;
  const center = e.x + e.w / 2;
  const span = getWalkableSpanAt(region, center, e.y + e.h, e.w);
  if (!span) return desiredSpeed;
  const room = e.facing > 0 ? span.maxCenter - center : center - span.minCenter;
  const maxSafeSpeed = Math.max(0, room / estimatedAirTime);
  return Math.min(desiredSpeed, maxSafeSpeed);
}

/** Picks a safe recovery point on a valid platform if an enemy is ever knocked into the abyss. */
export function findSafeRecoveryPosition(
  region: RegionDef,
  e: Pick<EnemyEntity, 'spawnIndex' | 'x' | 'w' | 'h'>
): { x: number; y: number } {
  const sp = region.spawns[e.spawnIndex];
  if (sp) {
    return { x: sp.x - e.w / 2, y: sp.y - e.h };
  }

  // Fallback for dynamically spawned enemies (e.g. bosses or Dev spawns): pick nearest platform.
  const centerX = e.x + e.w / 2;
  let best: Platform | null = null;
  let bestDist = Infinity;
  for (const plat of region.platforms) {
    const clampedX = Math.max(plat.x, Math.min(plat.x + plat.w, centerX));
    const dist = Math.abs(clampedX - centerX);
    if (dist < bestDist) {
      bestDist = dist;
      best = plat;
    }
  }
  if (!best) {
    return {
      x: Math.max(WORLD_MARGIN, Math.min(region.width - e.w - WORLD_MARGIN, e.x)),
      y: region.groundY - e.h,
    };
  }
  const edgePad = computeEdgePad(e.w);
  const minX = best.x + edgePad;
  const maxX = Math.max(minX, best.x + best.w - edgePad);
  const safeCenter = Math.max(minX, Math.min(maxX, centerX));
  return { x: safeCenter - e.w / 2, y: best.y - e.h };
}
