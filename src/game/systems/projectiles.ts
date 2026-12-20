import { resolveHomingTarget, steerHomingProjectile } from './homingProjectile';
import { soundFX } from '../audio';
import { tornadoTouchesBody } from './attackGeometry';
import { REGIONS } from '../worldData';
import { CRITICAL_DAMAGE_MULTIPLIER, getChampionCritChance, damageEnemy, damagePlayer, knockupDuelPlayer, knockupEnemy, pushDevLog, spawnBurst, spawnFloatingText } from './combat';
import type { GameEngineContext } from './context';
import { GRAVITY } from './physics';
import { handleEnemyDeath } from './quests';

export function updateTornadoes(ctx: GameEngineContext, dt: number): void {
  for (let i = ctx.tornadoes.length - 1; i >= 0; i--) {
    const tor = ctx.tornadoes[i];
    const previousX = tor.x;
    const travelTime = Math.min(dt, tor.life);
    tor.life -= travelTime;
    tor.x += tor.vx * travelTime;
    tor.rotation += dt * 14;

    const blocked = ctx.windWalls.some((wall) => Boolean(wall.owner) !== Boolean(tor.owner) &&
      Math.min(previousX, tor.x) - tor.radius <= wall.x + wall.w &&
      Math.max(previousX, tor.x) + tor.radius >= wall.x &&
      tor.y >= wall.y - 12 && tor.y <= wall.y + wall.h + 12);
    if (blocked) {
      ctx.tornadoes.splice(i, 1);
      soundFX.playBlockProjectile();
      spawnBurst(ctx, tor.x, tor.y, '#5eead4', 9, 135);
      continue;
    }

    if (tor.owner) {
      const p = ctx.player;
      if (tornadoTouchesBody(p, previousX, tor.x, tor.y, tor.radius)) {
        const critical = Math.random() < getChampionCritChance(tor.owner.bot?.level ?? ctx.save.level);
        const dealt = damagePlayer(
          ctx, tor.damage * (critical ? CRITICAL_DAMAGE_MULTIPLIER : 1),
          'skill', `${tor.owner.name} (Q3 Lốc)`, 'normal', critical ? 'crit' : 'physical'
        );
        if (dealt !== null) knockupDuelPlayer(ctx);
        ctx.tornadoes.splice(i, 1);
      } else if (tor.life <= 0) {
        ctx.tornadoes.splice(i, 1);
      }
      continue;
    }

    for (const e of ctx.enemies) {
      if (e.dead || tor.hitIds.has(e.uid)) continue;
      if (tornadoTouchesBody(e, previousX, tor.x, tor.y, tor.radius)) {
        tor.hitIds.add(e.uid);
        damageEnemy(
          ctx,
          e,
          tor.damage,
          true,
          true,
          'Q3 Lốc',
          'skill',
          'physical',
          (deadEnemy) => handleEnemyDeath(ctx, deadEnemy)
        );
        knockupEnemy(ctx, e);
      }
    }

    if (tor.life <= 0) {
      ctx.tornadoes.splice(i, 1);
    }
  }
}

export function updateWindWalls(ctx: GameEngineContext, dt: number): void {
  for (let i = ctx.windWalls.length - 1; i >= 0; i--) {
    ctx.windWalls[i].life -= dt;
    if (ctx.windWalls[i].life <= 0) {
      ctx.windWalls.splice(i, 1);
    }
  }
}

export function updateProjectiles(ctx: GameEngineContext, dt: number): void {
  const p = ctx.player;
  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const proj = ctx.projectiles[i];
    proj.life -= dt;
    if (proj.homing) {
      const target = resolveHomingTarget(proj.homing.target, p, ctx.enemies);
      if (target) steerHomingProjectile(proj, target, proj.homing.turnRate, dt);
    }
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;

    let removed = proj.life <= 0;

    // Wind Wall blocks enemy projectiles!
    if (!removed && !proj.fromPlayer) {
      for (const wall of ctx.windWalls) {
        if (wall.owner) continue;
        if (
          proj.x + proj.radius >= wall.x &&
          proj.x - proj.radius <= wall.x + wall.w &&
          proj.y + proj.radius >= wall.y &&
          proj.y - proj.radius <= wall.y + wall.h
        ) {
          removed = true;
          soundFX.playBlockProjectile();
          spawnBurst(ctx, proj.x, proj.y, '#5eead4', 10, 140);
          spawnFloatingText(ctx, proj.x, proj.y - 10, 'CHẶN!', '#5eead4', 0.85);
          if (ctx.dev.isDevMode) {
            pushDevLog(ctx, {
              sourceName: proj.sourceName || 'Đạn kẻ địch',
              targetName: 'Tường Gió (W)',
              hitType: proj.isSkill ? 'skill' : 'basic',
              rawDamage: Math.round(proj.damage),
              finalDamage: 0,
              note: 'Chặn bởi Tường Gió (W)',
            });
          }
          break;
        }
      }
    }

    // Hit Player
    if (!removed && !proj.fromPlayer) {
      if (
        proj.x + proj.radius >= p.x &&
        proj.x - proj.radius <= p.x + p.w &&
        proj.y + proj.radius >= p.y &&
        proj.y - proj.radius <= p.y + p.h
      ) {
        removed = true;
        const kind = proj.style === 'orb' || proj.style === 'sunbolt' ? 'magic' : 'physical';
        damagePlayer(ctx, proj.damage, proj.isSkill ? 'skill' : 'basic', proj.sourceName || 'Đạn kẻ địch', 'normal', kind);
      }
    }

    if (removed) {
      ctx.projectiles.splice(i, 1);
    }
  }
}

export function updateDrops(ctx: GameEngineContext, dt: number): void {
  const region = REGIONS[ctx.save.currentRegion];
  const px = ctx.player.x + ctx.player.w / 2;
  const py = ctx.player.y + ctx.player.h;
  let collectedAny = false;

  for (let i = ctx.drops.length - 1; i >= 0; i--) {
    const d = ctx.drops[i];
    d.life -= dt;
    d.vy = Math.min(720, d.vy + GRAVITY * 0.7 * dt);
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vx *= 0.96;

    if (d.y >= region.groundY - 10) {
      d.y = region.groundY - 10;
      d.vy = 0;
      d.vx = 0;
    }

    if (Math.hypot(px - d.x, py - d.y) <= 42) {
      ctx.save.gold += d.amount;
      soundFX.playCoin();
      spawnFloatingText(ctx, d.x, d.y - 10, `+${d.amount} Vàng`, '#fbbf24', 0.85);
      ctx.drops.splice(i, 1);
      collectedAny = true;
      continue;
    }

    if (d.life <= 0) {
      ctx.drops.splice(i, 1);
    }
  }

  if (collectedAny) {
    ctx.persistSave();
    ctx.emitHud();
  }
}

export function updateEffects(ctx: GameEngineContext, dt: number): void {
  for (let i = ctx.slashArcs.length - 1; i >= 0; i--) {
    ctx.slashArcs[i].life -= dt;
    if (ctx.slashArcs[i].life <= 0) ctx.slashArcs.splice(i, 1);
  }

  for (let i = ctx.particles.length - 1; i >= 0; i--) {
    const pt = ctx.particles[i];
    pt.life -= dt;
    pt.vy += pt.gravity * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.life <= 0) ctx.particles.splice(i, 1);
  }

  for (let i = ctx.floatingTexts.length - 1; i >= 0; i--) {
    const ft = ctx.floatingTexts[i];
    ft.life -= dt;
    ft.y += ft.vy * dt;
    if (ft.life <= 0) ctx.floatingTexts.splice(i, 1);
  }
}
