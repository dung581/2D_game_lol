import {
  drawLastBreathMarker,
  drawLastBreathTrail,
  drawTornado,
  drawWindWall,
  drawYasuo,
  drawYasuoSpriteFrame,
  selectYasuoAnimFrame,
} from './champions/yasuoRenderer';
import {
  drawYone,
  drawYoneRGround,
  drawYoneSpiritMarks,
  yoneBotPose,
} from './champions/yoneRenderer';
import { drawEnemy } from './systems/enemyRenderer';
import { getCachedImage } from './systems/imageCache';
import {
  drawAmbientMotes,
  drawDrop,
  drawFloatingTexts,
  drawHealingEffect,
  drawNpc,
  drawParticles,
  drawPlatform,
  drawPortal,
  drawProjectile,
  drawSkyAndBackdrop,
  drawSlashArc,
} from './systems/worldRenderer';
import type { YasuoAnimName } from './sprites';
import type {
  AttackAnimKind,
  DropItem,
  EnemyEntity,
  FloatingText,
  Particle,
  Projectile,
  RegionDef,
  SlashArcEffect,
  TornadoProjectile,
  WindWallEntity,
} from './types';
import { YONE_ASSETS, YONE_R_DASH, YoneAction, YoneSpirit, isYoneExecuteReady } from './yone';

export { selectYasuoAnimFrame };

export interface RenderPlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  hp: number;
  hpPotionRegenTimer: number;
  defeatTimer: number;
  scaleX: number;
  scaleY: number;
  hitFlashTimer: number;
  invulnTimer: number;
  dashingTimer: number;
  wAnimTimer: number;
  ultTimer: number;
  attackAnimTimer: number;
  attackAnimKind: AttackAnimKind;
  basicAttackVariant: 1 | 2;
  qStacks: number;
  qStackTimer: number;
  q3ReadyFadeTimer: number;
  scarfPoints: Array<{ x: number; y: number }>;
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; anim: YasuoAnimName; frameIndex: number }>;
  devYasuoAnimOverride?: YasuoAnimName | 'auto';
}

export interface RenderWorldState {
  time: number;
  region: RegionDef;
  cameraX: number;
  cameraY: number;
  shakeX: number;
  shakeY: number;
  player: RenderPlayerState;
  yone?: { action: YoneAction | null; spirit: YoneSpirit | null; shield: number };
  enemies: EnemyEntity[];
  rTargets: EnemyEntity[];
  projectiles: Projectile[];
  tornadoes: TornadoProjectile[];
  windWalls: WindWallEntity[];
  slashArcs: SlashArcEffect[];
  drops: DropItem[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  portalLockReason: (portal: RegionDef['portals'][number]) => string | undefined;
  ambientMotes: Array<{ x: number; y: number; size: number; speedX: number; speedY: number; phase: number }>;
}

export function renderGameWorld(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  world: RenderWorldState
): void {
  const { region, time } = world;

  drawSkyAndBackdrop(ctx, viewW, viewH, region, world.cameraX);
  drawAmbientMotes(ctx, viewW, viewH, region, world.cameraX, time, world.ambientMotes);

  ctx.save();
  ctx.translate(-Math.round(world.cameraX - world.shakeX), -Math.round(world.cameraY - world.shakeY));

  for (const plat of region.platforms) {
    if (plat.x + plat.w < world.cameraX - 80 || plat.x > world.cameraX + viewW + 80) continue;
    drawPlatform(ctx, plat);
  }

  const yoneAction = world.yone?.action;
  if (yoneAction?.kind === 'r' && yoneAction.elapsed < YONE_R_DASH.endAt) {
    drawYoneRGround(ctx, world.player, yoneAction, region);
  }
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.bot?.champion !== 'yone' || enemy.bot.action?.move !== 'r') continue;
    const action = yoneBotPose(enemy.bot);
    if (action && action.elapsed < YONE_R_DASH.endAt) drawYoneRGround(ctx, enemy, action, region);
  }

  for (const portal of region.portals) {
    drawPortal(ctx, portal, time, world.portalLockReason(portal));
  }

  for (const npc of region.npcs) {
    drawNpc(ctx, npc, time, world.player.x + world.player.w / 2);
  }

  for (const drop of world.drops) {
    drawDrop(ctx, drop, time);
  }

  for (const target of world.rTargets) {
    drawLastBreathTrail(ctx, world.player, target, time);
  }

  for (const enemy of world.enemies) {
    if (enemy.dead) continue;
    if (enemy.x + enemy.w < world.cameraX - 120 || enemy.x - enemy.w > world.cameraX + viewW + 120) continue;
    drawEnemy(ctx, enemy, time, isYoneExecuteReady(enemy, world.yone?.spirit));
  }

  for (const wall of world.windWalls) {
    drawWindWall(ctx, wall, time);
  }

  for (const ghost of world.player.afterimages) {
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.35;
    drawYasuoSpriteFrame(
      ctx,
      ghost.x,
      ghost.y,
      world.player.w,
      world.player.h,
      ghost.facing,
      1,
      1,
      ghost.anim,
      ghost.frameIndex,
      0,
      true
    );
    ctx.restore();
  }

  if (world.player.hpPotionRegenTimer > 0) {
    drawHealingEffect(
      ctx,
      world.player.x + world.player.w / 2,
      world.player.y + world.player.h * 0.4,
      world.player.w,
      world.player.h,
      time
    );
  }

  if (world.yone) {
    drawYone(ctx, world.player, world.yone, time);
  } else {
    drawYasuo(ctx, world.player, time);
  }

  for (const tor of world.tornadoes) {
    drawTornado(ctx, tor, time);
  }

  for (const proj of world.projectiles) {
    drawProjectile(ctx, proj, time);
  }

  for (const arc of world.slashArcs) {
    drawSlashArc(ctx, arc);
  }

  drawParticles(ctx, world.particles);
  drawFloatingTexts(ctx, world.floatingTexts);

  for (const target of world.rTargets) {
    drawLastBreathMarker(ctx, target, time);
  }

  if (world.yone?.spirit) drawYoneSpiritMarks(ctx, world.enemies, world.yone.spirit);
  if (world.enemies.some((enemy) => !enemy.dead && (enemy.bot?.spirit?.damage ?? 0) > 0)) {
    const icon = getCachedImage(`${YONE_ASSETS}/spirit-mark.png`);
    if (icon) ctx.drawImage(icon, world.player.x + world.player.w / 2 - 13, world.player.y - 58, 26, 26);
  }

  ctx.restore();
}
