import type { GameEngineContext } from '../systems/context';
import { damageEnemy, spawnBurst, spawnFloatingText } from '../systems/combat';
import { handleEnemyDeath } from '../systems/quests';

export interface ZedShadow { x: number; y: number; life: number; maxLife: number; kind: 'w' | 'r' }
export interface ZedState { energy: number; shadows: ZedShadow[]; rShadow: ZedShadow | null; passiveCooldowns: Map<number, number>; }
export const createZedState = (): ZedState => ({ energy: 200, shadows: [], rShadow: null, passiveCooldowns: new Map() });
const costs = { Q: 50, W: 60, E: 50, R: 0 } as const;
const center = (b: { x: number; y: number; w: number; h: number }) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

export function castZedSkill(ctx: GameEngineContext, skill: 'Q' | 'W' | 'E' | 'R'): boolean {
  const z = ctx.zed, p = ctx.player;
  const swappingW = skill === 'W' && z.shadows.some(s => s.kind === 'w' && s.life > 0);
  const swappingR = skill === 'R' && !!z.rShadow && z.rShadow.life > 0;
  if (!swappingW && !swappingR && ((skill === 'Q' && p.cdQ > 0) || (skill === 'W' && p.cdW > 0) || (skill === 'E' && p.cdE > 0) || (skill === 'R' && p.cdR > 0))) return false;
  if (!swappingW && !swappingR && z.energy < costs[skill]) { ctx.showBanner('Khong du Noi nang'); return false; }
  if (!swappingW && !swappingR && skill !== 'R') z.energy -= costs[skill];
  const origin = center(p), attack = ctx.save.level * 3 + 60;
  if (skill === 'Q') {
    for (const [sourceIndex, source] of [origin, ...z.shadows.map(s => ({ x: s.x, y: s.y }))].entries()) {
      ctx.projectiles.push({ x: source.x, y: source.y - 8, vx: p.facing * 760, vy: 0, radius: 9,
        damage: attack * .82, color: '#a78bfa', glowColor: '#7c3aed', fromPlayer: true,
        life: .58, style: 'arrow', isSkill: true, sourceName: sourceIndex === 0 ? 'Zed' : 'Zed (Shadow)', damageKind: 'physical', piercing: true, hitIds: new Set() });
    }
    p.cdQ = p.maxCdQ = 4.2;
  } else if (skill === 'W') {
    if (z.shadows.some(s => s.kind === 'w' && s.life > 0)) {
      const shadow = z.shadows.find(s => s.kind === 'w' && s.life > 0)!;
      if (Math.hypot(shadow.x - origin.x, shadow.y - origin.y) > 460) { ctx.showBanner('BÃ³ng náº±m ngoÃ i táº§m Ä‘á»•i chá»—'); return false; }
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
      damageEnemy(ctx, enemy, attack * .95, true, true, 'ÄÆ°á»ng Kiáº¿m BÃ³ng Tá»‘i', 'skill', 'physical', dead => handleEnemyDeath(ctx, dead));
      if (sources.length > 1) enemy.vx *= .45;
    }
    spawnBurst(ctx, origin.x, origin.y, '#8b5cf6', 14, 170);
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
    if (!target) { ctx.showBanner('KhÃ´ng cÃ³ má»¥c tiÃªu trong táº§m Dáº¥u áº¤n Tá»­ Tháº§n'); return false; }
    z.rShadow = { ...origin, life: 3.75, maxLife: 3.75, kind: 'r' }; z.shadows.push(z.rShadow);
    const dir = target.x + target.w / 2 >= origin.x ? 1 : -1;
    p.x = target.x + target.w / 2 - p.w / 2 - dir * (target.w / 2 + 18); p.y = target.y + target.h - p.h;
    p.invulnTimer = .65; target.zedMark = { remaining: 3, recordedDamage: 0 };
    p.cdR = p.maxCdR = 16;
    spawnFloatingText(ctx, target.x + target.w / 2, target.y - 16, 'Dáº¤U áº¤N Tá»¬ THáº¦N', '#fb7185', 1);
  }
  p.attackAnimTimer = .24; p.attackAnimKind = skill === 'Q' ? 'q1' : skill.toLowerCase() as typeof p.attackAnimKind;
  return true;
}

export function updateZed(ctx: GameEngineContext, dt: number): void {
  const z = ctx.zed;
  z.energy = Math.min(200, z.energy + 10 * dt);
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
      damageEnemy(ctx, e, burst, true, true, 'Dáº¥u áº¤n Tá»­ Tháº§n', 'skill', 'physical', dead => handleEnemyDeath(ctx, dead));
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
    damageEnemy(ctx, target, ctx.save.level * 3 + 60 + bonus, true, true, 'ÄÃ²n Ä‘Ã¡nh Zed', 'basic', bonus ? 'magic' : 'physical', dead => handleEnemyDeath(ctx, dead));
  }
  p.basicAttackCooldown = .48; p.attackAnimTimer = .26; p.attackAnimKind = 'basic';
  if (target && zed.shadows.some(s => Math.abs(s.x - (target.x + target.w / 2)) < 100)) zed.energy = Math.min(200, zed.energy + 20);
}

export function drawZed(ctx: CanvasRenderingContext2D, p: {x:number;y:number;w:number;h:number;facing:1|-1;invulnTimer:number}, z: ZedState, time: number): void {
  const drawBody = (x: number, y: number, alpha: number, color: string, red: boolean) => {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x + p.w / 2, y + p.h); ctx.scale(p.facing, 1);
    ctx.fillStyle = color; ctx.shadowColor = red ? '#fb334e' : '#7c3aed'; ctx.shadowBlur = 15;
    ctx.beginPath(); ctx.moveTo(-15, -5); ctx.lineTo(-12, -32); ctx.lineTo(-18, -59); ctx.lineTo(-12, -67); ctx.lineTo(0, -61); ctx.lineTo(12, -67); ctx.lineTo(18, -56); ctx.lineTo(13, -31); ctx.lineTo(17, -5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111827'; ctx.fillRect(-11, -31, 22, 26);
    ctx.fillStyle = '#991b1b'; ctx.fillRect(-13, -62, 26, 23);
    ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(-14,-65); ctx.lineTo(-18,-78); ctx.lineTo(-3,-73); ctx.lineTo(0,-67); ctx.lineTo(7,-75); ctx.lineTo(18,-80); ctx.lineTo(14,-63); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff334f'; ctx.fillRect(-10,-63,8,3); ctx.fillRect(3,-63,8,3);
    ctx.fillStyle = '#94a3b8'; ctx.fillRect(13,-49,20,4); ctx.fillRect(-31,-38,18,4);
    ctx.restore();
  };
  for (const s of z.shadows) {
    const a = Math.max(.18, .48 * s.life / s.maxLife);
    ctx.save(); ctx.strokeStyle = s.kind === 'r' ? '#fb334e' : '#8b5cf6'; ctx.lineWidth = 2; ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(s.x, s.y + p.h * .4, 20, 0, Math.PI * 2); ctx.stroke();
    if (s.kind === 'r') { ctx.fillStyle = '#fb334e'; ctx.font = 'bold 13px sans-serif'; ctx.fillText('R', s.x - 4, s.y - 29); }
    ctx.restore(); drawBody(s.x - p.w/2, s.y - p.h/2, a, '#211b3d', s.kind === 'r');
  }
  if (!(p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0)) drawBody(p.x, p.y, 1, '#273244', false);
}

