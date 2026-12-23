import { limitSkillTravelX } from './skillTerrain';
import { FALLS_GROTTO } from './spiritFalls';
import { bridgeArenaBounds } from './bridgeBossPhases';
import { BRIDGE_BLAST_AT, getBridgeIntroCenter } from './bridgeEncounter';
import { getIreliaRMoveScale } from './ireliaRVisual';
import { selectYasuoAnimFrame } from '../champions/yasuoRenderer';
import { REGIONS, SWEEPING_BLADE } from '../worldData';
import { computeChampionStats, damageEnemy } from './combat';
import type { GameEngineContext } from './context';
import { handleEnemyDeath } from './quests';

export const GRAVITY = 1580;
export const MOVE_SPEED = 320;
export const JUMP_SPEED = 620;
export const DOUBLE_JUMP_SPEED = 560;
export function canUseSecondJump(jumpsLeft: number, verticalVelocity: number): boolean {
  // Two charges means no first jump was spent, e.g. walking off a ledge.
  // Do not turn those into two jumps in midair, or allow an early mash to boost ascent.
  return jumpsLeft === 1 && verticalVelocity >= 0;
}


export function updatePlayerPhysics(ctx: GameEngineContext, dt: number): void {
  const p = ctx.player;
  const region = REGIONS[ctx.save.currentRegion];

  if (p.ultTimer > 0 || ctx.yone.action?.kind === 'r' || ctx.yone.action?.kind === 'eBack') return;
  const heldByBot = ctx.duelStunnedUntilLanding && ctx.enemies.some((enemy) =>
    !enemy.dead && enemy.bot?.champion === 'yasuo' && enemy.bot.action?.move === 'r'
  );
  if (heldByBot) return;

  const dashDt = Math.min(dt, p.dashingTimer);
  if (dashDt > 0) {
    p.dashingTimer = Math.max(0, p.dashingTimer - dt);
    p.vx = p.dashVx;
    p.vy = 0;

    if (ctx.getChampion()==='yasuo' && Math.random() < 0.7) {
      const frame = selectYasuoAnimFrame(p, ctx.time);
      p.afterimages.push({
        x: p.x,
        y: p.y,
        facing: p.facing,
        alpha: 0.7,
        anim: frame.anim,
        frameIndex: frame.frameIndex,
      });
    }
  } else {
    p.vy = Math.min(980, p.vy + GRAVITY * dt);
  }

  const prevX = p.x;
  const poolDrag = region.id==='ionia_spirit_falls' && p.x+p.w/2>=FALLS_GROTTO.left && p.x+p.w/2<=FALLS_GROTTO.right &&
    p.y+p.h>=FALLS_GROTTO.floor-24 ? .78 : 1;
  const walkScale = dashDt > 0 ? 1 : getIreliaRMoveScale(ctx.slashArcs, p, p.x + p.w / 2, p.y + p.h, true);
  p.x = Math.max(12, Math.min(region.width - p.w - 12, p.x + p.vx * (dashDt || dt) * walkScale * poolDrag));

  if (dashDt > 0 || region.id==='ionia_wind_temple' || region.id==='ionia_spirit_falls' || region.id==='ionia_border_gate') {
    const intended = p.x;
    p.x = limitSkillTravelX(ctx,{x:prevX,y:p.y,w:p.w,h:p.h},intended);
    if (p.x !== intended) p.vx = 0;
  }

  // Shared movement is not a shared spell hit: only Yasuo E owns this mark, damage and cooldown.
  if (dashDt > 0 && ctx.getChampion()==='yasuo') {
    const sweptLeft = Math.min(prevX, p.x);
    const sweptRight = Math.max(prevX, p.x) + p.w;
    const baseDmg = computeChampionStats(ctx.save.level, ctx.getChampion(), ctx.save.ioniaGear,ctx.save.darkSealStacks).attack;
    for (const e of ctx.enemies) {
      if (e.dead || e.markedByETimer > 0) continue;
      if (
        sweptLeft < e.x + e.w &&
        sweptRight > e.x &&
        p.y < e.y + e.h &&
        p.y + p.h > e.y
      ) {
        e.markedByETimer = SWEEPING_BLADE.markDuration;
        // Reduce the cooldown from the original cast without restarting it on each hit.
        p.cdE = Math.max(0, p.cdE - (p.maxCdE - SWEEPING_BLADE.hitCooldown));
        p.maxCdE = SWEEPING_BLADE.hitCooldown;
        damageEnemy(
          ctx,
          e,
          baseDmg * 0.9,
          false,
          false,
          'E Lướt',
          'skill',
          'magic',
          (deadEnemy) => handleEnemyDeath(ctx, deadEnemy),
          false, {applyArmorPenBonus:false}
        );
        ctx.slashArcs.push({
          x: e.x + e.w / 2,
          y: e.y + e.h / 2,
          facing: p.facing,
          angle: 0,
          radius: 52,
          life: 0.16,
          maxLife: 0.16,
          color: '#38bdf8',
          kind: 'e_dash',
        });
      }
    }
  }

  // Vertical move & platform collisions
  const prevFootY = p.y + p.h;
  p.y += p.vy * dt;
  const newFootY = p.y + p.h;

  const wasOnGround = p.onGround;
  p.onGround = false;

  let landing: typeof region.platforms[number] | undefined;
  for (const plat of region.platforms) {
    // Solid floor contact ends only when the entire body has cleared its edge.
    // A 4px artificial gap would start falling into the solid side and trigger rescue.
    const edgeInset = plat.oneWay ? 4 : 0;
    if (p.x + p.w <= plat.x + edgeInset || p.x >= plat.x + plat.w - edgeInset) continue;
    if (plat.oneWay && p.dropThroughTimer > 0) continue;
    if (p.vy >= 0 && prevFootY <= plat.y + 10 && newFootY >= plat.y &&
        (!landing || plat.y < landing.y)) landing = plat;
  }
  if (landing) {
    p.y = landing.y - p.h;
    p.vy = 0;
    p.onGround = true;
    p.jumpsLeft = 2;
    if (!wasOnGround) {p.scaleX = 1.15;p.scaleY = 0.86;}
  }

  if (p.onGround) {
    ctx.duelStunnedUntilLanding = false;
    ctx.coyoteTimer = 0.1;
  } else {
    ctx.coyoteTimer = Math.max(0, ctx.coyoteTimer - dt);
  }

  // Update trailing scarf physics
  const anchorX = p.x + p.w / 2 - p.facing * 8;
  const anchorY = p.y + 19;
  if (p.scarfPoints.length > 0) {
    p.scarfPoints[0].x = anchorX;
    p.scarfPoints[0].y = anchorY;
    for (let i = 1; i < p.scarfPoints.length; i++) {
      const prev = p.scarfPoints[i - 1];
      const curr = p.scarfPoints[i];
      curr.x += (-p.facing * 42 + Math.sin(ctx.time * 9 + i) * 18) * dt;
      curr.y += (Math.cos(ctx.time * 7 + i) * 14 + 12) * dt;
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const maxSeg = 9;
      if (dist > maxSeg) {
        curr.x = prev.x + (dx / dist) * maxSeg;
        curr.y = prev.y + (dy / dist) * maxSeg;
      }
    }
  }

  // Decay afterimages
  for (let i = p.afterimages.length - 1; i >= 0; i--) {
    p.afterimages[i].alpha -= dt * 3.8;
    if (p.afterimages[i].alpha <= 0) {
      p.afterimages.splice(i, 1);
    }
  }
}

export function updateCamera(ctx: GameEngineContext, dt: number): void {
  const { viewW, viewH } = ctx.getViewportSize();
  const region = REGIONS[ctx.save.currentRegion];

  const fight = ctx.bridgeAssist;
  const phaseFocus = fight?.phaseScene?.cameraX ?? (fight?.collapse ? ctx.player.x + ctx.player.w/2 : undefined);
  const introFocus = fight && !fight.opened ? ctx.time-fight.startAt<BRIDGE_BLAST_AT ? fight.introX : getBridgeIntroCenter() : undefined;
  const lockX=phaseFocus ?? introFocus;
  const bounds=bridgeArenaBounds(fight);
  const follow=ctx.player.x+ctx.player.w/2-viewW*.45;
  const framed = !bounds ? follow : bounds.right-bounds.left<=viewW
    ? (bounds.left+bounds.right-viewW)/2 : Math.max(bounds.left,Math.min(bounds.right-viewW,follow));
  const targetX = Math.max(0, Math.min(region.width - viewW, lockX === undefined ? framed : lockX - viewW * .5));
  const targetY = Math.max(0, Math.min(region.height - viewH, ctx.player.y + ctx.player.h / 2 - viewH * 0.58));

  ctx.cameraX += (targetX - ctx.cameraX) * Math.min(1, dt * 8.5);
  ctx.cameraY += (targetY - ctx.cameraY) * Math.min(1, dt * 7.5);

  if (ctx.shakeTimer > 0) {
    ctx.shakeTimer = Math.max(0, ctx.shakeTimer - dt);
  }
}
