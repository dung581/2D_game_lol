import type { GameEngineContext } from '../systems/context';
import { damageEnemy, spawnBurst, spawnFloatingText } from '../systems/combat';
import { handleEnemyDeath } from '../systems/quests';

export interface ZedShadow { x: number; y: number; life: number; maxLife: number; kind: 'w' | 'r' }
export interface ZedTargetSample { time: number; x: number; y: number }
export interface ZedState {
  shadows: ZedShadow[];
  rShadow: ZedShadow | null;
  passiveCooldowns: Map<number, number>;
  cursorX: number;
  cursorY: number;
  targetHistory: Map<number, ZedTargetSample[]>;
}
export const createZedState = (): ZedState => ({
  shadows: [],
  rShadow: null,
  passiveCooldowns: new Map(),
  cursorX: 0,
  cursorY: 0,
  targetHistory: new Map(),
});
const center = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

export function castZedSkill(ctx: GameEngineContext, skill: 'Q' | 'W' | 'E' | 'R'): boolean {
  const z = ctx.zed, p = ctx.player;
  const swappingW = skill === 'W' && z.shadows.some(s => s.kind === 'w' && s.life > 0);
  const swappingR = skill === 'R' && !!z.rShadow && z.rShadow.life > 0;
  if (!swappingW && !swappingR && ((skill === 'Q' && p.cdQ > 0) || (skill === 'W' && p.cdW > 0) || (skill === 'E' && p.cdE > 0) || (skill === 'R' && p.cdR > 0))) return false;
  const origin = center(p), attack = ctx.save.level * 3 + 60;
  if (skill === 'Q') {
    const selected = ctx.rangedBasicTargetUid === undefined
      ? undefined
      : ctx.enemies.find(enemy => !enemy.dead && enemy.uid === ctx.rangedBasicTargetUid);
    const fallback = ctx.enemies
      .filter(enemy => !enemy.dead)
      .sort((a, b) => Math.hypot(a.x + a.w / 2 - origin.x, a.y + a.h / 2 - origin.y) - Math.hypot(b.x + b.w / 2 - origin.x, b.y + b.h / 2 - origin.y))[0];
    const target = selected ?? fallback;
    const targetTime = ctx.time - .5;
    let targetX = z.cursorX > 0 ? z.cursorX : origin.x + p.facing * 500;
    let targetY = z.cursorY > 0 ? z.cursorY : origin.y;
    if (target) {
      const history = z.targetHistory.get(target.uid) ?? [];
      const past = history.reduce<ZedTargetSample | undefined>((nearest, sample) =>
        !nearest || Math.abs(sample.time - targetTime) < Math.abs(nearest.time - targetTime) ? sample : nearest, undefined);
      targetX = past?.x ?? target.x + target.w / 2;
      targetY = past?.y ?? target.y + target.h / 2;
    }
    for (const [sourceIndex, source] of [origin, ...z.shadows.map(s => ({ x: s.x, y: s.y }))].entries()) {
      let dx = targetX - source.x;
      let dy = targetY - (source.y - 8);
      const length = Math.hypot(dx, dy) || 1;
      dx /= length;
      dy /= length;
      ctx.projectiles.push({ x: source.x, y: source.y - 8, vx: dx * 760, vy: dy * 760, radius: 9,
        damage: attack * .82, color: '#7f1d1d', glowColor: '#991b1b', fromPlayer: true,
        life: .95, style: 'arrow', isSkill: true, sourceName: sourceIndex === 0 ? 'Zed' : 'Zed (Shadow)', damageKind: 'physical', piercing: true, hitIds: new Set() });
    }
    p.cdQ = p.maxCdQ = 4.2;
  } else if (skill === 'W') {
    if (z.shadows.some(s => s.kind === 'w' && s.life > 0)) {
      const shadow = z.shadows.find(s => s.kind === 'w' && s.life > 0)!;
      if (Math.hypot(shadow.x - origin.x, shadow.y - origin.y) > 460) { ctx.showBanner('Bóng nằm ngoài tầm đổi chỗ'); return false; }
      const old = { x: p.x, y: p.y }; p.x = shadow.x - p.w / 2; p.y = shadow.y - p.h / 2;
      shadow.x = old.x + p.w / 2; shadow.y = old.y + p.h / 2;
    } else z.shadows.push({ x: origin.x + p.facing * 150, y: origin.y, life: 4.5, maxLife: 4.5, kind: 'w' });
    if (!swappingW) p.cdW = p.maxCdW = 9;
  } else if (skill === 'E') {
    const sources = [origin, ...z.shadows.map(s => ({ x: s.x, y: s.y }))];
    const hit = new Set<number>();
    for (const source of sources) for (const enemy of ctx.enemies) {
      if (enemy.dead || hit.has(enemy.uid) || Math.hypot(enemy.x + enemy.w / 2 - source.x, enemy.y + enemy.h / 2 - source.y) > 112) continue;
      hit.add(enemy.uid);
      damageEnemy(ctx, enemy, attack * .95, true, true, 'Đường Kiếm Bóng Tối', 'skill', 'physical', dead => handleEnemyDeath(ctx, dead));
      if (sources.length > 1) enemy.vx *= .45;
    }
    spawnBurst(ctx, origin.x, origin.y, '#991b1b', 14, 170);
    p.cdE = p.maxCdE = 5.5;
  } else {
    if (z.rShadow && z.rShadow.life > 0) {
      const old = { x: p.x + p.w / 2, y: p.y + p.h / 2 };
      p.x = z.rShadow.x - p.w / 2; p.y = z.rShadow.y - p.h / 2;
      z.rShadow.x = old.x; z.rShadow.y = old.y;
      return true;
    }
    const target = ctx.enemies.filter(e => !e.dead && Math.hypot(e.x + e.w / 2 - origin.x, e.y + e.h / 2 - origin.y) < 460)
      .sort((a, b) => Math.hypot(a.x + a.w / 2 - origin.x, a.y + a.h / 2 - origin.y) - Math.hypot(b.x + b.w / 2 - origin.x, b.y + b.h / 2 - origin.y))[0];
    if (!target) { ctx.showBanner('Không có mục tiêu trong tầm Dấu Ấn Tử Thần'); return false; }
    z.rShadow = { ...origin, life: 3.75, maxLife: 3.75, kind: 'r' }; z.shadows.push(z.rShadow);
    const dir = target.x + target.w / 2 >= origin.x ? 1 : -1;
    p.x = target.x + target.w / 2 - p.w / 2 - dir * (target.w / 2 + 18); p.y = target.y + target.h - p.h;
    p.invulnTimer = .65; target.zedMark = { remaining: 3, recordedDamage: 0 };
    p.cdR = p.maxCdR = 16;
    spawnFloatingText(ctx, target.x + target.w / 2, target.y - 16, 'DẤU ẤN TỬ THẦN', '#fb7185', 1);
  }
  p.attackAnimTimer = .24; p.attackAnimKind = skill === 'Q' ? 'q1' : skill.toLowerCase() as typeof p.attackAnimKind;
  return true;
}

export function updateZed(ctx: GameEngineContext, dt: number): void {
  const z = ctx.zed;
  for (const enemy of ctx.enemies) {
    if (enemy.dead) continue;
    const history = z.targetHistory.get(enemy.uid) ?? [];
    history.push({ time: ctx.time, x: enemy.x + enemy.w / 2, y: enemy.y + enemy.h / 2 });
    z.targetHistory.set(enemy.uid, history.filter(sample => sample.time >= ctx.time - 1.25));
  }
  for (const [uid, remaining] of z.passiveCooldowns) {
    if (remaining <= dt) z.passiveCooldowns.delete(uid); else z.passiveCooldowns.set(uid, remaining - dt);
  }
  z.shadows = z.shadows.filter(s => { s.life -= dt; return s.life > 0; });
  if (z.rShadow && z.rShadow.life <= 0) z.rShadow = null;
  for (const e of ctx.enemies) if (e.zedMark) {
    e.zedMark.remaining -= dt;
    if (e.zedMark.remaining <= 0) {
      const burst = e.zedMark.recordedDamage * .35 + ctx.save.level * 3 + 45;
      e.zedMark = undefined;
      damageEnemy(ctx, e, burst, true, true, 'Dấu Ấn Tử Thần', 'skill', 'physical', dead => handleEnemyDeath(ctx, dead));
      spawnBurst(ctx, e.x + e.w / 2, e.y + e.h / 2, '#fb7185', 18, 230);
    }
  }
}

export function tryBasicAttackZed(ctx: GameEngineContext): void {
  const { player: p, enemies, zed } = ctx;
  if (p.basicAttackCooldown > 0) return;
  const target = enemies.filter(e => !e.dead && Math.abs(e.x + e.w / 2 - (p.x + p.w / 2)) < 100 && Math.abs(e.y + e.h / 2 - (p.y + p.h / 2)) < 70)
    .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  if (target) {
    const bonus = target.hp / target.maxHp < .5 && !zed.passiveCooldowns.has(target.uid) ? target.maxHp * .06 : 0;
    if (bonus) zed.passiveCooldowns.set(target.uid, 10);
    damageEnemy(ctx, target, ctx.save.level * 3 + 60 + bonus, true, true, 'Đòn đánh Zed', 'basic', bonus ? 'magic' : 'physical', dead => handleEnemyDeath(ctx, dead));
  }
  p.basicAttackCooldown = .48; p.attackAnimTimer = .26; p.attackAnimKind = 'basic';
}