import {createDevBotGear,DEV_POTION_STOCK} from './devBotGear';
import {ioniaGearBonus} from './ioniaGear';
import { DEV_MANA_POTION_STARTING_STOCK } from './bagItems';
import { CHAMPION_RESOURCE, newCombatResource } from './combatResource';
import { createChampionBot, HARD_DEV_YASUO_BOT_POLICY, HARD_DEV_YONE_BOT_POLICY } from '../championBot';
import { soundFX } from '../audio';
import { tryCastQ } from '../champions/yasuo';
import { clearYoneCombat } from '../champions/yoneCombat';
import {
  getAllyChampionCooldowns,
  isPlayableIonianAlly,
  resetAllyChampionState,
  tryCastAllyChampionSkill,
} from '../champions/ioniaAlliesCombat';
import { createInitialSave } from '../save';
import { getDevAnimation } from './devAnimationCatalog';
import type { ChampionKind, DevUnitKind, EnemyEntity, EnemyKind, RegionId } from '../types';
import {
  DEV_CHAMPION_LEVEL, DEV_LEVEL_LIMIT,
  ENEMY_TEMPLATES,
  Q3_MIN_COOLDOWN,
  REGIONS,
  DUELIST_R_COOLDOWN,
  SWEEPING_BLADE,
  getChampionQCooldown,
  isChampionKind,
} from '../worldData';
import { YONE_COOLDOWNS } from '../yone';
import { computeChampionStats, knockupEnemy, resetPlayerCombatState } from './combat';
import type { GameEngineContext } from './context';
import { spawnEnemyFromTemplate } from './enemies';
import { blockYoneSpiritTravel } from './quests';
import { cancelBotPlatformRoute } from './botPlatformPursuit';
import { getBossTravelLockReason } from './quests';
import { castZedSkill } from '../champions/zedCombat';

/** The village prop is part of the map, not one of the manually spawned sparring targets. */
function replaceSandboxTargets(ctx: GameEngineContext, kind?: EnemyKind): void {
  const fixedDummy = ctx.save.currentRegion === 'ionia_village'
    ? ctx.enemies.find(enemy => enemy.kind === 'dummy' && enemy.spawnIndex >= 0 && !enemy.dead)
    : undefined;
  ctx.enemies = [];
  ctx.respawnTimers = [];
  if (kind) spawnDevEnemyAtFront(ctx, kind);
  if (fixedDummy) {
    ctx.enemies.push(fixedDummy);
  } else if (ctx.save.currentRegion === 'ionia_village') {
    const spawns = REGIONS.ionia_village.spawns;
    const index = spawns.findIndex(spawn => spawn.kind === 'dummy');
    if (index >= 0) {
      const spawn = spawns[index];
      spawnEnemyFromTemplate(ctx, index, spawn.kind, spawn.x, spawn.y, spawn.patrolMinX, spawn.patrolMaxX);
    }
  }
}

export function startDevMode(ctx: GameEngineContext): void {
  soundFX.playUiClick();
  ctx.dev.isDevMode = true;
  ctx.dev.panelOpen = true;
  switchDevChampion(ctx, 'yasuo');
  ctx.dev.selectedUnit = 'wasteland_stalker';
  ctx.dev.timeScale = 1;
  ctx.dev.godMode = true;
  ctx.dev.noCooldown = true;
  ctx.dev.enemyAiActive = false;
  ctx.dev.animationOverride = 'auto';
  ctx.dev.damageLogs = [];
  ctx.dev.lastDamageDealt = 0;
  ctx.dev.totalDamageDealt = 0;
  ctx.dev.lastDamageTaken = 0;
  ctx.dev.totalDamageTaken = 0;

  ctx.save = {
    ...createInitialSave(),
    level: DEV_CHAMPION_LEVEL,
    gold: 9999,
    hpPotions: DEV_POTION_STOCK,
    manaPotions: 0,
    firstPotionGranted: true,
    currentRegion: 'ionia_village',
    unlockedRegions: ['wasteland_prologue', 'ionia_bridge', 'ionia_village', 'ionia_forest', 'ionia_wind_temple', 'ionia_spirit_falls', 'ionia_border_gate', 'noxus_bastion', 'shurima_ruins'],
  };
  ctx.recalcPlayerStats(true);
  ctx.loadRegion('ionia_village', { x: 640, y: 700 });
  replaceSandboxTargets(ctx, ctx.dev.selectedUnit);
  ctx.setGameState('PLAYING');
  ctx.showBanner('Chế Độ Dev · Chọn Unit để test Animation & Damage');
}

export function selectDevUnit(ctx: GameEngineContext, unit: DevUnitKind): void {
  if (!ctx.dev.isDevMode) return;
  ctx.dev.selectedUnit = unit;
  ctx.projectiles = [];
  ctx.karmaBlasts = [];
  if (isChampionKind(unit)) {
    switchDevChampion(ctx, unit);
    if (ctx.enemies.filter((e) => !e.dead).length === 0) {
      spawnDevEnemyAtFront(ctx, 'dummy');
    }
  } else if (ENEMY_TEMPLATES[unit].botChampion) {
    startDevDuel(ctx, unit);
  } else {
    ctx.dev.animationOverride = 'auto';
    ctx.tornadoes = ctx.tornadoes.filter((tor) => !tor.owner);
    ctx.windWalls = ctx.windWalls.filter((wall) => !wall.owner);
    replaceSandboxTargets(ctx, unit);
  }
  ctx.emitHud();
}

export function switchDevChampion(ctx: GameEngineContext, champion: ChampionKind): void {
  ctx.dev.animationOverride = 'auto';
  if (ctx.dev.champion === champion) return;
  soundFX.preloadChampionGameAudio(champion);
  ctx.dev.champion = champion;
  ctx.dev.animationOverride = 'auto';
  clearYoneCombat(ctx);
  resetAllyChampionState(ctx.allyChampion);
  ctx.windWalls = [];
  ctx.tornadoes = [];
  ctx.slashArcs = [];

  const p = ctx.player;
  p.resource = newCombatResource(CHAMPION_RESOURCE[champion], ctx.save.level);
  if (ctx.dev.isDevMode) {ctx.save.shopPurchased={...ctx.save.shopPurchased,mp:0};ctx.save.shopPurchasedPrices={...ctx.save.shopPurchasedPrices,mp:{}};ctx.save.manaPotions=p.resource?.kind==='mana'?DEV_MANA_POTION_STARTING_STOCK:0;p.manaPotionRegen=p.manaPotionCooldown=p.manaPotionRegenTickTimer=p.manaPotionRegenMaxDuration=0;}
  const cooldowns = champion === 'yone'
    ? { ...YONE_COOLDOWNS, Q: getChampionQCooldown(champion, ctx.save.level) }
    : champion === 'zed'
    ? { Q: 4.2, W: 9, E: 5.5, R: 16 }
    : isPlayableIonianAlly(champion)
    ? getAllyChampionCooldowns(champion, ctx.save.level)
    : { Q: getChampionQCooldown(champion, ctx.save.level), W: 8.5, E: SWEEPING_BLADE.missCooldown, R: DUELIST_R_COOLDOWN };
  p.maxCdQ = isPlayableIonianAlly(champion) ? cooldowns.Q : Math.max(cooldowns.Q, Q3_MIN_COOLDOWN);
  p.maxCdW = cooldowns.W;
  p.maxCdE = cooldowns.E;
  p.maxCdR = cooldowns.R;
  p.cdQ = p.cdW = p.cdE = p.cdR = 0;
  p.qStacks = p.qStackTimer = 0;
  p.q3ReadyFadeTimer = 0;
  p.attackAnimTimer = p.wAnimTimer = p.dashingTimer = p.ultTimer = p.armorPenTimer = 0;
  p.basicAttackCooldown = 0;
  p.ultTargets = [];
  p.afterimages = [];
  if (champion === 'zed') { ctx.zed.shadows = []; ctx.zed.rShadow = null; ctx.zed.passiveCooldowns.clear(); }
}

export function startDevDuel(ctx: GameEngineContext, kind: EnemyKind): void {
  const region = REGIONS[ctx.save.currentRegion];
  const alreadyDueling = ctx.enemies.some(enemy => enemy.bot);
  ctx.dev.selectedUnit = kind;
  ctx.dev.panelOpen = true;
  if (!alreadyDueling) {
    ctx.dev.enemyAiActive = true;
    ctx.dev.godMode = false;
    ctx.dev.noCooldown = false;
  }
  ctx.dev.animationOverride = 'auto';
  ctx.player.facing = 1;
  ctx.player.qStacks = ctx.player.qStackTimer = ctx.player.armorPenTimer = ctx.player.hitFlashTimer = 0;
  ctx.loadRegion(region.id, { x: 520, y: region.groundY });
  ctx.enemies = [];
  ctx.respawnTimers = [];
  resetDevPlayerState(ctx);
  spawnDevEnemyAtFront(ctx, kind);
  ctx.setGameState('PLAYING');
}

function applyDevEnemyEquipment(ctx:GameEngineContext,enemy:EnemyEntity):void{
 const bot=enemy.bot;if(!bot)return;
 const level=ctx.save.level;
 bot.level=level;enemy.level=level;bot.devGear=createDevBotGear(bot.champion,level);
 const base=computeChampionStats(level,bot.champion),gear=ioniaGearBonus(bot.devGear.gear);
 enemy.hp=enemy.maxHp=base.maxHp+gear.maxHp;
 enemy.atk=Math.round(base.attack*.84)+gear.attack;
 enemy.magicPower=base.magicPower+gear.magicPower;
 enemy.resource=newCombatResource(CHAMPION_RESOURCE[bot.champion],level);
 bot.hpPotions=DEV_POTION_STOCK;bot.hpPotionCooldown=bot.hpPotionRegenTimer=bot.hpPotionRegenTickTimer=bot.hpPotionRegenMaxDuration=0;
 bot.shield=bot.shieldTimer=0;
}
export function spawnDevEnemyAtFront(ctx: GameEngineContext, kind: EnemyKind): void {
  const region = REGIONS[ctx.save.currentRegion];
  const tmpl = ENEMY_TEMPLATES[kind];
  const px = ctx.player.x + ctx.player.w / 2;
  const champ = ctx.getChampion();
  const distance = tmpl.botChampion ? 360 :
    tmpl.isDummy && champ === 'yone' ? 84 :
    tmpl.attackType === 'ranged' || tmpl.attackType === 'summon' ? 240 : 180;
  const spawnX = Math.max(80, Math.min(region.width - 80, px + ctx.player.facing * distance));
  const groundY = region.groundY;
  spawnEnemyFromTemplate(ctx, -1, kind, spawnX, groundY, Math.max(40, spawnX - 180), Math.min(region.width - 40, spawnX + 180));
  const spawned = ctx.enemies[ctx.enemies.length - 1];
  if (spawned) {
    spawned.facing = px >= spawnX ? 1 : -1;
    spawned.attackCooldown = 0;
    if (spawned.bot) {
      if (ctx.dev.isDevMode) {
        if (spawned.bot.champion === 'yasuo') spawned.bot.yasuoPolicy = HARD_DEV_YASUO_BOT_POLICY;
        if (spawned.bot.champion === 'yone') spawned.bot.yonePolicy = HARD_DEV_YONE_BOT_POLICY;
      }
      if(ctx.dev.isDevMode)applyDevEnemyEquipment(ctx,spawned);
      else {
        spawned.hp=spawned.maxHp=ctx.player.maxHp;
        const stats=computeChampionStats(ctx.save.level,spawned.bot.champion);
        spawned.atk=Math.round(stats.attack*.84);spawned.magicPower=stats.magicPower;
      }
    }
  }
}

export function spawnDevPracticeLine(ctx: GameEngineContext, count: 10 | 15): void {
  if (!ctx.dev.isDevMode) return;
  const amount = count === 15 ? 15 : 10;
  const village = REGIONS.ionia_village;
  const mid = Math.floor(village.width / 2);
  const first = mid + 170;
  const spacing = 72;
  ctx.loadRegion(village.id, { x: mid + 66, y: village.groundY });
  replaceSandboxTargets(ctx);
  resetDevPlayerState(ctx);
  ctx.player.facing = 1;
  ctx.player.onGround = true;
  ctx.player.jumpsLeft = 2;
  // Exercise real reset rules instead of Dev's general 'no cooldown' switch.
  ctx.dev.noCooldown = false;
  for (let i = 0; i < amount; i++) {
    const x = first + spacing * i;
    spawnEnemyFromTemplate(ctx, -1, 'wasteland_stalker', x, village.groundY, x, x);
    const minion = ctx.enemies[ctx.enemies.length - 1];
    minion.name = 'Lính tập';
    minion.hp = minion.maxHp = 1;
    minion.atk = minion.expReward = minion.goldReward = 0;
    minion.devPracticeMinion = true;
  }
  ctx.showBanner(`Bài tập Dev · ${amount} lính đứng yên, 1 máu mỗi con`);
  ctx.emitHud();
}

export function spawnDevSelectedEnemy(ctx: GameEngineContext): void {
  if (!ctx.dev.isDevMode) return;
  const selected = ctx.dev.selectedUnit;
  const kind: EnemyKind = isChampionKind(selected) ? 'dummy' : selected;
  spawnDevEnemyAtFront(ctx, kind);
  ctx.emitHud();
}

export function clearDevEnemies(ctx: GameEngineContext): void {
  if (!ctx.dev.isDevMode) return;
  replaceSandboxTargets(ctx);
  ctx.projectiles = [];
  ctx.karmaBlasts = [];
  ctx.tornadoes = ctx.tornadoes.filter((tor) => !tor.owner);
  ctx.windWalls = ctx.windWalls.filter((wall) => !wall.owner);
  ctx.emitHud();
}

export function triggerDevUnitAttack(ctx: GameEngineContext): void {
  if (!ctx.dev.isDevMode || ctx.dev.selectedUnit === 'yone') return;
  if (isPlayableIonianAlly(ctx.dev.selectedUnit)) {
    tryCastAllyChampionSkill(ctx, 'Q');
    ctx.emitHud();
    return;
  }
  if (ctx.dev.selectedUnit === 'yasuo') {
    ctx.dev.animationOverride = 'auto';
    tryCastQ(ctx);
    ctx.emitHud();
    return;
  }
  if (ctx.dev.selectedUnit === 'zed') {
    castZedSkill(ctx, 'Q');
    ctx.emitHud();
    return;
  }

  if (ENEMY_TEMPLATES[ctx.dev.selectedUnit].botChampion) {
    startDevDuel(ctx, ctx.dev.selectedUnit);
    ctx.emitHud();
    return;
  }

  let targets = ctx.enemies.filter((e) => !e.dead && !e.isDummy && !e.devPracticeMinion && e.kind === ctx.dev.selectedUnit);
  if (targets.length === 0) {
    spawnDevEnemyAtFront(ctx, ctx.dev.selectedUnit);
    targets = ctx.enemies.filter((e) => !e.dead && !e.isDummy && !e.devPracticeMinion && e.kind === ctx.dev.selectedUnit);
  }

  const px = ctx.player.x + ctx.player.w / 2;
  for (const e of targets) {
    const ex = e.x + e.w / 2;
    e.facing = px >= ex ? 1 : -1;
    if (e.suspendedTimer > 0 || e.stunnedUntilLanding) continue;
    e.airborneTimer = 0;
    e.attackCooldown = 0;
    const strikeReach = e.isBoss ? 105 : 74;
    if ((e.attackType === 'melee' || e.attackType === 'leap') && Math.abs(px - ex) > strikeReach) {
      const dirToEnemy = ex >= px ? 1 : -1;
      e.x = px + dirToEnemy * (strikeReach - 14) - e.w / 2;
      e.facing = px >= e.x + e.w / 2 ? 1 : -1;
    }
    e.aiState = 'windup';
    e.aiTimer = Math.max(0.22, e.telegraphDuration);
  }
  ctx.emitHud();
}

export function triggerDevUnitAirborne(ctx: GameEngineContext): void {
  if (!ctx.dev.isDevMode) return;
  for (const e of ctx.enemies) {
    knockupEnemy(ctx, e);
  }
  ctx.emitHud();
}

export function setDevAnimation(ctx: GameEngineContext, anim: string): void {
  if (!ctx.dev.isDevMode || (anim !== 'auto' && !getDevAnimation(ctx.getChampion(),anim))) return;
  ctx.dev.animationOverride = anim;
  ctx.emitHud();
}

export function setDevConfig(
  ctx: GameEngineContext,
  opts: {
    level?: number;
    timeScale?: number;
    godMode?: boolean;
    noCooldown?: boolean;
    enemyAiActive?: boolean;
    regionId?: RegionId;
  }
): void {
  if (!ctx.dev.isDevMode) return;
  if (typeof opts.level === 'number' && Number.isFinite(opts.level)) {
    ctx.save.level = Math.max(1, Math.min(DEV_LEVEL_LIMIT, Math.floor(opts.level)));
    ctx.recalcPlayerStats(true);
    for(const enemy of ctx.enemies){
      if(enemy.bot && enemy.spawnIndex<0 && !enemy.dead){
        applyDevEnemyEquipment(ctx,enemy);
      }
      if(enemy.isDummy && enemy.dummyHealth){enemy.dummyHealth.hp=enemy.dummyHealth.maxHp=Math.max(500,ctx.player.maxHp);}
    }
  }
  if (typeof opts.timeScale === 'number') {
    ctx.dev.timeScale = opts.timeScale;
  }
  if (typeof opts.godMode === 'boolean') {
    ctx.dev.godMode = opts.godMode;
  }
  if (typeof opts.noCooldown === 'boolean') {
    ctx.dev.noCooldown = opts.noCooldown;
    if (ctx.dev.noCooldown) {
      ctx.player.cdQ = 0;
      ctx.player.cdW = 0;
      ctx.player.cdE = 0;
      ctx.player.cdR = 0;
    }
  }
  if (typeof opts.enemyAiActive === 'boolean') {
    ctx.dev.enemyAiActive = opts.enemyAiActive;
  }
  if (opts.regionId && opts.regionId !== ctx.save.currentRegion && !blockYoneSpiritTravel(ctx)) {
    const lock = getBossTravelLockReason(ctx);
    if (lock) ctx.showBanner(lock);
    else {
      ctx.loadRegion(opts.regionId, { x: 640, y: REGIONS[opts.regionId].groundY });
      replaceSandboxTargets(ctx, isChampionKind(ctx.dev.selectedUnit) ? undefined : ctx.dev.selectedUnit);
    }
  }
  ctx.emitHud();
}

export function setDevPanelOpen(ctx: GameEngineContext, open: boolean): void {
  if (!ctx.dev.isDevMode) return;
  ctx.dev.panelOpen = open;
  if (open) {
    ctx.duelStunnedUntilLanding = false;
    ctx.tornadoes = ctx.tornadoes.filter((tornado) => !tornado.owner);
    for (const enemy of ctx.enemies) {
      if (!enemy.bot) continue;
      enemy.bot.action = null;
      enemy.vx = 0;
    }
  }
}

export function resetDevPlayerState(ctx: GameEngineContext): void {
  ctx.rangedBasicTargetUid = undefined;
  if (!ctx.dev.isDevMode) return;
  ctx.dev.animationOverride = 'auto';
  ctx.recalcPlayerStats(true);
  resetPlayerCombatState(ctx);
  ctx.save.hpPotions=DEV_POTION_STOCK;
  ctx.save.manaPotions=ctx.player.resource?.kind==='mana'?DEV_POTION_STOCK:0;
  ctx.save.shopPurchased={...ctx.save.shopPurchased,hp:0,mp:0};
  ctx.save.shopPurchasedPrices={...ctx.save.shopPurchasedPrices,hp:{},mp:{}};
  ctx.projectiles = [];
  ctx.tornadoes = [];
  ctx.windWalls = [];
  ctx.karmaBlasts = [];
  ctx.hitstopTimer = 0;
  for (const enemy of ctx.enemies) {
    if ((enemy.spawnIndex ?? 0) >= 0 || !enemy.bot || enemy.dead) continue;
    const { champion, level, yasuoPolicy, yonePolicy } = enemy.bot;
    enemy.bot = { ...createChampionBot(champion, level), yasuoPolicy, yonePolicy };
    applyDevEnemyEquipment(ctx,enemy);
    enemy.airborneTimer = enemy.suspendedTimer = enemy.stunTimer = 0;
    enemy.stunnedUntilLanding = false;
    enemy.knockedUpAt = -Infinity;
    enemy.devDrop = undefined;
    cancelBotPlatformRoute(enemy);
    enemy.vx = enemy.vy = 0;
    enemy.ireliaMarkTimer = enemy.markedByETimer = enemy.hitFlashTimer = 0;
    enemy.shenTauntedUntil=enemy.shenTauntMaxDuration=undefined;
    enemy.attackCooldown = enemy.aiTimer = 0;
    enemy.aiState = 'patrol';
    enemy.botEngaged = enemy.bossEngaged = false;
  }
  ctx.dev.damageLogs = [];
  ctx.dev.lastDamageDealt = 0;
  ctx.dev.totalDamageDealt = 0;
  ctx.dev.lastDamageTaken = 0;
  ctx.dev.totalDamageTaken = 0;
  ctx.emitHud();
}

export function clearDevLogs(ctx: GameEngineContext): void {
  ctx.dev.damageLogs = [];
  ctx.dev.lastDamageDealt = 0;
  ctx.dev.totalDamageDealt = 0;
  ctx.dev.lastDamageTaken = 0;
  ctx.dev.totalDamageTaken = 0;
  ctx.emitHud();
}
