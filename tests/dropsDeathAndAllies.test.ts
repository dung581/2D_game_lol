import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { damagePlayer } from '../src/game/systems/combat';
import { getNearbyInteraction, handleEnemyDeath, respawnInVillage } from '../src/game/systems/quests';
import { updateDrops, updateProjectiles } from '../src/game/systems/projectiles';
import { beginAtakhanAttack, selectAtakhanTarget, updateAtakhanCombat } from '../src/game/systems/atakhanCombat';
import { createBridgeAllies, updateBridgeEncounter } from '../src/game/systems/bridgeEncounter';
import { resolveHomingTarget } from '../src/game/systems/homingProjectile';
import { spawnEnemyFromTemplate } from '../src/game/systems/enemies';
import { REGIONS } from '../src/game/worldData';
import { deathGoldPercent, sanitizeDeathGoldPouch } from '../src/game/systems/deathGold';

function withEngine(run: (engine: any, state: any) => void) {
  const windowBefore = globalThis.window;
  const imageBefore = globalThis.Image;
  const muted = soundFX.isMuted();
  const noop = () => {};
  Object.assign(globalThis, {
    window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop },
    Image: class {},
  });
  soundFX.setMuted(true);
  const engine: any = new YasuoGameEngine(
    { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) } as any,
    { onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop },
  );
  try {
    engine.startNewGame();
    run(engine, engine.state);
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: windowBefore, Image: imageBefore });
  }
}

test('ravine ledge drops land on the enemy ledge instead of teleporting up to groundY', () => {
  withEngine((_engine, state) => {
    const enemy = state.enemies.find((e: any) => e.y + e.h === 1042);
    assert.ok(enemy, 'expected enemy standing on 1042 ledge');
    const ledge = REGIONS.wasteland_prologue.platforms.find((p) => p.y === 1042)!;

    // Move player far away so drops are not picked up automatically.
    state.player.x = 20;
    state.player.y = 1120 - state.player.h;
    state.drops = [];

    handleEnemyDeath(state, enemy);
    assert.ok(state.drops.length > 0);
    for (let i = 0; i < 240; i++) updateDrops(state, 1 / 60);

    for (const drop of state.drops) {
      assert.equal(drop.y, 1042 - 10, `drop should rest on 1042 ledge, got ${drop.y}`);
      assert.ok(drop.x >= ledge.x + 14 && drop.x <= ledge.x + ledge.w - 14, `drop x ${drop.x} should stay on ledge`);
      assert.equal(drop.vy, 0);
    }
  });
});

test('elevated one-way platform drops rest on that platform instead of falling through to groundY', () => {
  withEngine((engine, state) => {
    engine.loadRegion('ionia_forest');
    const plat = REGIONS.ionia_forest.platforms.find((p) => p.y < REGIONS.ionia_forest.groundY)!;
    state.player.x = 20;
    state.player.y = REGIONS.ionia_forest.groundY - state.player.h;
    state.drops = [];

    spawnEnemyFromTemplate(state, -1, 'spirit_wisp', plat.x + plat.w / 2, plat.y, plat.x, plat.x + plat.w);
    const enemy = state.enemies.at(-1)!;
    handleEnemyDeath(state, enemy);
    assert.ok(state.drops.length > 0);
    for (let i = 0; i < 240; i++) updateDrops(state, 1 / 60);

    for (const drop of state.drops) {
      assert.equal(drop.y, plat.y - 10, `drop should rest on platform y=${plat.y}, got ${drop.y}`);
    }
  });
});

test('player death and respawn clear active skill/item states while keeping inventory', () => {
  withEngine((_engine, state) => {
    const p = state.player;
    state.save.gold = 250;
    state.save.hpPotions = 2;
    state.save.ioniaGear = { doranBlade: true };

    p.cdQ = 2;
    p.cdW = 6;
    p.cdE = 1;
    p.cdR = 25;
    p.passiveCd = 10;
    p.qStacks = 2;
    p.qStackTimer = 5;
    p.armorPenTimer = 8;
    p.hpPotionCooldown = 1;
    p.hpPotionRegenTimer = 4;
    p.hpPotionRegenMaxDuration = 6;
    p.hpPotionRegenTickTimer = 0.7;
    state.yone.shield = 50;
    state.yone.shieldTimer = 1;
    state.yone.action = { kind: 'q1', elapsed: 0, hit: false };
    state.tornadoes.push({ x: p.x, y: p.y, vx: 300, radius: 28, life: 1, damage: 20, hitIds: new Set(), rotation: 0 });
    state.windWalls.push({ x: p.x + 40, y: p.y, w: 20, h: 90, facing: 1, life: 3, maxLife: 3.75 });
    state.projectiles.push({
      x: p.x, y: p.y, vx: 100, vy: 0, radius: 6, damage: 10,
      color: '#fff', glowColor: '#fff', fromPlayer: true, life: 1, style: 'orb',
    });

    p.invulnTimer = 0;
    p.passiveCd = 99;
    state.yone.shield = 0;
    state.yone.shieldTimer = 0;
    damagePlayer(state, 9999, 'skill', 'Boss', 'execute');
    assert.equal(p.hp, 0);
    assert.equal(p.cdQ, 0);
    assert.equal(p.cdW, 0);
    assert.equal(p.cdE, 0);
    assert.equal(p.cdR, 0);
    assert.equal(p.passiveCd, 0);
    assert.equal(p.qStacks, 0);
    assert.equal(p.armorPenTimer, 0);
    assert.equal(p.hpPotionCooldown, 0);
    assert.equal(p.hpPotionRegenTimer, 0);
    assert.equal(p.hpPotionRegenMaxDuration, 0);
    assert.equal(p.hpPotionRegenTickTimer, 0);
    assert.equal(state.yone.shield, 0);
    assert.equal(state.yone.action, null);
    assert.equal(state.tornadoes.length, 0);
    assert.equal(state.windWalls.length, 0);
    assert.equal(state.projectiles.length, 0);

    // Owned inventory must stay intact after respawn.
    p.armorPenTimer = 5;
    respawnInVillage(state, () => {});
    assert.equal(p.armorPenTimer, 0);
    assert.equal(state.save.gold, 250);
    assert.equal(state.save.hpPotions, 2);
    assert.equal(state.save.ioniaGear.doranBlade, true);
  });
});

test('Atakhan prioritizes nearest unit (player or supporting ally), damages allies, and defeated allies stop assisting', () => {
  withEngine((engine, state) => {
    engine.loadRegion('ionia_bridge');
    const floor = REGIONS.ionia_bridge.groundY;
    state.save.level = 3;
    state.enemies = [];
    spawnEnemyFromTemplate(state, -1, 'boss_azakana', 1800, floor, 1200, 2200);
    const atakhan = state.enemies[0];
    atakhan.bridgeSkirmish = true;
    atakhan.atk = 60;
    atakhan.onGround = true;
    atakhan.attackCooldown = 0;

    const allies = createBridgeAllies(1720, floor, state.time);
    // Allies keep their real positions after the intro; seed a melee-range formation.
    allies.irelia.x = 1725;
    allies.shen.x = 1600;
    allies.karma.x = 1490;
    // Force run-in completed
    state.bridgeAssist = {
      enemy: atakhan,
      startAt: state.time - 10,
      ireliaAt: -Infinity,
      shenAt: -Infinity,
      karmaAt: -Infinity,
      nextKarmaAt: state.time + 0.1,
      slowUntil: 0,
      nextIreliaAt: state.time + 0.1,
      nextShenAt: state.time + 0.1,
      guardUntil: 0,
      guardHp: 0,
      contributed: false,
      opened: true,
      introX: 1720,
      allies,
    };
    updateBridgeEncounter(state, 0.016);

    // Player far away; Irelia (introX - 77 = 1643) is closest to Atakhan (1800)
    state.player.x = 1350;
    state.player.y = floor - state.player.h;
    state.player.hp = state.player.maxHp = 500;
    const target1 = selectAtakhanTarget(state, atakhan);
    assert.equal(target1?.kind, 'ally');
    assert.equal(target1?.allyId, 'irelia');

    // Cleave aimed at Irelia damages Irelia and leaves distant player untouched.
    const ireliaHpBefore = allies.irelia.hp;
    beginAtakhanAttack(state, atakhan, 'cleave', target1!);
    updateAtakhanCombat(state, atakhan, 0.75);
    assert.ok(allies.irelia.hp < ireliaHpBefore, 'Irelia should take damage from Atakhan cleave');
    assert.equal(state.player.hp, 500);

    // Moving player closer than Irelia switches priority to player.
    state.player.x = atakhan.x - 40;
    const target2 = selectAtakhanTarget(state, atakhan);
    assert.equal(target2?.kind, 'player');

    // Enemy projectile hits living ally and resolves homing target properly.
    const karmaHpBefore = allies.karma.hp;
    const homingPoint = resolveHomingTarget(
      { kind: 'ally', id: 'karma' },
      state.player,
      state.enemies,
      { karma: { x: allies.karma.x - allies.karma.w / 2, y: allies.karma.y, w: allies.karma.w, h: allies.karma.h, hp: allies.karma.hp } },
    );
    assert.ok(homingPoint);
    state.projectiles.push({
      x: allies.karma.x,
      y: allies.karma.y + 30,
      vx: 0,
      vy: 0,
      radius: 10,
      damage: 45,
      color: '#fb7185',
      glowColor: '#be123c',
      fromPlayer: false,
      life: 1,
      style: 'orb',
      sourceName: atakhan.name,
    });
    updateProjectiles(state, 0.016);
    assert.equal(allies.karma.hp, karmaHpBefore - 45);

    // Defeated allies no longer assist during bridge encounter ticks.
    allies.irelia.hp = 0;
    allies.irelia.defeated = true;
    allies.karma.hp = 0;
    allies.karma.defeated = true;
    allies.shen.hp = 0;
    allies.shen.defeated = true;
    const bossHpBefore = atakhan.hp;
    state.time += 10;
    state.player.x = 1720;
    updateBridgeEncounter(state, 0.016);
    assert.equal(atakhan.hp, bossHpBefore, 'defeated Irelia/Karma must not damage Atakhan');
    assert.equal(state.bridgeAssist.guardHp, 0, 'defeated Shen must not grant shield');
  });
});

test('living bridge allies keep fighting when Yasuo runs onto the bridge, and Atakhan chases Yasuo once all allies die', () => {
  withEngine((engine, state) => {
    engine.loadRegion('ionia_bridge');
    const floor = REGIONS.ionia_bridge.groundY;
    state.save.level = 3;
    state.enemies = [];
    spawnEnemyFromTemplate(state, -1, 'boss_azakana', 1800, floor, 1200, 2200);
    const atakhan = state.enemies[0];
    atakhan.bridgeSkirmish = true;
    atakhan.onGround = true;
    atakhan.attackCooldown = 0;

    const allies = createBridgeAllies(1720, floor, state.time);
    state.bridgeAssist = {
      enemy: atakhan,
      startAt: state.time - 10,
      ireliaAt: -Infinity,
      shenAt: -Infinity,
      karmaAt: -Infinity,
      nextKarmaAt: state.time,
      slowUntil: 0,
      nextIreliaAt: state.time,
      nextShenAt: state.time,
      guardUntil: 0,
      guardHp: 0,
      contributed: true,
      opened: true,
      introX: 1720,
      allies,
    };

    // Yasuo retreats far onto the west bridge (> 1200px away from Atakhan).
    state.player.x = 400;
    state.player.y = floor - state.player.h;
    state.player.hp = state.player.maxHp = 500;
    const bossX = atakhan.x + atakhan.w / 2;
    allies.irelia.x = bossX - 155;
    allies.shen.x = bossX - 260;
    allies.karma.x = bossX - 300;
    allies.irelia.hp=180;
    beginAtakhanAttack(state,atakhan,'cleave',{kind:'ally',allyId:'irelia',x:allies.irelia.x,y:allies.irelia.y+30,bottomY:floor,dist:155});
    const hpBeforeAssist = atakhan.hp;
    updateBridgeEncounter(state, 0.016);
    assert.ok((allies.irelia.barrier?.amount ?? 0) > 0, 'Shen protects a threatened ally rather than shielding far-away Yasuo');
    atakhan.atakhanAction=undefined;atakhan.aiState='recover';
    for(let i=0;i<80;i++){state.time+=.05;updateBridgeEncounter(state,.05);updateProjectiles(state,.05);}
    assert.ok(atakhan.hp < hpBeforeAssist, 'Allies land real attacks while Yasuo retreats');
    assert.ok(allies.irelia.brain && allies.shen.brain && allies.karma.brain, 'all allies use playable champion visual states');
    assert.equal(state.bridgeAssist.guardHp, 0, 'no global player shield in regular combat');

    // Kill all 3 allies; Atakhan must chase Yasuo even past the 560px leash.
    for (const id of ['irelia', 'shen', 'karma'] as const) {
      allies[id].hp = 0;
      allies[id].defeated = true;
    }
    const startX = atakhan.x;
    // The preceding isolated ally simulation intentionally did not tick the boss recovery.
    atakhan.aiState = 'chase';
    atakhan.aiTimer = 0;
    updateAtakhanCombat(state, atakhan, 0.05);
    assert.equal(atakhan.facing, -1);
    assert.ok(atakhan.vx < 0, `Atakhan should chase Yasuo across the bridge, got vx=${atakhan.vx}`);
    assert.ok(Math.hypot((state.player.x + state.player.w / 2) - (startX + atakhan.w / 2), 0) > 560);
  });
});

test('enemies, bosses, and living allies all depress the wind bridge beneath them', () => {
  withEngine((engine, state) => {
    engine.loadRegion('ionia_bridge');
    const deck = REGIONS.ionia_bridge.platforms.find((p) => p.style === 'bridge')!;
    const floor = deck.y;

    // Move player off the bridge onto the far west stone bank.
    state.player.x = 40;
    state.player.y = floor - state.player.h;
    state.player.onGround = true;

    state.enemies = [];
    spawnEnemyFromTemplate(state, -1, 'wasteland_stalker', 700, floor, 500, 900);
    spawnEnemyFromTemplate(state, -1, 'boss_azakana', 1200, floor, 1000, 1400);
    const mob = state.enemies[0];
    const boss = state.enemies[1];
    mob.onGround = true;
    boss.onGround = true;

    const allies = createBridgeAllies(1650, floor, state.time - 5);
    state.bridgeAssist = {
      enemy: boss,
      startAt: state.time - 5,
      ireliaAt: -Infinity,
      shenAt: -Infinity,
      karmaAt: -Infinity,
      nextKarmaAt: state.time + 10,
      slowUntil: 0,
      nextIreliaAt: state.time + 10,
      nextShenAt: state.time + 10,
      guardUntil: 0,
      guardHp: 0,
      contributed: false,
      opened: true,
      introX: 1650,
      allies,
    };

    for (let i = 0; i < 45; i++) engine.update(1 / 120);

    const { positions, step } = engine.windBridge;
    const dipAt = (x: number) => {
      const idx = (x - deck.x) / step;
      const left = Math.floor(idx);
      return positions[left] + (positions[left + 1] - positions[left]) * (idx - left);
    };

    const mobDip = dipAt(mob.x + mob.w / 2);
    const bossDip = dipAt(boss.x + boss.w / 2);
    const allyDip = dipAt(allies.shen.x);

    assert.ok(mobDip > 1.5, `enemy should dip bridge, got ${mobDip}`);
    assert.ok(bossDip > mobDip + 1.5, `boss should dip bridge heavier than mob (${bossDip} vs ${mobDip})`);
    assert.ok(allyDip > 1.5, `ally should dip bridge, got ${allyDip}`);
  });
});

test('Atakhan uses Yone-bot-like tornado dodge jump, rupture knockup, and buffed bridge stats', () => {
  withEngine((engine, state) => {
    engine.loadRegion('ionia_bridge');
    const floor = REGIONS.ionia_bridge.groundY;
    state.save.level = 3;
    state.save.bridgeWaveKills = [0, 1, 2, 3, 4, 5];
    state.enemies = [];
    state.bridgeAssist = undefined;
    state.player.x = 1425 + 480;
    state.player.y = floor - state.player.h;
    updateBridgeEncounter(state, 0.016);

    const atakhan = state.bridgeAssist.enemy;
    assert.ok(atakhan.atk >= 92, `bridge Atakhan ATK should be buffed, got ${atakhan.atk}`);
    assert.ok(atakhan.maxHp > 1500, `bridge Atakhan HP should be buffed, got ${atakhan.maxHp}`);
    assert.ok(state.bridgeAssist.allies.shen.maxHp >= 680);
    assert.ok(state.bridgeAssist.allies.irelia.maxHp >= 520);
    assert.ok(state.bridgeAssist.allies.karma.maxHp >= 440);

    // Open the fight, verify rupture knocks up player on direct hit.
    state.bridgeAssist.opened = true;
    state.bridgeAssist.guardUntil = 0;
    state.bridgeAssist.guardHp = 0;
    state.player.x = atakhan.x - 100;
    state.player.y = floor - state.player.h;
    state.player.hp = state.player.maxHp = 1000;
    state.player.passiveCd = 99;
    state.player.invulnTimer = 0;
    state.duelKnockup = 0;
    beginAtakhanAttack(state, atakhan, 'rupture');
    updateAtakhanCombat(state, atakhan, 1.06);
    assert.ok(state.duelKnockup > 0, 'direct rupture hit should knock up the player');

    // Reset action and verify dodge jump vs approaching player Q3 tornado.
    atakhan.atakhanAction = undefined;
    atakhan.aiState = 'patrol';
    atakhan.aiTimer = 0;
    atakhan.onGround = true;
    atakhan.atakhanDodgeCd = 0;
    state.tornadoes = [{
      x: atakhan.x - 100,
      y: atakhan.y + atakhan.h - 24,
      vx: 360,
      radius: 28,
      life: 1,
      damage: 40,
      hitIds: new Set(),
      rotation: 0,
    }];
    updateAtakhanCombat(state, atakhan, 0.016);
    assert.equal(atakhan.onGround, false, 'Atakhan should jump-dodge incoming tornado');
    assert.ok(atakhan.vy < -400);
  });
});

test('continuing from title after Story defeat uses the village checkpoint and preserves progress', () => {
  withEngine((engine, state) => {
    engine.loadRegion('ionia_village');
    engine.loadRegion('ionia_forest');
    state.save.gold = 850;
    state.save.hpPotions = 2;
    state.save.questIndex = 3;
    state.player.passiveCd = 99;
    damagePlayer(state, 9999, 'skill', 'Boss', 'execute');
    assert.equal(state.player.hp, 0);
    for (let i = 0; i < 20; i++) engine.update(0.05);
    assert.equal(state.gameState, 'GAME_OVER');
    engine.setGameState('TITLE_MENU');
    engine.startOrContinueGame();
    assert.equal(state.gameState, 'PLAYING');
    assert.equal(state.player.hp, state.player.maxHp);
    assert.equal(state.player.defeatTimer, 0);
    assert.equal(state.save.currentRegion, 'ionia_village');
    assert.equal(state.save.gold, 850);
    assert.equal(state.save.hpPotions, 2);
    assert.equal(state.save.questIndex, 3);
  });
});

test('title continue preserves a living Story player and respawns early defeats at the prologue', () => {
  withEngine((engine, state) => {
    state.player.hp = 123;
    state.player.x = 340;
    engine.setGameState('TITLE_MENU');
    engine.startOrContinueGame();
    assert.equal(state.player.hp, 123);
    assert.equal(state.player.x, 340);
    state.player.hp = 0;
    engine.setGameState('GAME_OVER');
    engine.setGameState('TITLE_MENU');
    engine.startOrContinueGame();
    assert.equal(state.player.hp, state.player.maxHp);
    assert.equal(state.save.currentRegion, 'wasteland_prologue');
    assert.equal(state.player.x, REGIONS.wasteland_prologue.spawnX);
  });
});

test('Karma healing upgrades do not grant extra stock; Dev caps stock at 99, Story remains unlimited', () => {
  withEngine((engine, state) => {
    engine.startDevMode();
    const karma = REGIONS.ionia_village.npcs.find(npc => npc.id === 'merchant_arelia')!;
    state.player.x = karma.x - state.player.w / 2;
    state.player.y = karma.y - state.player.h;
    assert.equal(engine.canOpenAreliaShop(), true);
    assert.equal(state.save.hpPotions, 99);

    state.save.gold = 100_000;
    assert.equal(engine.buyPotion('hp').ok,false);
    for (const previousTier of [9,14,19]) {
      state.save.hpPotionHealPercent = previousTier;
      assert.equal(engine.upgradeHpPotion().ok, true);
      assert.equal(state.save.hpPotions, 99);
      assert.equal(state.save.hpPotionHealPercent, previousTier + 1);
    }

    engine.setGameState('TITLE_MENU');
    engine.startOrContinueGame();
    assert.equal(state.dev.isDevMode, false);
    assert.equal(state.save.hpPotions, 0, 'Dev upgrades do not persist into Story');
    engine.loadRegion('ionia_village');
    state.save.firstPotionGranted = true;
    state.save.gold = 100_000;
    state.save.hpPotions = 99;
    for (const previousTier of [9,14,19]) {
      state.save.hpPotionHealPercent=previousTier;
      const count=state.save.hpPotions;
      assert.equal(engine.upgradeHpPotion().ok,true);
      assert.equal(state.save.hpPotions,count);
      assert.equal(engine.buyPotion('hp').ok,true);
      assert.equal(state.save.hpPotions,count+1);
    }
    state.save.gold=34;assert.equal(engine.buyPotion('hp').ok,false);
    assert.equal(state.save.hpPotions,102);
  });
});


test('Campaign allies chase a relocated Atakhan, use their skills in range, and stay on the deck', () => {
  withEngine((engine, state) => {
    engine.loadRegion('ionia_bridge');
    const region = REGIONS.ionia_bridge;
    const deck = region.platforms.find((platform) => platform.style === 'bridge')!;
    state.save.level = 3;
    state.enemies = [];
    spawnEnemyFromTemplate(state, -1, 'boss_azakana', 780, region.groundY, 250, 2000);
    const enemy = state.enemies[0];
    enemy.bridgeSkirmish = true;
    enemy.aiState = 'recover';
    const allies = createBridgeAllies(1720, region.groundY, state.time);
    Object.assign(allies.irelia, { x: 1670 });
    Object.assign(allies.shen, { x: 1600 });
    Object.assign(allies.karma, { x: 1490 });
    state.bridgeAssist = {
      enemy, startAt: -10, introX: 1720, allies, opened: true, contributed: true,
      ireliaAt: -Infinity, shenAt: -Infinity, karmaAt: -Infinity,
      nextIreliaAt: 0, nextKarmaAt: 0, nextShenAt: 0, slowUntil: 0, guardUntil: 0, guardHp: 0,
    };
    state.player.x = 600;
    const before = enemy.hp;
    updateBridgeEncounter(state, .05);
    assert.equal(enemy.hp, before, 'no unlimited-range skill damage');
    for (const ally of Object.values(allies)) assert.equal(ally.facing, -1);
    const lines = new Set<string>();
    for (let i = 0; i < 120; i++) {
      state.time += .05;
      updateBridgeEncounter(state, .05);
      updateProjectiles(state,.05);
      state.floatingTexts.forEach((line: any) => lines.add(line.text));
    }
    assert.ok(enemy.hp < before);
    for (const skill of ['IRELIA · E', 'IRELIA · Q', 'SHEN · E', 'KARMA · Q']) {
      assert.ok([...lines].some(line => line.startsWith(skill)), skill);
    }
    assert.ok(allies.irelia.x < 1050 && allies.shen.x < 1080 && allies.karma.x < 1240);
    const fight = state.bridgeAssist;
    fight.contributed = false;
    enemy.hp = 198;
    for(let i=0;i<200;i++){state.time+=.05;updateBridgeEncounter(state,.05);updateProjectiles(state,.05);}
    assert.equal(enemy.hp, 195, 'allies cannot bypass the required first Yasuo strike');
    fight.contributed = true;
    enemy.hp = 104;
    for(let i=0;i<200;i++){state.time+=.05;updateBridgeEncounter(state,.05);updateProjectiles(state,.05);}
    assert.equal(enemy.hp, 101, 'allies never trigger the final retreat');
    assert.equal(enemy.dead, false);
    enemy.x = 0;
    for (let i = 0; i < 120; i++) {
      state.time += .05;
      updateBridgeEncounter(state, .05);
    }
    for (const ally of Object.values(allies)) {
      assert.ok(ally.x >= deck.x + ally.w / 2 && ally.x <= deck.x + deck.w - ally.w / 2);
      assert.equal(ally.y + ally.h, region.groundY);
    }
  });
});

test('dying in Đèo Gió resets the attempt, preserves progression, and never pays the intro quest twice', () => {
  for (const cause of ['fall', 'combat']) withEngine((engine, state) => {
    engine.startNewGame();
    const region = REGIONS.wasteland_prologue;
    const killFirst = (count: number) => {
      for (const enemy of state.enemies.filter((e: { attackType: string }) => e.attackType === 'melee').slice(0, count)) {
        handleEnemyDeath(state, enemy);
      }
    };
    const fullQuest = cause === 'combat';
    killFirst(fullQuest ? 3 : 2);
    assert.equal(state.save.questIndex, fullQuest ? 1 : 0);
    assert.equal(state.save.questKills, fullQuest ? 0 : 2);
    const { level, exp, expToNext, gold, totalKills } = state.save;
    state.player.x = 1370;
    if (cause === 'fall') {
      state.player.y = region.height + 32;
      engine.update(0.05);
    } else {
      damagePlayer(state, 9999, 'skill', 'Quái', 'execute');
      for (let i = 0; i < 20; i++) engine.update(0.05);
    }
    assert.equal(state.gameState, 'GAME_OVER', cause);
    assert.equal(state.save.questIndex, 0);
    assert.equal(state.save.questKills, 0);

    engine.respawnInVillage();
    assert.equal(state.gameState, 'PLAYING');
    assert.equal(state.save.currentRegion, region.id);
    assert.equal(state.player.x, region.spawnX);
    assert.equal(state.player.y + state.player.h, region.spawnY);
    assert.equal(state.player.hp, state.player.maxHp);
    assert.equal(state.save.level, level);
    assert.equal(state.save.exp, exp);
    assert.equal(state.save.expToNext, expToNext);
    const lostGold = Math.floor(gold * deathGoldPercent(level) / 100);
    assert.equal(state.save.gold, gold - lostGold);
    assert.equal(state.save.deathGoldPouch.amount, lostGold);
    assert.equal(state.save.totalKills, totalKills);
    assert.equal(state.respawnTimers.length, 0);
    assert.equal(state.drops.length, 0);
    assert.equal(state.enemies.filter((enemy: { dead: boolean }) => !enemy.dead).length, region.spawns.length);
    assert.ok(state.enemies.every((enemy: { hp: number; maxHp: number }) => enemy.hp === enemy.maxHp));

    killFirst(3);
    assert.equal(state.save.questIndex, 1);
    assert.equal(state.save.gold, gold - lostGold + (fullQuest ? 0 : 90));
  });
});

test('death gold scales from 20 to 30 percent and caps after level 26', () => {
  assert.deepEqual([1,5,6,10,11,16,21,25,26,80].map(deathGoldPercent),[20,20,22,22,24,26,28,28,30,30]);
});

test('only the latest death pouch remains; it survives travel and can be collected exactly once', () => {
  withEngine((engine, state) => {
    const p = state.player;
    state.save.level = 11; state.save.gold = 500;
    const die = (center: number) => {
      const floor = REGIONS.ionia_village.groundY;
      Object.assign(p,{x:center-p.w/2,y:floor-p.h,onGround:true,hp:0});
      for (let i=0;i<70;i++) engine.update(1/60);
      assert.equal(state.gameState,'GAME_OVER');
    };
    engine.loadRegion('ionia_village');
    die(660);
    assert.equal(state.save.gold,380);
    assert.equal(state.save.deathGoldPouch.amount,120);
    engine.respawnInVillage();
    die(920);
    assert.equal(state.save.gold,289);
    assert.deepEqual(state.save.deathGoldPouch,{regionId:'ionia_village',x:920,y:REGIONS.ionia_village.groundY,amount:91});
    assert.deepEqual(sanitizeDeathGoldPouch(JSON.parse(JSON.stringify(state.save.deathGoldPouch))),state.save.deathGoldPouch);
    assert.equal(sanitizeDeathGoldPouch({...state.save.deathGoldPouch,y:20}),undefined);
    engine.respawnInVillage();
    engine.loadRegion('ionia_forest');
    engine.loadRegion('ionia_village');
    const standAt = (center: number) => Object.assign(p,{x:center-p.w/2,y:REGIONS.ionia_village.groundY-p.h,onGround:true});
    standAt(660);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.gold,289,'old pouch is permanently forfeited');
    standAt(920);
    assert.match(getNearbyInteraction(state).prompt!,/Nhặt lại 91 vàng/);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.gold,380);
    assert.equal(state.save.deathGoldPouch,undefined);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.gold,380,'cannot redeem the same pouch twice');
  });
});

test('falling leaves the pouch on the last safe ledge; Dev defeat does not touch gold', () => {
  withEngine((engine, state) => {
    const p = state.player, region = REGIONS.wasteland_prologue;
    state.save.gold = 250;
    Object.assign(p,{x:660-p.w/2,y:928-p.h,onGround:true});
    engine.update(1/60);
    Object.assign(p,{x:540,y:region.height+25,onGround:false});
    engine.update(1/60);
    assert.equal(state.gameState,'GAME_OVER');
    assert.deepEqual(state.save.deathGoldPouch,{regionId:region.id,x:660,y:928,amount:50});
    engine.respawnInVillage();
    engine.startDevMode();
    const gold = state.save.gold;
    p.hp = 0;
    for(let i=0;i<70;i++) engine.update(1/60);
    assert.equal(state.save.gold,gold);
    assert.equal(state.save.deathGoldPouch,undefined);
  });
});
