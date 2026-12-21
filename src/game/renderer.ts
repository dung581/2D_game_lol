import { drawIreliaRWall } from './systems/ireliaRVisual';
import { drawIreliaMarkOnPlayer } from './systems/ireliaMarkVisual';
import { CHANNELING_ICON, drawSkillChannelBadge, enemySkillChannel, type SkillChannel } from './systems/skillChannel';
import type { DeathGoldPouch } from './types';
import { drawReferenceRavineRock } from './systems/referenceRavine';
import { drawReferenceBridge, drawReferenceBridgeBank } from './systems/referenceBridge';
import { AIRBORNE_ICON, drawEnemyControl, STUN_BIRDS_SRC, STUN_ICON } from './systems/stunBirds';
import { drawKarmaBlast, type KarmaBlast } from './champions/karmaMantraBlast';
import { drawRangedBasicTarget, isTargetInView, selectRangedBasicTarget } from './systems/rangedBasicTarget';
import { drawTargetReticle, eraseTargetReticleHistory } from './systems/targetReticle';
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
  type YoneRenderState,
} from './champions/yoneRenderer';
import type { BridgeAssist } from './systems/bridgeEncounter';
import { drawBridgeAllies, drawIonianModel, drawPlayableIonianChampion, drawVillageShopkeeper } from './systems/ioniaAlliesRenderer';
import { isPlayableIonianAlly, type AllyChampionState } from './champions/ioniaAlliesCombat';
import { drawAtakhanAttack, drawAtakhanRetreat, drawAtakhanTrace } from './systems/atakhanRenderer';
import { drawEnemy } from './systems/enemyRenderer';
import { IRELIA_DEFEAT_SECONDS, ireliaDefeatAge } from './systems/ireliaSprites';
import { getCachedImage } from './systems/imageCache';
import { drawIoniaRavineMist, drawIoniaRavinePlatform } from './systems/ioniaRavineRenderer';
import {
  drawAmbientMotes,
  drawDeathGoldPouch,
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
import { drawNoxusLavaSparks, drawShurimaSandGust } from './systems/regionAirEffects';
import { drawIoniaVillageLife } from './systems/ioniaVillageLife';
import { drawCampaignHaze, drawCampaignSetDressing } from './systems/campaignScenery';
import { drawCampaignTerrainDepth } from './systems/campaignTerrainDepth';
import { drawWindBridgeDeck, windBridgeBodyOffset, windBridgeSurfaceDip, type WindBridge } from './systems/windBridge';
import type { YasuoAnimName } from './sprites';
import type {
  AttackAnimKind,
  ChampionKind,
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
import { YONE_ASSETS, type YoneSpirit, isYoneExecuteReady } from './yone';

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
  windBridge?: WindBridge;
  bridgeAssist?: BridgeAssist;
  atakhanTrace?: { x: number; y: number } | null;
  player: RenderPlayerState;
  playerSkillChannel?: SkillChannel;
  champion?: ChampionKind;
  allyChampion?: AllyChampionState;
  yone?: Omit<YoneRenderState, 'spirit'> & { spirit: YoneSpirit | null };
  shield?: number;
  enemies: EnemyEntity[];
  rangedBasicTargetUid?: number;
  meleeTargetingEnabled?: boolean;
  rTargets: EnemyEntity[];
  projectiles: Projectile[];
  karmaBlasts?: readonly KarmaBlast[];
  tornadoes: TornadoProjectile[];
  windWalls: WindWallEntity[];
  slashArcs: SlashArcEffect[];
  drops: DropItem[];
  deathGold?: DeathGoldPouch;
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
  const isIoniaRavine = region.id === 'wasteland_prologue';
  if (isIoniaRavine) drawIoniaRavineMist(ctx, viewW, viewH, world.cameraY);
  drawCampaignHaze(ctx, region.id, viewW, viewH);
  const airView = { width: viewW, height: viewH, cameraX: world.cameraX, groundScreenY: region.groundY - world.cameraY, time };
  if (region.id === 'noxus_bastion') drawNoxusLavaSparks(ctx, airView);

  if (region.id === 'shurima_ruins') {
    drawShurimaSandGust(ctx, airView);
  } else if (region.id === 'ionia_village') {
    drawIoniaVillageLife(ctx, viewW, viewH, world.cameraX, world.cameraY, region.groundY, time, region.width);
  } else {
    drawAmbientMotes(ctx, viewW, viewH, region, world.cameraX, time, world.ambientMotes);
  }

  ctx.save();
  ctx.translate(-Math.round(world.cameraX - world.shakeX), -Math.round(world.cameraY - world.shakeY));

  drawCampaignSetDressing(ctx, region, world.cameraX, viewW, time);
  const paintedBridgeBanks = new Set<(typeof region.platforms)[number]>();
  if (region.id === 'ionia_bridge' && world.windBridge) {
    for (const bank of region.platforms) {
      if (bank === world.windBridge.deck ||
          bank.x + bank.w < world.cameraX - 140 || bank.x > world.cameraX + viewW + 140) continue;
      if (drawReferenceBridgeBank(ctx, bank, bank.x === 0)) paintedBridgeBanks.add(bank);
    }
  }
  for (const plat of region.platforms) {
    if (plat.x + plat.w < world.cameraX - 80 || plat.x > world.cameraX + viewW + 80) continue;
    if (world.windBridge?.deck === plat) {
      if (!drawReferenceBridge(ctx, world.windBridge, world.cameraX, viewW))
        drawWindBridgeDeck(ctx, world.windBridge, world.cameraX, viewW);
    } else if (paintedBridgeBanks.has(plat)) {
      continue;
    }
    else if (isIoniaRavine && drawReferenceRavineRock(ctx, plat, region.platforms.indexOf(plat))) continue;
    else if (isIoniaRavine || region.id === 'ionia_bridge') drawIoniaRavinePlatform(ctx, plat, world.cameraX, viewW, isIoniaRavine);
    else if (!drawCampaignTerrainDepth(ctx, plat, region.id, world.cameraX, viewW)) drawPlatform(ctx, plat);
  }

  for (const blast of world.karmaBlasts ?? []) drawKarmaBlast(ctx, blast);
  const rWalls = world.slashArcs.filter(arc => arc.kind === 'irelia_r_wall' &&
    arc.x + 180 >= world.cameraX && arc.x - 180 <= world.cameraX + viewW);
  const rDeckOffset = (wall: SlashArcEffect) => world.windBridge && Math.abs(wall.y - world.windBridge.deck.y) < 6
    ? windBridgeSurfaceDip(world.windBridge, wall.x) : 0;
  for (const wall of rWalls) drawIreliaRWall(ctx, wall, 'back', rDeckOffset(wall));


  const yoneAction = world.yone?.action;
  if (yoneAction?.kind === 'r') {
    drawYoneRGround(ctx, world.player, yoneAction, region);
  }
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.bot?.champion !== 'yone' || enemy.bot.action?.move !== 'r') continue;
    const action = yoneBotPose(enemy.bot);
    if (action) drawYoneRGround(ctx, enemy, action, region);
  }

  if (world.atakhanTrace) drawAtakhanTrace(ctx, world.atakhanTrace, time);
  for (const enemy of world.enemies) drawAtakhanAttack(ctx, enemy);

  for (const portal of region.portals) {
    drawPortal(ctx, portal, time, world.portalLockReason(portal));
  }

  for (const npc of region.npcs) {
    const playerX = world.player.x + world.player.w / 2;
    if (region.id !== 'ionia_village' || !drawVillageShopkeeper(ctx, npc, playerX, time)) drawNpc(ctx, npc, time, playerX);
  }

  if (world.deathGold?.regionId === region.id) {
    const pouch = world.deathGold;
    const dy = world.windBridge && Math.abs(pouch.y - world.windBridge.deck.y) < 6
      ? windBridgeSurfaceDip(world.windBridge, pouch.x) : 0;
    drawDeathGoldPouch(ctx, pouch.x, pouch.y + dy, time);
  }
  for (const drop of world.drops) {
    drawDrop(ctx, drop, time);
  }

  for (const target of world.rTargets) {
    drawLastBreathTrail(ctx, world.player, target, time);
  }

  const onscreenTargets = world.enemies.filter(e => (!e.bridgeSkirmish || world.bridgeAssist?.opened) &&
    isTargetInView(e, { x: world.cameraX, y: world.cameraY, width: viewW, height: viewH }));
  const rangedTarget = (world.champion === 'karma' || world.meleeTargetingEnabled || world.rangedBasicTargetUid !== undefined) ? selectRangedBasicTarget(world.champion, world.player, onscreenTargets, world.rangedBasicTargetUid,
    world.rangedBasicTargetUid === undefined ? undefined : Infinity, true) : undefined;
  if (!rangedTarget) eraseTargetReticleHistory(ctx);
  const controlImages = { birds: getCachedImage(STUN_BIRDS_SRC), stun: getCachedImage(STUN_ICON), airborne: getCachedImage(AIRBORNE_ICON) };
  for (const enemy of world.enemies) {
    if (enemy.bot?.champion === 'irelia') {
      const defeatAge = ireliaDefeatAge(enemy, enemy.dead, time);
      if (defeatAge !== undefined && defeatAge < IRELIA_DEFEAT_SECONDS + 0.15) {
        const x = enemy.x + enemy.w / 2;
        const floor = enemy.y + enemy.h + (world.windBridge ? windBridgeBodyOffset(world.windBridge, enemy) : 0);
        ctx.save();
        ctx.globalAlpha *= Math.max(0, 1 - Math.max(0, defeatAge - IRELIA_DEFEAT_SECONDS) / 0.15);
        drawIonianModel(ctx, 'irelia', x, floor, 88, enemy.facing, false, 0, false, time,
          undefined, undefined, { defeatAge });
        ctx.restore();
      }
    }
    if (enemy.dead) {
      drawAtakhanRetreat(ctx, enemy, time, region.width, world.cameraX, viewW);
      continue;
    }
    if (enemy.x + enemy.w < world.cameraX - 120 || enemy.x - enemy.w > world.cameraX + viewW + 120) continue;
    const offset = world.windBridge ? windBridgeBodyOffset(world.windBridge, enemy) : 0;
    if (offset) { ctx.save(); ctx.translate(0, offset); }
    drawEnemy(ctx, enemy, time, isYoneExecuteReady(enemy, world.yone?.spirit));
    if (enemy === rangedTarget && !drawTargetReticle(ctx, enemy, time, enemy.uid === world.rangedBasicTargetUid)) {
      drawRangedBasicTarget(ctx, enemy);
    }
    drawEnemyControl(ctx, enemy, time, controlImages);
    if (offset) ctx.restore();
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

  if (world.bridgeAssist) {
    const bridge = world.windBridge;
    drawBridgeAllies(ctx, world.bridgeAssist, time, world.cameraX, viewW, world.player, region.groundY,
      bridge ? (x) => windBridgeSurfaceDip(bridge, x) : undefined);
  }

  const playerDeckOffset = world.windBridge ? windBridgeBodyOffset(world.windBridge, world.player) : 0;
  if (playerDeckOffset) { ctx.save(); ctx.translate(0, playerDeckOffset); }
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
  } else if (world.champion && isPlayableIonianAlly(world.champion) && world.allyChampion) {
    const p = world.player;
    const foot = p.y + p.h;
    const clearance = world.champion === 'shen' && !p.onGround
      ? region.platforms.reduce((nearest, pl) =>
          p.x + p.w > pl.x + 4 && p.x < pl.x + pl.w - 4 && pl.y >= foot
            ? Math.min(nearest, pl.y - foot) : nearest, Infinity)
      : undefined;
    drawPlayableIonianChampion(ctx, world.champion, p, world.allyChampion, world.shield ?? 0, time, world.enemies, clearance);
  } else {
    drawYasuo(ctx, world.player, time);
  }

  if (playerDeckOffset) ctx.restore();
  for (const wall of rWalls) drawIreliaRWall(ctx, wall, 'front', rDeckOffset(wall));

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

  // Draw above the caster in world coordinates, after combat effects.
  const channelIcon = getCachedImage(CHANNELING_ICON);
  drawSkillChannelBadge(ctx, world.player, world.playerSkillChannel, playerDeckOffset, channelIcon);
  drawIreliaMarkOnPlayer(ctx, world.player, world.enemies, playerDeckOffset);
  for (const enemy of world.enemies) {
    if (!enemy.bot || enemy.dead || enemy.x + enemy.w < world.cameraX - 120 ||
        enemy.x > world.cameraX + viewW + 120) continue;
    const status = enemySkillChannel(enemy);
    const offset = world.windBridge && status ? windBridgeBodyOffset(world.windBridge, enemy) : 0;
    drawSkillChannelBadge(ctx, enemy, status, offset, channelIcon);
  }

  ctx.restore();
}
