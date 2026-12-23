import { bridgeArenaBounds } from './bridgeBossPhases';
import type { RegionDef } from '../types';
import type { GameEngineContext } from './context';
import { getPortalLockReason } from './quests';
import { REGIONS } from '../worldData';

export const SHEN_SOLO_R_MIN_ENEMY_DISTANCE = 250;
export const SHEN_SOLO_R_HEAL_MISSING_RATIO = .15;
export const SHEN_SOLO_R_SHIELD_RATIO = .05;
const TELEPORT_MIN_DISTANCE = 120;
// Solo recall can traverse the entire current region, subject to safe landing and gate checks.
const EDGE_GAP = 26;

type Box = { x:number; y:number; w:number; h:number };
export type ShenSoloLanding = { x:number; footY:number };

function overlaps(a: Box,b: Box): boolean {
  return a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y;
}
function boxGap(a: Box,b: Box): number {
  return Math.hypot(Math.max(0,a.x-b.x-b.w,b.x-a.x-a.w),Math.max(0,a.y-b.y-b.h,b.y-a.y-a.h));
}

/** Pick the farthest safe, supported landing from Shen's current position. */
export function findShenSoloLanding(
  region: RegionDef, caster: Box, threats: readonly Box[], hazards: readonly Box[],
  blockedPortalX: readonly number[], _roll: number,
): ShenSoloLanding | undefined {
  const startX = caster.x + caster.w/2;
  const startY = caster.y + caster.h;
  let best: (ShenSoloLanding & { clearance:number; distance:number }) | undefined;
  for (const floor of region.platforms) {
    if (floor.y<caster.h+12 || floor.y>region.height-32) continue;
    const min=Math.ceil(Math.max(20 + caster.w/2,floor.x + caster.w/2 + EDGE_GAP));
    const max=Math.floor(Math.min(region.width-20-caster.w/2,floor.x+floor.w-caster.w/2-EDGE_GAP));
    if (max<min) continue;
    // Within each side of the starting X, distance decreases monotonically as
    // we approach Shen. Test from the extreme inward, stopping at the first
    // safe pixel; this avoids a coarse grid missing a farther legal landing.
    const scan = (from:number,to:number,step:1|-1) => {
      for (let cx=from; step===1 ? cx<=to : cx>=to; cx+=step) {
        const distance=Math.hypot(cx-startX,floor.y-startY);
        if (distance<TELEPORT_MIN_DISTANCE || (best && distance<best.distance)) break;
        if (blockedPortalX.some(x=>Math.abs(cx-x)<caster.w/2+36 || (startX-x)*(cx-x)<0)) continue;
        const candidate={x:cx-caster.w/2,y:floor.y-caster.h,w:caster.w,h:caster.h};
        if (region.platforms.some(other=>other!==floor && other.y<floor.y && overlaps(candidate,other))) continue;
        if (hazards.some(h=>boxGap(candidate,h)<24)) continue;
        const clearance=threats.length ? Math.min(...threats.map(body=>boxGap(candidate,body))) : Infinity;
        if (clearance<SHEN_SOLO_R_MIN_ENEMY_DISTANCE) continue;
        if (!best || distance>best.distance || (distance===best.distance && clearance>best.clearance)) {
          best={x:candidate.x,footY:floor.y,clearance,distance};
        }
        break;
      }
    };
    scan(min,Math.min(max,Math.floor(startX)),1);
    scan(max,Math.max(min,Math.ceil(startX)),-1);
  }
  return best && {x:best.x,footY:best.footY};
}

export function findShenSoloLandingFor(ctx:GameEngineContext,caster:Box,roll:number,hostile=false): ShenSoloLanding|undefined {
  const region=REGIONS[ctx.save.currentRegion];
  const live=ctx.enemies.filter(e=>!e.dead && !e.isDummy && e.hp>0 &&
    (!e.bridgeSkirmish || ctx.bridgeAssist?.opened));
  const foes=hostile ? (ctx.player.hp>0 ? [ctx.player] : []) : live;
  const hazards:Box[]=hostile ? [] : live.flatMap(e=>e.atakhanAction?.zones ?? []);
  for (const shot of ctx.projectiles) {
    if (shot.fromPlayer!==hostile || shot.life<=0) continue;
    const reach=Math.min(.3,shot.life);
    const dx=shot.vx*reach,dy=shot.vy*reach;
    hazards.push({x:shot.x+Math.min(0,dx)-shot.radius,y:shot.y+Math.min(0,dy)-shot.radius,
      w:Math.abs(dx)+shot.radius*2,h:Math.abs(dy)+shot.radius*2});
  }
  const locked=region.portals.filter(portal=>getPortalLockReason(ctx,portal)).map(portal=>portal.x);
  const arena=bridgeArenaBounds(ctx.bridgeAssist);
  if(arena) locked.push(arena.left,arena.right);
  return findShenSoloLanding(region,caster,foes,hazards,locked,roll);
}

export function shenSoloRecovery(unit:{hp:number;maxHp:number}):{heal:number;shield:number} {
  const missing=Math.max(0,unit.maxHp-unit.hp);
  return {heal:Math.min(missing,Math.round(missing*SHEN_SOLO_R_HEAL_MISSING_RATIO)),shield:Math.round(unit.maxHp*SHEN_SOLO_R_SHIELD_RATIO)};
}
