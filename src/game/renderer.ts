import { shenDefeatAge, SHEN_DEFEAT_SECONDS } from './systems/shenSprites';
import { karmaProjectileDeckOffset } from './systems/karmaProjectileOrigin';
import { getIoniaGearIcon } from './systems/ioniaGear';
import { drawDevAnimation } from './systems/animationPreview';
import { drawSpiritFalls } from './systems/spiritFallsRenderer';
import { drawWindTemple } from './systems/windTempleRenderer';
import type { TempleBell } from './systems/windTemple';
import { TRIAL_ITEM_ICON } from './systems/championTrial';
import { BAG_ITEM_LABELS,MANA_POTION_ICON_SRC,type BagGroundDrop } from './systems/bagItems';
import { PORO_POTION_ICON_SRC } from './worldData';
import { bridgeArenaBounds } from './systems/bridgeBossPhases';
import { drawIreliaRWall } from './systems/ireliaRVisual';
import { drawIreliaMark, drawIreliaMarkOnPlayer } from './systems/ireliaMarkVisual';
import { CHANNELING_ICON, drawSkillChannelBadge, enemySkillChannel, type SkillChannel } from './systems/skillChannel';
import type { DeathGoldPouch } from './types';
import { drawReferenceRavineRock } from './systems/referenceRavine';
import { drawBridgeFractureWarnings, drawCollapsedReferenceBridge, drawReferenceBridge, drawReferenceBridgeBank } from './systems/referenceBridge';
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
import { drawZed } from './champions/zedRenderer';
import type { ZedState } from './champions/zedCombat';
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
import { drawWindBridgeDeck, windBridgeBodyOffset, windBridgeEffectOffset, windBridgeSurfaceDip, type WindBridge } from './systems/windBridge';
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

function drawYasuoReadyShield(ctx:CanvasRenderingContext2D,body:{x:number;y:number;w:number;h:number}):void {
  const cx=body.x+body.w/2,cy=body.y+body.h/2;
  ctx.save();
  ctx.strokeStyle='rgba(125,211,252,.66)';
  ctx.fillStyle='rgba(56,189,248,.07)';
  ctx.lineWidth=1.5;
  ctx.beginPath();
  ctx.ellipse(cx,cy,body.w*.8,body.h*.64,0,0,Math.PI*2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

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
  devAnimationOverride?: string;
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
  templeBellStep?: number;
  templeBellRings?: Partial<Record<TempleBell,number>>;
  atakhanTrace?: { x: number; y: number } | null;
  player: RenderPlayerState;
  playerSkillChannel?: SkillChannel;
  champion?: ChampionKind;
  allyChampion?: AllyChampionState;
  zed?: ZedState;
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
  bagDrops?:readonly BagGroundDrop[];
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
      if (world.bridgeAssist?.collapse) {
        drawCollapsedReferenceBridge(ctx,world.windBridge,time-world.bridgeAssist.collapse.startAt,world.cameraX,viewW);
      } else if (!drawReferenceBridge(ctx, world.windBridge, world.cameraX, viewW))
        drawWindBridgeDeck(ctx, world.windBridge, world.cameraX, viewW);
    } else if (paintedBridgeBanks.has(plat)) {
      continue;
    }
    else if (isIoniaRavine && drawReferenceRavineRock(ctx, plat, region.platforms.indexOf(plat))) continue;
    else if (isIoniaRavine || region.id === 'ionia_bridge') drawIoniaRavinePlatform(ctx, plat, world.cameraX, viewW, isIoniaRavine);
    else if (!drawCampaignTerrainDepth(ctx, plat, region.id, world.cameraX, viewW)) drawPlatform(ctx, plat);
  }

  if (world.windBridge && world.bridgeAssist?.bridgeIntegrity !== undefined && !world.bridgeAssist.collapse) {
    drawBridgeFractureWarnings(ctx,world.windBridge,world.bridgeAssist.bridgeIntegrity,world.cameraX,viewW,time);
  }
  const arena=bridgeArenaBounds(world.bridgeAssist);
  if (arena) {
    ctx.save();
    for (const [x,dir] of [[arena.left,1],[arena.right,-1]] as const) {
      if (x<world.cameraX-48||x>world.cameraX+viewW+48) continue;
      const y=region.groundY;
      const glow=ctx.createLinearGradient(x-dir*11,0,x+dir*22,0);
      glow.addColorStop(0,'rgba(251,113,133,0)');
      glow.addColorStop(.42,'rgba(251,113,133,.65)');
      glow.addColorStop(1,'rgba(251,113,133,0)');
      ctx.fillStyle=glow;
      ctx.fillRect(x-22,y-136,44,139);
      ctx.strokeStyle='rgba(254,205,211,.86)';
      ctx.lineWidth=2.5;
      for(let i=0;i<3;i++){
        ctx.beginPath();ctx.moveTo(x+dir*3,y-34-i*34);ctx.lineTo(x+dir*11,y-42-i*34);ctx.lineTo(x+dir*3,y-50-i*34);ctx.stroke();
      }
    }
    ctx.restore();
  }
  const effectDeck = (x:number,y:number) => world.windBridge&&!world.bridgeAssist?.collapse ? windBridgeEffectOffset(world.windBridge,x,y) : 0;
  const bodyDeck = (body: {x:number;y:number;w:number;h:number;onGround:boolean}) => world.windBridge&&!world.bridgeAssist?.collapse ? windBridgeBodyOffset(world.windBridge,body) : 0;
  for (const blast of world.karmaBlasts ?? []) drawKarmaBlast(ctx, {...blast,y:blast.y+effectDeck(blast.x,blast.y)});
  const rWalls = world.slashArcs.filter(arc => arc.kind === 'irelia_r_wall' &&
    arc.x + 180 >= world.cameraX && arc.x - 180 <= world.cameraX + viewW);
  const rDeckOffset = (wall: SlashArcEffect) => world.windBridge && Math.abs(wall.y - world.windBridge.deck.y) < 6
    ? windBridgeSurfaceDip(world.windBridge, wall.x) : 0;
  for (const wall of rWalls) drawIreliaRWall(ctx, wall, 'back', rDeckOffset(wall));


  const yoneAction = world.yone?.action;
  if (yoneAction?.kind === 'r') {
    drawYoneRGround(ctx, world.player, yoneAction, region, undefined, world.windBridge ? effectDeck : undefined);
  }
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.bot?.champion !== 'yone' || enemy.bot.action?.move !== 'r') continue;
    const action = yoneBotPose(enemy.bot);
    if (action) drawYoneRGround(ctx, enemy, action, region, undefined, world.windBridge ? effectDeck : undefined);
  }

  if (region.id==='ionia_wind_temple') drawWindTemple(ctx,region.groundY,world.templeBellStep??0,time,world.templeBellRings??{},world.cameraX,viewW);
  if (region.id==='ionia_spirit_falls') drawSpiritFalls(ctx,world.cameraX,viewW,time);
  if (world.atakhanTrace) drawAtakhanTrace(ctx, world.atakhanTrace, time);
  for (const enemy of world.enemies) drawAtakhanAttack(ctx, enemy);

  for (const portal of region.portals) {
    drawPortal(ctx, portal, time, world.portalLockReason(portal));
  }

  for (const npc of region.npcs) {
    const playerX = world.player.x + world.player.w / 2;
    if ((region.id !== 'ionia_village' && npc.id!=='temple_shen' && npc.id!=='border_irelia') || !drawVillageShopkeeper(ctx, npc, playerX, time)) drawNpc(ctx, npc, time, playerX);
  }

  if (world.deathGold?.regionId === region.id) {
    const pouch = world.deathGold;
    const dy = world.windBridge && Math.abs(pouch.y - world.windBridge.deck.y) < 6
      ? windBridgeSurfaceDip(world.windBridge, pouch.x) : 0;
    drawDeathGoldPouch(ctx, pouch.x, pouch.y + dy, time);
  }
  for (const item of world.bagDrops ?? []) {
    if (item.regionId!==region.id || item.x<world.cameraX-60 || item.x>world.cameraX+viewW+60) continue;
    const asset = item.item==='trial' ? TRIAL_ITEM_ICON : item.item==='mp' ? MANA_POTION_ICON_SRC : item.item==='hp' ? PORO_POTION_ICON_SRC
      : getIoniaGearIcon(item.item);
    const art=getCachedImage(asset);
    const deckOffset = world.windBridge && Math.abs(item.y-world.windBridge.deck.y)<2 ? windBridgeSurfaceDip(world.windBridge,item.x) : 0;
    const y=item.y + deckOffset - 18 + Math.sin(time*5+item.x*.01)*2;
    ctx.save();
    ctx.fillStyle='rgba(7,11,20,.9)';ctx.strokeStyle='#e4ba64';ctx.lineWidth=1.1;
    ctx.fillRect(item.x-10,y-9,20,19);ctx.strokeRect(item.x-10,y-9,20,19);
    if(art)ctx.drawImage(art,item.x-8,y-7,16,16);
    if(Math.abs(item.x-world.player.x-world.player.w/2)<64) {
      ctx.font='600 10px Georgia';ctx.textAlign='center';ctx.fillStyle='#ffecb0';
      ctx.fillText('[F] '+BAG_ITEM_LABELS[item.item],item.x,y-14);
    }
    ctx.restore();
  }
  for (const drop of world.drops) {
    drawDrop(ctx, drop, time);
  }

  for (const target of world.rTargets) {
    drawLastBreathTrail(ctx, { ...world.player, y:world.player.y + bodyDeck(world.player) }, { ...target,y:target.y + bodyDeck(target) }, time);
  }

  // All actors fight on the logical flat deck. Draw effects in the same
  // projected space as their rendered bodies, including each tether endpoint.
  const projectedActors=[world.player,...world.enemies,...Object.values(world.bridgeAssist?.allies??{}).map(a=>({x:a.x-a.w/2,y:a.y,w:a.w,h:a.h,onGround:Math.abs(a.y+a.h-region.groundY)<2}))];
  const projectDeck = world.windBridge && !world.bridgeAssist?.collapse ? (x:number,y:number) => {
    const bridge=world.windBridge!;
    const nearby=projectedActors.find(body=>Math.abs(body.x+body.w/2-x)<1&&Math.abs(body.y+body.h*.5-y)<10);
    if(nearby)return windBridgeBodyOffset(bridge,nearby);
    return windBridgeEffectOffset(bridge,x,y);
  } : undefined;
  const relativeDeck=(casterOffset:number)=>projectDeck?(x:number,y:number)=>projectDeck(x,y)-casterOffset:undefined;
  const onscreenTargets = world.enemies.filter(e => (!e.bridgeSkirmish || world.bridgeAssist?.opened) &&
    isTargetInView(e, { x: world.cameraX, y: world.cameraY, width: viewW, height: viewH }));
  const rangedTarget = (world.champion === 'karma' || world.meleeTargetingEnabled || world.rangedBasicTargetUid !== undefined) ? selectRangedBasicTarget(world.champion, world.player, onscreenTargets, world.rangedBasicTargetUid,
    world.rangedBasicTargetUid === undefined ? undefined : Infinity, true) : undefined;
  if (!rangedTarget) eraseTargetReticleHistory(ctx);
  const controlImages = { birds: getCachedImage(STUN_BIRDS_SRC), stun: getCachedImage(STUN_ICON), airborne: getCachedImage(AIRBORNE_ICON) };
  for (const enemy of world.enemies) {
    if (enemy.bot?.champion==='shen') {
      const age=shenDefeatAge(enemy,enemy.dead,time);
      if(age!==undefined&&age<SHEN_DEFEAT_SECONDS+.15){
        const x=enemy.x+enemy.w/2,floor=enemy.y+enemy.h+(world.windBridge?windBridgeBodyOffset(world.windBridge,enemy):0);
        ctx.save();ctx.globalAlpha*=Math.max(0,1-Math.max(0,age-SHEN_DEFEAT_SECONDS)/.15);
        drawIonianModel(ctx,'shen',x,floor,90,enemy.facing,false,0,false,time,undefined,undefined,{defeatAge:age});
        ctx.restore();
      }
    }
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
    if (enemy.bot?.champion === 'yasuo' && enemy.bot.shield > 0) drawYasuoReadyShield(ctx, enemy);
    drawEnemy(ctx, enemy, time, isYoneExecuteReady(enemy, world.yone?.spirit), relativeDeck(offset));
    const allyMark = world.bridgeAssist?.enemy === enemy ? (world.bridgeAssist.allies?.irelia.brain?.markedUntil ?? 0) - time : 0;
    if (allyMark > 0 && (enemy.ireliaMarkTimer ?? 0) <= 0) drawIreliaMark(ctx, { ...enemy, ireliaMarkTimer: allyMark });
    if (enemy.zedMark) {
      const lethal = enemy.zedMark.recordedDamage * .35 + 45 >= enemy.hp;
      ctx.save();
      ctx.translate(enemy.x + enemy.w / 2, enemy.y - 22);
      ctx.rotate(time * 5);
      ctx.fillStyle = lethal ? '#fff1f2' : '#fb334e';
      ctx.shadowColor = '#fb334e'; ctx.shadowBlur = lethal ? 16 : 8;
      ctx.beginPath();
      for (let point = 0; point < 8; point++) {
        const angle = point * Math.PI / 4;
        const radius = point % 2 === 0 ? 9 : 3;
        const x = Math.cos(angle) * radius, y = Math.sin(angle) * radius;
        if (point === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    if (enemy === rangedTarget && !drawTargetReticle(ctx, enemy, time, enemy.uid === world.rangedBasicTargetUid)) {
      drawRangedBasicTarget(ctx, enemy);
    }
    drawEnemyControl(ctx, enemy, time, controlImages);
    if (offset) ctx.restore();
  }

  for (const wall of world.windWalls) {
    drawWindWall(ctx, { ...wall, y:wall.y + effectDeck(wall.x + wall.w/2,wall.y+wall.h-6) }, time);
  }

  for (const ghost of world.player.afterimages) {
    ctx.save();
    ctx.globalAlpha = ghost.alpha * 0.35;
    drawYasuoSpriteFrame(
      ctx,
      ghost.x,
      ghost.y + effectDeck(ghost.x+world.player.w/2, ghost.y+world.player.h),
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
      bridge ? (x) => windBridgeSurfaceDip(bridge, x) : undefined,projectDeck);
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

  if (world.player.devAnimationOverride && world.player.devAnimationOverride !== 'auto' && world.player.hp > 0 && drawDevAnimation(ctx, world.champion ?? 'yasuo', world.player.devAnimationOverride,time,world.player)) {
    // Preview replaces the player render in the existing game canvas.
  } else if (world.champion === 'zed' && world.zed) {
    drawZed(ctx, world.player, world.zed, time);
  } else if (world.yone) {
    drawYone(ctx, world.player, world.yone, time,relativeDeck(playerDeckOffset));
  } else if (world.champion && isPlayableIonianAlly(world.champion) && world.allyChampion) {
    const p = world.player;
    const foot = p.y + p.h;
    const clearance = world.champion === 'shen' && !p.onGround
      ? region.platforms.reduce((nearest, pl) =>
          p.x + p.w > pl.x + 4 && p.x < pl.x + pl.w - 4 && pl.y >= foot
            ? Math.min(nearest, pl.y - foot) : nearest, Infinity)
      : undefined;
    drawPlayableIonianChampion(ctx, world.champion, p, world.allyChampion, world.shield ?? 0, time, world.enemies, clearance,false,relativeDeck(playerDeckOffset));
  } else {
    if (world.player.hp>0 && (world.shield??0)>0) drawYasuoReadyShield(ctx,world.player);
    drawYasuo(ctx, world.player, time);
  }

  if (playerDeckOffset) ctx.restore();
  if (region.id==='ionia_spirit_falls') drawSpiritFalls(ctx,world.cameraX,viewW,time,true);
  for (const wall of rWalls) drawIreliaRWall(ctx, wall, 'front', rDeckOffset(wall));

  for (const tor of world.tornadoes) {
    drawTornado(ctx, { ...tor,y:tor.y + effectDeck(tor.x,tor.y) }, time);
  }

  for (const proj of world.projectiles) {
    const homing = proj.homing?.target;
    const target = homing?.kind === 'player' ? world.player
      : homing?.kind === 'enemy' ? world.enemies.find(e=>e.uid===homing.uid&&!e.dead) : undefined;
    const offset = world.windBridge && proj.karmaFlight
      ? karmaProjectileDeckOffset(world.windBridge,proj.karmaFlight,proj,target) : proj.ireliaRVolleyVisual ? effectDeck(proj.x,proj.y) : 0;
    if (offset) { ctx.save(); ctx.translate(0,offset); }
    drawProjectile(ctx, proj, time);
    if (offset) ctx.restore();
  }

  for (const arc of world.slashArcs) {
    const offset = arc.target && 'onGround' in arc.target
      ? bodyDeck(arc.target as Parameters<typeof bodyDeck>[0]) : effectDeck(arc.x,arc.y);
    if (offset) { ctx.save(); ctx.translate(0,offset); }
    drawSlashArc(ctx, arc);
    if (offset) ctx.restore();
  }

  drawParticles(ctx, world.particles);
  drawFloatingTexts(ctx, world.floatingTexts);

  for (const target of world.rTargets) {
    drawLastBreathMarker(ctx, { ...target, y:target.y + bodyDeck(target) }, time);
  }

  if (world.yone?.spirit) drawYoneSpiritMarks(ctx, world.enemies, world.yone.spirit, bodyDeck);
  if (world.enemies.some((enemy) => !enemy.dead && (enemy.bot?.spirit?.damage ?? 0) > 0)) {
    const icon = getCachedImage(`${YONE_ASSETS}/spirit-mark.png`);
    if (icon) ctx.drawImage(icon, world.player.x + world.player.w / 2 - 13, world.player.y - 58 + playerDeckOffset, 26, 26);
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