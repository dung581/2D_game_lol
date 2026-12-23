import { bridgeAllyHit } from '../systems/bridgeAllyCombat';
import { damageEnemy, damagePlayer, spawnBurst } from '../systems/combat';
import type { GameEngineContext } from '../systems/context';
import { handleEnemyDeath } from '../systems/quests';

export const KARMA_BLAST_DELAY = 0.75;
export const KARMA_BLAST_POWER = 0.8;

export interface KarmaBlast {
  x: number;
  y: number;
  radius: number;
  damage: number;
  remaining: number;
  hostile?: boolean;
  owner?:import('../types').EnemyEntity;
  bridgeAlly?: 'karma';
}

export function queueKarmaBlast(ctx: GameEngineContext, blast: Omit<KarmaBlast, 'remaining'>) {
  (ctx.karmaBlasts ??= []).push({ ...blast, remaining: KARMA_BLAST_DELAY });
}

export function updateKarmaBlasts(ctx: GameEngineContext, dt: number) {
  const blasts = ctx.karmaBlasts;
  if (!blasts?.length) return;
  for (let i = blasts.length - 1; i >= 0; i--) {
    const blast = blasts[i];
    blast.remaining -= dt;
    if (blast.remaining > 1e-9) continue;
    blasts.splice(i, 1);
    const { x, y, radius, damage } = blast;
    spawnBurst(ctx, x, y, '#bef264', 30, 260);
    if(blast.bridgeAlly){const boss=ctx.bridgeAssist?.enemy;if(boss&&!boss.dead){const nx=Math.max(boss.x,Math.min(x,boss.x+boss.w)),ny=Math.max(boss.y,Math.min(y,boss.y+boss.h));if(Math.hypot(nx-x,ny-y)<=radius)bridgeAllyHit(ctx,'karma',damage,'magic','Q CƯỜNG HÓA NỔ');}continue;}
    if (blast.hostile) {
      const p = ctx.player;
      const nx = Math.max(p.x, Math.min(x, p.x + p.w));
      const ny = Math.max(p.y, Math.min(y, p.y + p.h));
      if (Math.hypot(nx - x, ny - y) <= radius) {
        damagePlayer(ctx, damage, 'skill', 'Bot Karma · Q cường hóa · Nổ lần hai', 'normal', 'magic', false, false,
          { champion: 'karma', impact: 'mantraQHit' },false,blast.owner);
      }
      continue;
    }
    for (const enemy of ctx.enemies) {
      if (enemy.dead || (enemy.bridgeSkirmish && !ctx.bridgeAssist?.opened)) continue;
      const nx = Math.max(enemy.x, Math.min(x, enemy.x + enemy.w));
      const ny = Math.max(enemy.y, Math.min(y, enemy.y + enemy.h));
      if (Math.hypot(nx - x, ny - y) <= radius) {
        damageEnemy(ctx, enemy, damage, false, true, 'Q Nội Hỏa (Mantra) · Nổ lần hai',
          'skill', 'magic', dead => handleEnemyDeath(ctx, dead), false, { allowRandomCrit: false });
      }
    }
  }
}

export function drawKarmaBlast(ctx: CanvasRenderingContext2D, blast: KarmaBlast) {
  const progress = Math.max(0, Math.min(1, 1 - blast.remaining / KARMA_BLAST_DELAY));
  ctx.save();
  ctx.beginPath();
  ctx.arc(blast.x, blast.y, blast.radius, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(132, 204, 22, ${0.09 + 0.12 * progress})`;
  ctx.fill();
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(blast.x, blast.y, blast.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  ctx.strokeStyle = '#d9f99d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}
