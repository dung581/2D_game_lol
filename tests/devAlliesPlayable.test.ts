import { getLastBreathTargets } from "../src/game/champions/yasuo";
import { tryCastYoneSkill, updateYoneCombat } from "../src/game/champions/yoneCombat";
import { updatePlayerPhysics } from '../src/game/systems/physics';
import { REGIONS } from '../src/game/worldData';
import { DevPanel } from '../src/components/DevPanel';
import { GameModals } from '../src/components/GameModals';
import { TitleScreen } from '../src/components/TitleScreen';
import { readFileSync } from 'node:fs';
import { createElement, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameHud } from '../src/components/GameHud';
import { CHAMPION_PASSIVES, KARMA_ICONS, SHEN_ICONS, CHAMPION_STAT_ICONS } from '../src/game/worldData';
import { createBridgeAllies, damageBridgeAlly } from '../src/game/systems/bridgeEncounter';
import { KARMA_ATTACK_FRAMES, resolveKarmaPose } from '../src/game/systems/ioniaAlliesRenderer';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { damageEnemy, damagePlayer, knockupEnemy } from '../src/game/systems/combat';
import { updateProjectiles, updateTornadoes } from '../src/game/systems/projectiles';
import { selectDevUnit, startDevMode } from '../src/game/systems/devSandbox';
import { ALLY_CHAMPION_SKILLS, createInitialAllyChampionState, tryBasicAttackAllyChampion, tryCastAllyChampionSkill, updateAllyChampionCombat } from '../src/game/champions/ioniaAlliesCombat';
import { executeEnemyAttack, spawnEnemyFromTemplate, updateEnemies } from '../src/game/systems/enemies';
import { selectRangedBasicTarget } from '../src/game/systems/rangedBasicTarget';
import { buildHudSnapshot } from '../src/game/systems/hudSnapshot';
import { updateIonianBot } from '../src/game/champions/ionianBot';

function withDevEngine(run: (engine: any, state: any) => void) {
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
    startDevMode(engine.state);
    engine.state.dev.noCooldown = false;
    run(engine, engine.state);
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: windowBefore, Image: imageBefore });
  }
}

test('Dev Mode switches cleanly between Karma, Shen, and Irelia with proper HUD state', () => {
  withDevEngine((_engine, state) => {
    for (const champ of ['karma', 'shen', 'irelia'] as const) {
      selectDevUnit(state, champ);
      const hud = buildHudSnapshot(state);
      assert.equal(state.getChampion(), champ);
      assert.equal(hud.champion, champ);
      assert.equal(hud.devSelectedUnit, champ);
      assert.ok(state.enemies.filter((e: any) => !e.dead).length >= 1);
      assert.ok(hud.maxCdQ > 0 && hud.maxCdW > 0 && hud.maxCdE > 0 && hud.maxCdR > 0);
    }

    // Switching back to Yasuo resets ally champion state
    selectDevUnit(state, 'karma');
    tryCastAllyChampionSkill(state, 'R');
    assert.equal(state.allyChampion.karmaMantra, true);
    selectDevUnit(state, 'yasuo');
    assert.equal(state.allyChampion.karmaMantra, false);
    assert.equal(state.getChampion(), 'yasuo');
  });
});

test('Karma kit: ranged basic bolt, R Mantra empowers Q splash, W delayed stuns, and E self-shield', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    state.enemies = [];
    selectDevUnit(state, 'karma');
    const dummy = state.enemies[0];
    dummy.x = state.player.x + 150;
    dummy.y = state.player.y;
    state.player.facing = 1;

    // Basic bolt hits dummy
    const beforeDealt = state.dev.totalDamageDealt;
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles.filter((p: any) => p.fromPlayer).length, 1);
    for (let i = 0; i < 30; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > beforeDealt);

    // R -> Q Mantra explosion
    tryCastAllyChampionSkill(state, 'R');
    assert.equal(state.allyChampion.karmaMantra, true);
    const beforeQ = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.allyChampion.karmaMantra, false);
    const orb = state.projectiles.find((p: any) => p.fromPlayer);
    assert.ok(orb && orb.splashRadius >= 120);
    for (let i = 0; i < 30; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > beforeQ);

    // R -> W delayed root
    state.player.hp = Math.floor(state.player.maxHp * 0.5);
    const hpBeforeW = state.player.hp;
    state.player.cdR = 0;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.player.hp, hpBeforeW);
    assert.equal(dummy.stunTimer ?? 0, 0, 'Mantra W does not stun instantly');
    updateAllyChampionCombat(state, 0.75);
    assert.equal(dummy.stunTimer, 1.5, 'Targets still tethered are stunned');

    // Normal E is strictly a self shield.
    tryCastAllyChampionSkill(state, 'E');
    assert.equal(state.yone.shield, Math.round(state.player.maxHp * .10));
    assert.equal(state.yone.shieldTimer, 2.25);
    assert.equal(state.allyChampion.moveBoostTimer, 0);
    assert.equal(state.player.hp, hpBeforeW);
  });
});

test('Shen kit: Q empowers basics, W dome blocks projectiles and basic attacks, E dashes, R shields+AoE', () => {
  withDevEngine((_engine, state) => {
    state.enemies = [];
    selectDevUnit(state, 'shen');
    const dummy = state.enemies[0];
    assert.equal(dummy.isDummy, true);
    dummy.x = state.player.x + 56;
    dummy.y = state.player.y;
    state.player.facing = 1;

    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.allyChampion.shenEmpowerStacks, 3);
    tryBasicAttackAllyChampion(state);
    assert.equal(state.allyChampion.shenEmpowerStacks, 2);

    // W dome blocks basic melee damage and enemy projectiles
    tryCastAllyChampionSkill(state, 'W');
    assert.ok(state.allyChampion.shenDomeTimer > 0);
    const blocked = damagePlayer(state, 100, 'basic', 'Test');
    assert.equal(blocked, 0);

    state.projectiles.push({
      x: state.player.x + 40,
      y: state.player.y + 30,
      vx: -200,
      vy: 0,
      radius: 8,
      damage: 80,
      color: '#f87171',
      glowColor: '#ef4444',
      fromPlayer: false,
      life: 1,
      style: 'arrow',
    });
    updateProjectiles(state, 1 / 60);
    assert.equal(state.projectiles.length, 0, 'Shen W dome should destroy incoming enemy projectile');

    // E shadow dash knockup
    dummy.x = state.player.x + 28;
    tryCastAllyChampionSkill(state, 'E');
    assert.ok(state.player.dashingTimer > 0);
    updateAllyChampionCombat(state, 1 / 60);
    assert.ok(dummy.airborneTimer > 0);

    // R shield + AoE
    state.yone.shield = 0;
    tryCastAllyChampionSkill(state, 'R');
    assert.ok(state.yone.shield >= Math.round(state.player.maxHp * 0.32));
  });
});

test('Irelia kit: E marks target, Q resets CD on marked enemy and heals, R fires 5 piercing marking blades', () => {
  withDevEngine((_engine, state) => {
    state.enemies = [];
    selectDevUnit(state, 'irelia');
    const dummy = state.enemies[0];
    assert.equal(dummy.isDummy, true);
    dummy.x = state.player.x + 150;
    dummy.y = state.player.y;
    state.player.facing = 1;

    tryCastAllyChampionSkill(state, 'E');
    assert.ok(dummy.markedByETimer > 0, 'Irelia E should mark enemy');
    assert.ok(dummy.suspendedTimer > 0, 'Irelia E should suspend enemy');

    state.player.hp = Math.floor(state.player.maxHp * 0.6);
    const hpBeforeQ = state.player.hp;
    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.player.cdQ, 0, 'Irelia Q should reset CD when hitting marked target');
    assert.ok(state.player.hp > hpBeforeQ, 'Irelia Q should heal on hit');

    // R fires 5 piercing blades that mark enemies
    state.projectiles = [];
    dummy.markedByETimer = 0;
    dummy.x = state.player.x + 120;
    tryCastAllyChampionSkill(state, 'R');
    assert.equal(state.projectiles.length, 5);
    assert.ok(state.projectiles.every((p: any) => p.piercing && p.markOnHit));
    for (let i = 0; i < 20; i++) updateProjectiles(state, 1 / 60);
    assert.ok(dummy.markedByETimer > 0, 'Irelia R blades should mark enemy on hit');
  });
});

test('Karma exposes all 6 transparent spritesheets with valid non-empty crop frames', async () => {
  const { KARMA_FRAMES, KARMA_SHEETS, getKarmaFrameIndex, getKarmaJumpProgressFromVy } = await import('../src/game/systems/ioniaAlliesRenderer');
  const expectedCounts = { idle: 6, move: 6, jump: 6, attack: 6, skill: 6, hit: 6 } as const;
  assert.equal(KARMA_SHEETS.idle.src, '/assets/aistudio/karma_idle_spritesheet_transparent_00ab8da4.png');
  assert.equal(KARMA_SHEETS.attack.src, '/assets/aistudio/karma_attack_spritesheet_transparent_4bb017da.png');
  assert.equal(KARMA_SHEETS.skill.src, '/assets/aistudio/karma_skill_spritesheet_transparent_5ab1dbeb.png');
  assert.equal(KARMA_SHEETS.hit.src, '/assets/aistudio/karma_hit_spritesheet_transparent_cabf2e9b.png');
  for (const kind of ['idle', 'move', 'jump', 'attack', 'skill', 'hit'] as const) {
    assert.ok(KARMA_SHEETS[kind].src.startsWith('/assets/aistudio/karma_'));
    const frames = KARMA_FRAMES[kind];
    assert.equal(frames.length, expectedCounts[kind], `expected ${expectedCounts[kind]} frames for karma ${kind}`);
    for (const f of frames) {
      assert.ok(f.sw > 180 && f.footY > 360 && f.anchorX > 60 && f.anchorX < f.sw);
    }
    assert.equal(getKarmaFrameIndex(kind, 0, 0), 0);
    assert.equal(getKarmaFrameIndex(kind, 0, 0.99), expectedCounts[kind] - 1);
    assert.ok(getKarmaFrameIndex(kind, 0.5) >= 0 && getKarmaFrameIndex(kind, 0.5) < expectedCounts[kind]);
  }
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(-500)), 1);
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(0)), 2);
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(240)), 3);
  assert.equal(getKarmaFrameIndex('jump', 0, getKarmaJumpProgressFromVy(500)), 4);
});

test('Karma preview and basic use the same target; moving target is hit without swapping to a blocker', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 210;
    target.y = state.player.y;
    state.player.facing = 1;
    const other = { ...target, uid: target.uid + 1, x: state.player.x + 510 };
    state.enemies = [other, target];
    assert.equal(selectRangedBasicTarget('karma', state.player, state.enemies), target);
    tryBasicAttackAllyChampion(state);
    assert.deepEqual(state.projectiles[0].homing.target, { kind: 'enemy', uid: target.uid });
    other.x = state.player.x + 60;
    target.y -= 58;
    const initialVy = state.projectiles[0].vy;
    updateProjectiles(state, 1 / 60);
    assert.ok(state.projectiles[0].vy < initialVy);
    const hp = other.hp;
    const dummyHp = other.dummyHealth?.hp;
    // Copies of the test dummy must not share damage state.
    if (other.dummyHealth) other.dummyHealth = { ...other.dummyHealth };
    for (let i = 0; i < 36; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > 0);
    assert.equal(other.hp, hp);
    assert.equal(other.dummyHealth?.hp, dummyHp);

    state.player.basicAttackCooldown = 0;
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles[0].homing.target.uid, other.uid);
    other.dead = true;
    updateProjectiles(state, 1 / 60);
    assert.equal(state.projectiles.length, 0, 'A locked shot disappears if its target dies');
  });
});

test('Karma automatically targets behind her, but does not fire with no target in range', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    state.player.facing = 1;
    const target = state.enemies[0];
    target.x = state.player.x - 180;
    target.y = state.player.y;
    assert.equal(selectRangedBasicTarget('karma', state.player, state.enemies), target);
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles[0].homing.target.uid, target.uid);
    assert.ok(state.projectiles[0].vx < 0);
    state.projectiles = [];
    state.player.basicAttackCooldown = 0;
    target.x = state.player.x + 800;
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles.length, 0);
  });
});

test('Azir default volley tracks the player and is still blocked by Wind Wall', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'yasuo');
    state.projectiles.length = 0;
    spawnEnemyFromTemplate(state, -1, 'boss_azir', state.player.x + 190, state.player.y + state.player.h, 58, 1000);
    const azir = state.enemies.find((enemy: any) => enemy.kind === 'boss_azir');
    azir.facing = -1;
    executeEnemyAttack(state, azir);
    assert.equal(state.projectiles.length, 3);
    assert.ok(state.projectiles.every((shot: any) => shot.homing?.target.kind === 'player'));
    const x = state.projectiles[0].x;
    state.windWalls.push({ x: x - 32, y: state.player.y - 150, w: 36, h: 350, life: 2 });
    updateProjectiles(state, 1 / 60);
    assert.equal(state.projectiles.length, 0);
  });
});

test('Backquote cycles Karma targets, ignores repeat, and the selected target wins over distance', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    state.dev.panelOpen = false;
    const a = state.enemies[0];
    a.x = state.player.x + 110;
    a.y = state.player.y;
    const b = { ...a, uid: a.uid + 1, x: state.player.x - 190 };
    const c = { ...a, uid: a.uid + 2, x: state.player.x + 280 };
    state.enemies = [c, b, a];
    const tab = (repeat = false) => {
      let prevented = false;
      engine.handleKeyDown({ code: 'Backquote', repeat, preventDefault: () => { prevented = true; } });
      assert.equal(prevented, true);
    };
    tab();
    assert.equal(state.rangedBasicTargetUid, b.uid);
    tab(true);
    assert.equal(state.rangedBasicTargetUid, b.uid);
    tryBasicAttackAllyChampion(state);
    const shot = state.projectiles[0];
    assert.equal(shot.homing.target.uid, b.uid);
    tab();
    assert.equal(state.rangedBasicTargetUid, c.uid);
    tab();
    assert.equal(state.rangedBasicTargetUid, a.uid);
    assert.equal(shot.homing.target.uid, b.uid, 'Changing the target must not redirect a shot already fired');
    a.dead = true;
    assert.equal(selectRangedBasicTarget('karma', state.player, state.enemies, a.uid), b);
  });
});

test('Karma Q homes and W tethers then stuns the locked target; empty casts keep Mantra', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const a = state.enemies[0];
    a.x = state.player.x + 100;
    a.y = state.player.y;
    const b = { ...a, uid: a.uid + 1, x: state.player.x - 210 };
    state.enemies = [a, b];
    state.rangedBasicTargetUid = b.uid;
    state.player.facing = 1;
    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.projectiles[0].homing.target.uid, b.uid);
    assert.ok(state.projectiles[0].vx < 0);
    assert.ok(state.projectiles[0].splashRadius > 0);
    state.player.facing = 1;
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.allyChampion.karmaWTether.uid, b.uid);
    assert.equal(b.stunTimer ?? 0, 0);
    updateAllyChampionCombat(state, 1.74);
    assert.equal(b.stunTimer ?? 0, 0, 'stun does not trigger before the full link duration');
    updateAllyChampionCombat(state, 0.01);
    assert.equal(b.stunTimer, .75);
    assert.equal(a.stunTimer ?? 0, 0);
    assert.equal(state.allyChampion.karmaWTether, null);

    state.enemies = [];
    state.player.cdQ = state.player.cdW = 0;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'Q');
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.allyChampion.karmaMantra, true);
    assert.equal(state.player.cdQ, 0);
    assert.equal(state.player.cdW, 0);
  });
});


test('Karma casts render clean poses rather than the blast embedded in the skill sheet', () => {
  assert.equal(resolveKarmaPose('skill', 0), 'skill');
  assert.equal(resolveKarmaPose('skill', 5), 'skill');
  for (let i = 1; i <= 4; i++) assert.equal(resolveKarmaPose('skill', i), 'attack');
  assert.equal(resolveKarmaPose('attack', 3), 'attack');
  assert.ok(KARMA_ATTACK_FRAMES[2].sw < 320 && KARMA_ATTACK_FRAMES[3].sw < 320);
});

test('Karma Tụ Hỏa refunds 0.75s once for normal Q splash and once for normal W', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 160;
    target.y = state.player.y;
    const nearby = {
      ...target, uid: target.uid + 1, x: target.x + 12, dummyHealth: { ...target.dummyHealth },
    };
    state.enemies = [target, nearby];
    state.player.cdR = 10;
    const before = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'Q');
    assert.equal(state.player.cdR, 10, 'Q does not refund on cast');
    for (let i = 0; i < 40; i++) updateProjectiles(state, 1 / 60);
    assert.ok(state.dev.totalDamageDealt > before);
    assert.ok(nearby.hitFlashTimer > 0, 'Q also hit the splash victim');
    assert.equal(state.player.cdR, 9.25, 'Two hits still give only one refund');
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.player.cdR, 9.25, 'W does not refund on link start');
    updateAllyChampionCombat(state, .45);
    assert.equal(state.player.cdR, 8.5, 'first W tick refunds once');
    updateAllyChampionCombat(state, 1.30);
    assert.equal(state.player.cdR, 8.5, 'later ticks and burst do not refund again');

    state.player.cdR = 0.25;
    state.player.cdW = 0;
    tryCastAllyChampionSkill(state, 'W');
    updateAllyChampionCombat(state, .45);
    assert.equal(state.player.cdR, 0, 'Refund cannot make the cooldown negative');
  });
});

test('Karma Tụ Hỏa excludes Mantra Q/W, basic attacks, E and missed projectiles', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.hp = target.maxHp = 10_000;
    target.x = state.player.x + 145;
    target.y = state.player.y;
    const stepShots = () => { for (let i = 0; i < 45; i++) updateProjectiles(state, 1 / 60); };

    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'Q');
    stepShots();
    assert.equal(state.player.cdR, 10, 'Mantra Q does not refund');
    state.player.cdR = 0;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'W');
    assert.equal(state.player.cdR, 10, 'Mantra W does not refund');
    tryBasicAttackAllyChampion(state);
    stepShots();
    tryCastAllyChampionSkill(state, 'E');
    assert.equal(state.player.cdR, 10, 'Basic attacks and E do not refund');
    state.player.cdQ = 0;
    tryCastAllyChampionSkill(state, 'Q');
    target.dead = true;
    stepShots();
    assert.equal(state.player.cdR, 10, 'A shot lost before impact does not refund');
  });
});

test('Karma Mantra Q leaves a fixed blast that resolves at 0.75s, not on the moving target', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 165;
    target.y = state.player.y;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'Q');
    assert.ok(!state.karmaBlasts?.length, 'No blast until impact');
    for (let i = 0; i < 40 && !state.karmaBlasts?.length; i++) updateProjectiles(state, 1 / 60);
    const blast = state.karmaBlasts?.[0];
    assert.ok(blast);
    assert.equal(blast.remaining, 0.75);
    const inside = {
      ...target, uid: target.uid + 1, x: blast.x - target.w / 2, hitFlashTimer: 0,
      dead: false, hp: target.maxHp, bot: undefined,
    };
    state.enemies.push(inside);
    target.x = blast.x + blast.radius + 50;
    target.hitFlashTimer = 0;
    const before = state.dev.totalDamageDealt;
    updateProjectiles(state, 0.74);
    assert.equal(state.dev.totalDamageDealt, before);
    updateProjectiles(state, 0.01);
    assert.ok(state.dev.totalDamageDealt > before);
    assert.ok(inside.hitFlashTimer > 0);
    assert.equal(target.hitFlashTimer, 0, 'The original target dodges by walking out');
    const after = state.dev.totalDamageDealt;
    updateProjectiles(state, 1);
    assert.equal(state.dev.totalDamageDealt, after, 'The ground blast only hits once');
    assert.equal(state.player.cdR, 10, 'Mantra damage never refunds R');
  });
});

test('Karma W uses three small damage ticks and then a larger, conditional burst', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 150;
    target.y = state.player.y;
    const before = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'W');
    const power = state.allyChampion.karmaWTether.magicPower;
    assert.equal(state.dev.totalDamageDealt, before, 'no damage on cast');
    updateAllyChampionCombat(state, .44);
    assert.equal(state.dev.totalDamageDealt, before);
    updateAllyChampionCombat(state, .01);
    const first = state.dev.totalDamageDealt - before;
    assert.ok(first > 0);
    updateAllyChampionCombat(state, .90);
    assert.equal(state.dev.totalDamageDealt - before, 3 * first);
    updateAllyChampionCombat(state, .399);
    assert.equal(target.stunTimer ?? 0, 0);
    updateAllyChampionCombat(state, .001);
    assert.equal(target.stunTimer, .75);
    assert.ok(state.dev.totalDamageDealt - before - 3 * first > first);
    const damage = state.dev.damageLogs.filter((entry: any) => entry.sourceName.includes('W Chuyên Tâm'));
    assert.equal(damage.length, 4);
    assert.ok(damage.some((entry: any) => entry.sourceName.includes('· Nổ') && entry.rawDamage === Math.round(power * .55)));
    assert.ok(damage.filter((entry: any) => entry.sourceName.includes('· Dây')).every((entry: any) => entry.rawDamage === Math.round(power * .10)));
  });
});

test('Karma W follows within range and a broken link cannot reattach or stun', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 150;
    target.y = state.player.y;
    tryCastAllyChampionSkill(state, 'W');
    assert.ok(state.allyChampion.karmaWTether);
    target.x += 150;
    state.player.x += 70;
    updateAllyChampionCombat(state, .5);
    assert.equal(state.allyChampion.beamEffect.x1, state.player.x + state.player.w / 2);
    assert.equal(state.allyChampion.beamEffect.x2, target.x + target.w / 2);
    assert.equal(target.stunTimer ?? 0, 0);
    const beforeBreak = state.dev.totalDamageDealt;
    target.x = state.player.x + 550;
    updateAllyChampionCombat(state, .01);
    assert.equal(state.allyChampion.karmaWTether, null);
    assert.equal(state.allyChampion.beamEffect, null);
    target.x = state.player.x + 120;
    updateAllyChampionCombat(state, 2);
    assert.equal(target.stunTimer ?? 0, 0);
    assert.equal(state.dev.totalDamageDealt, beforeBreak, 'no more ticks or burst once the tether has broken');
    assert.equal(state.allyChampion.karmaWTether, null);
    assert.ok(state.player.cdW > 0);
  });
});

test('Karma Q/W/E explain both base and Mantra behavior', () => {
  const [q, w, e, r] = ALLY_CHAMPION_SKILLS.karma.skills;
  for (const skill of [q, w, e]) {
    assert.ok(skill.detail && skill.mantraDetail);
    assert.notEqual(skill.detail, skill.mantraDetail);
  }
  assert.match(q.mantraDetail!, /0,75 giây/);
  assert.match(w.mantraDetail!, /0,75 giây/);
  assert.match(e.mantraDetail!, /15% máu tối đa/);
  assert.equal(r.mantraDetail, undefined);
});

test('an enemy stun shows the League icon and a digits-only tenths countdown until expiry', () => {
  withDevEngine((_engine, state) => {
    window.matchMedia = () => ({ matches: false }) as MediaQueryList;
    const target = state.enemies[0];
    target.x = state.player.x + 140;
    target.y = state.player.y;
    const render = () => renderToStaticMarkup(createElement(GameHud, {
      hud: buildHudSnapshot(state), muted: true,
    } as ComponentProps<typeof GameHud>));
    target.stunTimer = 1.5;
    assert.equal(buildHudSnapshot(state).activeBoss?.stunRemaining, 1.5);
    assert.match(render(), /lol-stun\.png[\s\S]*?data-status-countdown=""[^>]*>1,5<\/span>/);
    target.stunTimer = 1.28;
    assert.match(render(), /lol-stun\.png[\s\S]*?data-status-countdown=""[^>]*>1,3<\/span>/);
    target.stunTimer = .003;
    assert.match(render(), /lol-stun\.png[\s\S]*?data-status-countdown=""[^>]*>0,1<\/span>/);
    target.stunTimer = 0;
    target.airborneTimer = .3;
    assert.doesNotMatch(render(), /lol-stun\.png/);
  });
});

test('Karma R+W stuns multiple targets after a delay, with no damage, heal, or reattachment', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const a = state.enemies[0];
    a.x = state.player.x + 110;
    a.y = state.player.y;
    const b = { ...a, uid: a.uid + 1, x: state.player.x - 145 };
    const escaped = { ...a, uid: a.uid + 2, x: state.player.x + 225 };
    const outside = { ...a, uid: a.uid + 3, x: state.player.x + 600 };
    state.enemies = [a, b, escaped, outside];
    state.player.hp = 300;
    const damageBefore = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'W');
    assert.deepEqual(state.allyChampion.karmaMantraTether.uids, [a.uid, b.uid, escaped.uid]);
    escaped.x = state.player.x + 410;
    updateAllyChampionCombat(state, 0.74);
    assert.equal(a.stunTimer ?? 0, 0);
    assert.equal(b.stunTimer ?? 0, 0);
    escaped.x = state.player.x + 220;
    outside.x = state.player.x + 110;
    updateAllyChampionCombat(state, 0.01);
    assert.equal(a.stunTimer ?? 0, 1.5);
    assert.equal(b.stunTimer ?? 0, 1.5);
    assert.equal(escaped.stunTimer ?? 0, 0);
    assert.equal(outside.stunTimer ?? 0, 0);
    assert.equal(state.player.hp, 300);
    assert.equal(state.dev.totalDamageDealt, damageBefore);
    assert.equal(state.player.cdR, 10);
  });
});

test('Karma R+E shields and heals living allies up to max HP without damaging opponents', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const p = state.player;
    const allies = createBridgeAllies(p.x, p.y + p.h, state.time);
    allies.irelia.x = p.x + 70;
    allies.shen.x = p.x - 130;
    allies.karma.x = p.x + 450;
    allies.irelia.hp = 515;
    allies.shen.hp = 600;
    allies.karma.hp = 500;
    p.hp = p.maxHp - 200;
    state.bridgeAssist = { opened: true, allies };
    state.enemies[0].x = p.x + 65;
    state.enemies[0].y = p.y;
    const damageBefore = state.dev.totalDamageDealt;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'E');
    assert.equal(state.allyChampion.moveBoostTimer, 0, 'Mantra E does not speed up player Karma');
    assert.equal(state.yone.shield, Math.round(p.maxHp * 0.15));
    assert.equal(p.hp, p.maxHp - 200 + Math.round(p.maxHp * .06));
    assert.equal(allies.irelia.hp, 520);
    assert.equal(allies.shen.hp, 641);
    assert.equal(allies.karma.hp, 500);
    assert.equal(allies.irelia.barrier?.amount, 78);
    assert.equal(allies.shen.barrier?.amount, 102);
    assert.equal(allies.karma.barrier, undefined);
    assert.equal(state.dev.totalDamageDealt, damageBefore);
    assert.equal(state.yone.shieldTimer, 2.25);
    assert.equal(allies.irelia.barrier?.expiresAt, state.time + 2.25);
    assert.equal(damageBridgeAlly(state, 'irelia', 100), 22);
    assert.equal(allies.irelia.hp, 498);
    state.time += 2.26;
    assert.equal(damageBridgeAlly(state, 'shen', 100), 100);
    assert.equal(allies.shen.hp, 541);

    p.cdE = p.cdR = 0;
    allies.irelia.hp = 0;
    allies.irelia.defeated = true;
    tryCastAllyChampionSkill(state, 'R');
    tryCastAllyChampionSkill(state, 'E');
    assert.equal(allies.irelia.hp, 0);
  });
});

test('Karma stores one Mantra without running R cooldown until a valid empowered cast or expiry', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    state.enemies = [];
    engine.triggerSkillFromUi('R');
    assert.equal(buildHudSnapshot(state).allyChampion?.karmaMantra, true);
    assert.equal(state.player.cdR, 0);
    updateAllyChampionCombat(state, 6);
    assert.equal(state.allyChampion.actionKind, 'none');

    engine.triggerSkillFromUi('R');
    engine.triggerSkillFromUi('Q');
    engine.triggerSkillFromUi('W');
    assert.equal(state.allyChampion.actionKind, 'none', 'No second R cast or empty Q/W cast');
    assert.equal(state.allyChampion.karmaMantra, true);
    assert.equal(state.allyChampion.karmaMantraTimer, 1);
    assert.equal(state.player.cdR, 0);

    engine.triggerSkillFromUi('E');
    assert.equal(buildHudSnapshot(state).allyChampion?.karmaMantra, false);
    assert.equal(state.player.cdR, 10);
    engine.triggerSkillFromUi('R');
    assert.equal(state.allyChampion.karmaMantra, false, 'R is cooling down normally');
  });
});

test('Karma loses Mantra after seven seconds and starts the normal cooldown without a cast', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    engine.triggerSkillFromUi('R');
    assert.equal(buildHudSnapshot(state).allyChampion?.karmaMantraTimer, 7);
    updateAllyChampionCombat(state, 6.5);
    assert.equal(state.allyChampion.karmaMantraTimer, .5);
    assert.equal(state.player.cdR, 0);
    updateAllyChampionCombat(state, .5);
    assert.equal(buildHudSnapshot(state).allyChampion?.karmaMantraTimer, 0);
    assert.equal(state.allyChampion.karmaMantra, false);
    assert.equal(state.player.cdR, 10);
    engine.triggerSkillFromUi('E');
    assert.equal(state.allyChampion.moveBoostTimer, 0, 'post-expiry E is not empowered');
    engine.triggerSkillFromUi('R');
    assert.equal(state.allyChampion.karmaMantra, false, 'cannot recast during normal cooldown');
  });
});

test('Dev no-cooldown cannot stack Mantra; consuming the charge opens R again', () => {
  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    state.dev.noCooldown = true;
    engine.triggerSkillFromUi('R');
    updateAllyChampionCombat(state, 1);
    engine.triggerSkillFromUi('R');
    assert.equal(state.allyChampion.actionKind, 'none');
    assert.equal(state.allyChampion.karmaMantra, true);
    engine.triggerSkillFromUi('E');
    assert.equal(state.player.cdR, 0);
    engine.triggerSkillFromUi('R');
    assert.equal(state.allyChampion.actionKind, 'r');
    assert.equal(state.allyChampion.karmaMantra, true);
  });
});


test('Karma uses five official local icons and shows a disabled R on both HUD layouts', () => {
  const icons = [CHAMPION_PASSIVES.karma.icon, ...ALLY_CHAMPION_SKILLS.karma.skills.map(skill => skill.icon)];
  assert.deepEqual(icons, Object.values(KARMA_ICONS));
  for (const src of icons) {
    const png = readFileSync(new URL('../public' + src, import.meta.url));
    assert.equal(png.readUInt32BE(16), 64);
    assert.equal(png.readUInt32BE(20), 64);
  }

  withDevEngine((engine, state) => {
    selectDevUnit(state, 'karma');
    const renderHud = (touch: boolean) => {
      window.matchMedia = () => ({ matches: touch }) as MediaQueryList;
      return renderToStaticMarkup(createElement(GameHud, {
        hud: buildHudSnapshot(state), muted: true,
      } as ComponentProps<typeof GameHud>));
    };
    const lock = /<button[^>]+disabled=""[^>]+(?:aria-label|title)="R đang khóa/;
    engine.triggerSkillFromUi('R');
    for (const touch of [false, true]) {
      const visible = renderHud(touch);
      assert.match(visible, /role="img" aria-label="Cường hóa sẵn sàng[^"]*"[^>]*>[\s\S]*?data-status-countdown=""[^>]*>7<\/span>/);
      assert.match(visible, lock);
      for (const path of icons) assert.ok(visible.includes(path));
    }
    engine.triggerSkillFromUi('E');
    for (const touch of [false, true]) {
      const visible = renderHud(touch);
      assert.doesNotMatch(visible, /Cường hóa sẵn sàng/);
      assert.doesNotMatch(visible, lock);
    }
  });
});

test('Shen uses five distinct icons and Dev renders portraits with a text fallback', () => {
  assert.deepEqual([CHAMPION_PASSIVES.shen.icon, ...ALLY_CHAMPION_SKILLS.shen.skills.map(s => s.icon)], Object.values(SHEN_ICONS));
  for (const src of Object.values(SHEN_ICONS)) {
    const png = readFileSync(new URL('../public' + src, import.meta.url));
    assert.equal(png.readUInt32BE(16), 64);
    assert.equal(png.readUInt32BE(20), 64);
  }
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'shen');
    const hud = buildHudSnapshot(state);
    const dev = renderToStaticMarkup(createElement(DevPanel, { hud } as ComponentProps<typeof DevPanel>));
    assert.match(dev, /aria-label="Tướng của bạn"/);
    assert.match(dev, /aria-label="Shen" aria-pressed="true"[^>]*><img/);
    assert.match(dev, /aria-label="Đối thủ"/);
    assert.match(dev, /aria-label="Bot Yasuo"[^>]*><img/);
    assert.match(dev, /aria-label="[^"]*Atakhan[^"]*"[^>]*>[^<]*Atakhan/);
    const stats = renderToStaticMarkup(createElement(GameModals, {
      hud, gameState: 'PLAYING', activeModal: 'PLAYER_STATS',
    } as ComponentProps<typeof GameModals>));
    for (const path of Object.values(CHAMPION_STAT_ICONS)) {
      assert.ok(readFileSync(new URL('../public' + path, import.meta.url)).length > 100);
      assert.ok(stats.includes(path));
    }
    assert.match(stats, /Sức mạnh phép thuật/);
  });
});

test('Karma magic skills use spell power while attack gear still only boosts basic attacks', () => {
  withDevEngine((_engine, state) => {
    selectDevUnit(state, 'karma');
    const target = state.enemies[0];
    target.x = state.player.x + 180;
    target.y = state.player.y;
    const before = buildHudSnapshot(state);
    tryCastAllyChampionSkill(state, 'Q');
    tryBasicAttackAllyChampion(state);
    const [q, basic] = state.projectiles;
    state.save.ioniaGear = { blade: true };
    const after = buildHudSnapshot(state);
    assert.ok(after.attackDamage > before.attackDamage);
    assert.equal(after.magicPower, before.magicPower);
    state.player.cdQ = 0;
    state.player.basicAttackCooldown = 0;
    tryCastAllyChampionSkill(state, 'Q');
    tryBasicAttackAllyChampion(state);
    assert.equal(state.projectiles[2].damage, q.damage);
    assert.ok(state.projectiles[3].damage > basic.damage);
  });
});


test('a tapped A walks a melee champion into range of the selected target and attacks only that target', () => {
  withDevEngine((engine, state) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(state, 'shen');
    state.dev.panelOpen = false;
    const p = state.player, target = state.enemies[0];
    p.y = REGIONS.ionia_village.groundY - p.h;
    p.onGround = true;
    target.x = p.x + 240;
    target.y = p.y;
    const close = { ...target, x: p.x + 65, uid: target.uid + 1, hitFlashTimer: 0 };
    state.enemies = [close, target];
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(state.rangedBasicTargetUid, target.uid);
    const beforeX = p.x;
    engine.handleKeyDown({ code: 'KeyA', preventDefault() {} });
    engine.handleInputs(1 / 60);
    assert.ok(p.vx > 0);
    engine.justPressedKeys.clear();
    engine.handleKeyUp({ code: 'KeyA' });
    for (let i = 0; i < 70 && !p.basicAttackCooldown; i++) {
      updatePlayerPhysics(state, 1 / 60);
      engine.handleInputs(1 / 60);
    }
    assert.ok(p.x > beforeX + 70);
    assert.ok(target.hitFlashTimer > 0);
    assert.equal(close.hitFlashTimer, 0);
    assert.equal(engine.meleeAttackOrder, undefined);
  });
});

test('manual movement and skill activation cancel a melee attack order without resuming it', () => {
  withDevEngine((engine, state) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(state, 'shen');
    state.dev.panelOpen = false;
    const p = state.player, target = state.enemies[0];
    p.y = REGIONS.ionia_village.groundY - p.h;
    p.onGround = true;
    target.x = p.x + 250; target.y = p.y;
    state.rangedBasicTargetUid = target.uid;
    const queue = () => {
      engine.handleKeyDown({ code: 'KeyA', preventDefault() {} });
      engine.handleInputs(1 / 60);
      engine.justPressedKeys.clear();
      assert.ok(engine.meleeAttackOrder);
    };
    queue();
    engine.triggerSkillFromUi('W');
    assert.equal(engine.meleeAttackOrder, undefined);
    assert.equal(p.vx, 0);
    engine.handleInputs(1 / 60);
    assert.equal(engine.meleeAttackOrder, undefined, 'holding A must not restart a canceled order');
    engine.handleKeyUp({ code: 'KeyA' });
    p.attackAnimTimer = 0;
    queue();
    engine.handleKeyDown({ code: 'ArrowLeft', preventDefault() {} });
    engine.handleInputs(1 / 60);
    assert.equal(engine.meleeAttackOrder, undefined);
    assert.ok(p.vx < 0);
  });
});

test('melee pursuit jumps a reachable gap and refuses a gap without a safe landing', () => {
  withDevEngine((engine, state) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(state, 'shen');
    state.dev.panelOpen = false;
    const region = REGIONS.ionia_village, previous = region.platforms;
    const p = state.player, target = state.enemies[0];
    const setUp = (to: number) => {
      region.platforms = [
        { x: 40, y: 700, w: 211, h: 32, oneWay: true },
        { x: to, y: 650, w: 170, h: 32, oneWay: true },
      ];
      Object.assign(p, { x: 205, y: 700 - p.h, vx: 0, vy: 0, onGround: true, basicAttackCooldown: 0, attackAnimTimer: 0 });
      Object.assign(target, { x: to + 40, y: 650 - target.h, dead: false, hitFlashTimer: 0 });
      state.rangedBasicTargetUid = target.uid;
      engine.handleKeyDown({ code: 'KeyA', preventDefault() {} });
      engine.handleInputs(1 / 60);
      engine.justPressedKeys.clear();
      engine.handleKeyUp({ code: 'KeyA' });
    };
    try {
      setUp(340);
      let jumped = false;
      for (let i = 0; i < 160 && !p.basicAttackCooldown; i++) {
        updatePlayerPhysics(state, 1 / 60);
        jumped ||= !p.onGround;
        assert.ok(p.y + p.h < 720, 'auto approach must never drop into the abyss');
        engine.handleInputs(1 / 60);
      }
      assert.ok(jumped);
      assert.equal(p.y + p.h, 650);
      assert.ok(target.hitFlashTimer > 0);
      setUp(610);
      assert.equal(p.vx, 0);
      assert.equal(engine.meleeAttackOrder, undefined);
    } finally {
      region.platforms = previous;
    }
  });
});

test('Backquote uses both axes of the camera viewport and A pursues a visible enemy beyond the old 480 limit', () => {
  withDevEngine((engine, s) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(s, 'shen');
    s.dev.panelOpen = false;
    s.player.y = REGIONS.ionia_village.groundY - s.player.h;
    s.player.onGround = true;
    s.cameraX = s.player.x - 40;
    s.cameraY = s.player.y - 100;
    const valid = s.enemies[0];
    Object.assign(valid, { x: s.player.x + 580, y: s.player.y });
    const above = { ...valid, uid: valid.uid + 1, x: s.player.x + 180, y: s.cameraY - valid.h - 1 };
    const toRight = { ...valid, uid: valid.uid + 2, x: s.cameraX + 1281 };
    s.enemies = [above, toRight, valid];
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(s.rangedBasicTargetUid, valid.uid);
    engine.handleKeyDown({ code: 'KeyA', preventDefault() {} });
    engine.handleInputs(1 / 60);
    assert.ok(s.player.vx > 0);
    s.cameraX += 640;
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(s.rangedBasicTargetUid, toRight.uid);
  });
});

test('Karma can lock a distant visible target without attacking someone else or increasing cast range', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'karma');
    s.dev.panelOpen = false;
    s.cameraX = s.player.x - 30;
    s.cameraY = s.player.y - 20;
    const near = s.enemies[0];
    Object.assign(near, { x: s.player.x + 100, y: s.player.y });
    const far = { ...near, uid: near.uid + 1, x: s.player.x + 600 };
    s.enemies = [near, far];
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(s.rangedBasicTargetUid, far.uid);
    tryBasicAttackAllyChampion(s);
    tryCastAllyChampionSkill(s, 'Q');
    tryCastAllyChampionSkill(s, 'W');
    assert.equal(s.projectiles.length, 0);
    assert.equal(s.player.cdW, 0);
    assert.equal(s.player.basicAttackCooldown, 0);
  });
});

test('A drops through a high one-way ledge to attack the enemy below, but does not drop into a void', () => {
  withDevEngine((engine, s) => {
    engine.setMeleeTargetingEnabled(true);
    selectDevUnit(s, 'shen');
    s.dev.panelOpen = false;
    const region = REGIONS.ionia_village;
    const platforms = region.platforms;
    const p = s.player, e = s.enemies[0];
    const setUp = (withFloor: boolean) => {
      region.platforms = [
        { x: 260, y: 525, w: 675, h: 25, oneWay: true },
        ...(withFloor ? [{ x: 310, y: 665, w: 510, h: 35, oneWay: true }] : []),
      ];
      Object.assign(p, { x: 480, y: 525 - p.h, vx: 0, vy: 0, onGround: true, basicAttackCooldown: 0, attackAnimTimer: 0, dropThroughTimer: 0 });
      Object.assign(e, { x: 495, y: 665 - e.h, hitFlashTimer: 0 });
      s.cameraX = 0;
      s.cameraY = 0;
      s.rangedBasicTargetUid = e.uid;
      engine.handleKeyDown({ code: 'KeyA' });
      engine.handleInputs(1 / 60);
      engine.justPressedKeys.clear();
      engine.handleKeyUp({ code: 'KeyA' });
    };
    try {
      setUp(true);
      assert.ok(p.dropThroughTimer > 0);
      assert.equal(p.vy, 0);
      for (let i = 0; i < 80 && !p.basicAttackCooldown; i++) {
        updatePlayerPhysics(s, 1 / 60);
        engine.updateCooldowns(1 / 60);
        engine.handleInputs(1 / 60);
      }
      assert.equal(p.y + p.h, 665);
      assert.ok(e.hitFlashTimer > 0);
      setUp(false);
      assert.equal(p.dropThroughTimer, 0);
      assert.equal(p.onGround, true);
      assert.equal(engine.meleeAttackOrder, undefined);
    } finally { region.platforms = platforms; }
  });
});

test('Dev can select the full playable roster for both sides', () => {
  withDevEngine((engine, s) => {
    const champs = ['yasuo', 'yone', 'karma', 'shen', 'irelia'] as const;
    const html = renderToStaticMarkup(createElement(DevPanel, { hud: buildHudSnapshot(s) } as ComponentProps<typeof DevPanel>));
    for (const champ of champs) {
      engine.selectDevUnit(champ);
      engine.selectDevUnit(champ + '_bot');
      assert.equal(s.getChampion(), champ);
      assert.equal(s.enemies.length, 1);
      assert.equal(s.enemies[0].bot.champion, champ);
      assert.equal(s.dev.enemyAiActive, true);
      assert.match(html, new RegExp(`aria-label="Bot ${champ}"[^>]*><img`, 'i'));
    }
  });
});

test('Karma bot charges R, fires homing Q and leaves a hostile delayed blast', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('karma_bot');
    s.dev.panelOpen = false;
    const e = s.enemies[0], p = s.player;
    Object.assign(e, { x: p.x + 360, y: p.y, onGround: true });
    let burst = false, tracking = false, queued = false;
    for (let i = 0; i < 150 && !queued; i++) {
      updateEnemies(s, 1 / 60);
      burst ||= e.bot.ionian?.visual.karmaMantra ?? false;
      tracking ||= s.projectiles.some((b: any) => b.owner === e && b.homing?.target.kind === 'player');
      updateProjectiles(s, 1 / 60);
      queued ||= s.karmaBlasts.some((b: any) => b.hostile);
    }
    assert.ok(burst && tracking && queued);
    assert.ok(e.bot.cooldowns.r > 0);
  });
});

test('Shen bot responds to an attack with a dome and blocks basic damage', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('shen_bot');
    s.dev.panelOpen = false;
    const e = s.enemies[0], p = s.player;
    Object.assign(e, { x: p.x + 120, y: p.y, onGround: true });
    e.bot.cooldowns.r = 10;
    p.attackAnimTimer = 1;
    for (let i = 0; i < 75 && !e.bot.ionian?.visual.shenDomeTimer; i++) updateEnemies(s, 1 / 60);
    assert.ok(e.bot.ionian.visual.shenDomeTimer > 0);
    const shield = e.bot.shield;
    const hp = e.hp;
    damageEnemy(s, e, 100, false, false, 'Thử', 'basic');
    assert.equal(e.bot.shield, shield);
    assert.equal(e.hp, hp);
  });
});

test('Irelia bot marks with E and resets Q after consuming the mark', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('irelia_bot');
    s.dev.panelOpen = false;
    const e = s.enemies[0], p = s.player;
    Object.assign(e, { x: p.x + 190, y: p.y, onGround: true });
    let marked = false, dashed = false;
    for (let i = 0; i < 160 && !dashed; i++) {
      updateEnemies(s, 1 / 60);
      const bot = e.bot;
      marked ||= bot.ionian?.marked > 0;
      dashed ||= marked && bot.ionian?.cast?.move === 'q' && bot.ionian.cast.spent && bot.cooldowns.q === 0;
      p.invulnTimer = Math.max(0, p.invulnTimer - 1 / 60);
    }
    assert.ok(marked && dashed);
    assert.ok(Math.abs(e.x - p.x) < 24);
  });
});

test('melee lock is off by default, with normal directional attacks and a working pause toggle', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'shen');
    s.dev.panelOpen = false;
    const p = s.player, e = s.enemies[0];
    Object.assign(e, { x: p.x - 74, y: p.y });
    p.facing = 1;
    engine.handleKeyDown({ code: 'Tab', preventDefault() { assert.fail('Tab stays free when disabled'); } });
    assert.equal(s.rangedBasicTargetUid, undefined);
    engine.handleKeyDown({ code: 'KeyA' });
    engine.handleInputs(1 / 60);
    assert.equal(p.facing, 1);
    assert.equal(e.hitFlashTimer, 0);
    assert.equal(engine.meleeAttackOrder, undefined);
    const settings = renderToStaticMarkup(createElement(GameModals, {
      hud: buildHudSnapshot(s), gameState: 'PAUSED', activeModal: null,
    } as ComponentProps<typeof GameModals>));
    assert.match(settings, /role="switch" aria-label="Khóa mục tiêu cận chiến"/);
    assert.doesNotMatch(settings, /role="switch"[^>]*checked/);
    engine.setMeleeTargetingEnabled(true);
    s.rangedBasicTargetUid = e.uid;
    engine.setMeleeTargetingEnabled(false);
    assert.equal(s.rangedBasicTargetUid, undefined);
  });
});

test('locked melee skills face a target behind the player without issuing a pursuit', () => {
  withDevEngine((engine, s) => {
    selectDevUnit(s, 'shen');
    engine.setMeleeTargetingEnabled(true);
    s.dev.panelOpen = false;
    const p = s.player, e = s.enemies[0];
    Object.assign(e, { x: p.x - 130, y: p.y });
    p.facing = 1;
    engine.handleKeyDown({ code: 'Backquote', preventDefault() {} });
    assert.equal(s.rangedBasicTargetUid, e.uid);
    engine.triggerSkillFromUi('E');
    assert.equal(p.facing, -1);
    assert.ok(p.dashVx < 0);
    assert.equal(engine.meleeAttackOrder, undefined);
  });
});

test('all champion bots drink below 80% only in Dev and do not stack active potions', () => {
  withDevEngine((engine, state) => {
    for (const kind of ['yasuo_bot', 'yone_bot', 'karma_bot', 'shen_bot', 'irelia_bot'] as const) {
      engine.selectDevUnit(kind);
      state.dev.panelOpen = false;
      // Eliminate incidental attacks while checking the health threshold.
      const enemy = state.enemies[0], bot = enemy.bot;
      // Keep attack/heal mechanics (for example Irelia Q) out of this timer test.
      const tick = () => {
        state.player.x = enemy.x - 1000;
        updateEnemies(state, 1 / 60);
      };
      enemy.hp = enemy.maxHp * .8;
      tick();
      assert.equal(bot.hpPotions, 2, kind + ' at exactly 80%');
      enemy.hp -= 1;
      state.dev.isDevMode = false;
      tick();
      assert.equal(bot.hpPotions, 2, kind + ' outside Dev');
      state.dev.isDevMode = true;
      tick();
      assert.equal(bot.hpPotions, 1, kind + ' below 80%');
      assert.equal(bot.hpPotionRegenTimer, 6);
      enemy.hp = enemy.maxHp * .6;
      for (let i = 0; i < 359; i++) tick();
      assert.equal(bot.hpPotions, 1, kind + ' must not stack another potion');
      assert.ok(bot.hpPotionRegenTimer > 0);
      for (let i = 0; i < 3; i++) tick();
      assert.ok(enemy.hp < enemy.maxHp * .8);
      assert.equal(bot.hpPotions, 0, kind + ' starts the next potion only after the first expires');
      assert.ok(bot.hpPotionRegenTimer > 5.9);
      for (let i = 0; i < 365; i++) tick();
      assert.equal(bot.hpPotions, 0, kind + ' cannot drink with no stock');
      assert.equal(bot.hpPotionRegenTimer, 0);
      assert.ok(enemy.hp < enemy.maxHp * .8);
    }
  });
});

test('Yone R cues are charge, cut, then impact only on a successful hit', () => {
  const play = soundFX.playYoneR;
  const voice = soundFX.playYoneRVoice;
  const heard: string[] = [];
  soundFX.playYoneR = cue => { heard.push(cue); };
  soundFX.playYoneRVoice = () => { heard.push('voice'); };
  try {
    for (const hit of [false, true]) withDevEngine((_engine, s) => {
      selectDevUnit(s, 'yone');
      s.dev.panelOpen = false;
      const p = s.player, e = s.enemies[0];
      e.x = p.x + (hit ? 95 : 605);
      e.y = p.y;
      p.facing = 1;
      heard.length = 0;
      tryCastYoneSkill(s, 'R');
      assert.deepEqual(heard, ['charge']);
      updateYoneCombat(s, .54);
      assert.deepEqual(heard, ['charge']);
      updateYoneCombat(s, .02);
      assert.deepEqual(heard, hit ? ['charge', 'dash', 'voice', 'hit'] : ['charge', 'dash', 'voice']);
      updateYoneCombat(s, .12);
      assert.equal(heard.length, hit ? 4 : 3, 'strike cues are emitted once');
      updateYoneCombat(s, .22);
      assert.deepEqual(heard, hit ? ['charge', 'dash', 'voice', 'hit', 'gust'] : ['charge', 'dash', 'voice']);
      updateYoneCombat(s, .12);
      assert.equal(heard.length, hit ? 5 : 3, 'the delayed gust plays once, and only on hit');
    });
  } finally {
    soundFX.playYoneR = play;
    soundFX.playYoneRVoice = voice;
  }
});

test('Atakhan stays on his platform through damage, knock-up and a stun; Yasuo can still follow up', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('boss_azakana');
    s.dev.panelOpen = false;
    s.dev.enemyAiActive = false;
    const e = s.enemies[0], p = s.player;
    Object.assign(e, { x: p.x + 130, y: REGIONS.ionia_village.groundY - e.h, onGround: true });
    s.cameraX = 0; s.cameraY = 0;
    const y = e.y, hp = e.hp;
    damageEnemy(s, e, 42, false, false, 'Đánh thường', 'basic');
    damageEnemy(s, e, 65, false, false, 'Kỹ năng', 'skill');
    assert.ok(e.hp < hp && e.hitFlashTimer > 0);
    knockupEnemy(s, e);
    assert.ok(e.onGround && e.airborneTimer > 0);
    updateEnemies(s, 1 / 60);
    assert.equal(e.y, y);
    assert.deepEqual(getLastBreathTargets(s), [e]);
    e.suspendedTimer = .3;
    for (let i = 0; i < 31; i++) {
      updateEnemies(s, 1 / 60);
      assert.equal(e.y, y);
    }
  });
});

test('Yone R still damages Atakhan but cannot haul him off an elevated ledge', () => {
  withDevEngine((engine, s) => {
    engine.selectDevUnit('yone');
    engine.selectDevUnit('boss_azakana');
    s.dev.panelOpen = false;
    s.dev.enemyAiActive = false;
    const e = s.enemies[0], p = s.player;
    const region = REGIONS.ionia_village, before = region.platforms;
    region.platforms = [{ x: 440, y: 510, w: 285, h: 20 }, { x: 0, y: 700, w: region.width, h: 32 }];
    Object.assign(p, { x: 505, y: 510 - p.h, facing: 1, onGround: true });
    Object.assign(e, { x: 645, y: 510 - e.h, onGround: true });
    const y = e.y, hp = e.hp;
    try {
      tryCastYoneSkill(s, 'R');
      for (let i = 0; i < 100; i++) {
        updateYoneCombat(s, 1 / 60);
        updateEnemies(s, 1 / 60);
        assert.equal(e.y, y);
        assert.ok(e.x + e.w / 2 <= 725);
      }
      assert.ok(e.hp < hp);
    } finally { region.platforms = before; }
  });
});

test('Yone E requests a voice only once on cast and once on manual or automatic recall', () => {
  const original = soundFX.playYoneEVoice;
  const heard: string[] = [];
  soundFX.playYoneEVoice = phase => { heard.push(phase); };
  try {
    for (const manual of [true, false]) withDevEngine((_engine, s) => {
      selectDevUnit(s, 'yone');
      s.dev.panelOpen = false;
      heard.length = 0;
      tryCastYoneSkill(s, 'E');
      assert.deepEqual(heard, ['cast']);
      updateYoneCombat(s, .8);
      assert.deepEqual(heard, ['cast']);
      if (manual) tryCastYoneSkill(s, 'E');
      else updateYoneCombat(s, 4);
      assert.deepEqual(heard, ['cast', 'recall']);
      updateYoneCombat(s, 1);
      assert.deepEqual(heard, ['cast', 'recall']);
    });
  } finally { soundFX.playYoneEVoice = original; }
});

test('P requests the nearby shop once without taking the F interaction key', () => {
  withDevEngine((engine, s) => {
    let opens = 0;
    s.callbacks.onOpenNearbyShop = () => { opens++; };
    s.dev.panelOpen = false;
    engine.handleKeyDown({ code: 'KeyP', repeat: false, preventDefault() {} });
    engine.handleKeyDown({ code: 'KeyP', repeat: true, preventDefault() {} });
    engine.handleKeyDown({ code: 'KeyF', repeat: false, preventDefault() {} });
    assert.equal(opens, 1);
    assert.ok(engine.justPressedKeys.has('KeyF'));
    s.dev.panelOpen = true;
    engine.handleKeyDown({ code: 'KeyP', repeat: false, preventDefault() {} });
    assert.equal(opens, 1);
  });
});

test('Dev Mode preserves Ionia village’s fixed bù nhìn when resetting spawned practice targets', () => {
  withDevEngine((engine, state) => {
    const villageDummy = () => state.enemies.filter((enemy: any) => enemy.kind === 'dummy' && enemy.spawnIndex >= 0);
    const [fixed] = villageDummy();
    assert.ok(fixed);
    const authored = REGIONS.ionia_village.spawns.find(spawn => spawn.kind === 'dummy')!;
    assert.equal(fixed.x + fixed.w / 2, authored.x);
    assert.equal(fixed.y + fixed.h, authored.y);
    assert.equal(fixed.onGround, true);
    assert.ok(fixed.dummyHealth);
    assert.equal(villageDummy().length, 1);
    assert.equal(state.enemies.filter((enemy: any) => !enemy.isDummy).length, 1);
    engine.selectDevUnit('wasteland_scout');
    assert.deepEqual(villageDummy(), [fixed]);
    engine.clearDevEnemies();
    assert.deepEqual(state.enemies, [fixed]);
    engine.setDevConfig({ regionId: 'wasteland_prologue' });
    assert.equal(villageDummy().length, 0);
    engine.setDevConfig({ regionId: 'ionia_village' });
    assert.equal(villageDummy().length, 1);
    engine.selectDevUnit('yone_bot');
    assert.equal(state.enemies.length, 1);
    assert.equal(state.enemies[0].bot.champion, 'yone');
    engine.clearDevEnemies();
    assert.equal(villageDummy().length, 1);
  });
});

test('Shen Q shows 3/3 on desktop and touch while Yasuo keeps the 2/2 stack label', () => {
  withDevEngine((engine, state) => {
    const renderHud = (touch: boolean) => {
      window.matchMedia = () => ({ matches: touch }) as MediaQueryList;
      return renderToStaticMarkup(createElement(GameHud, {
        hud: buildHudSnapshot(state), muted: true,
      } as ComponentProps<typeof GameHud>));
    };
    selectDevUnit(state, 'shen');
    engine.triggerSkillFromUi('Q');
    for (const touch of [false, true]) {
      const html = renderHud(touch);
      assert.match(html, />3\/3<\/span>/);
      assert.doesNotMatch(html, />3\/2<\/span>/);
    }
    selectDevUnit(state, 'yasuo');
    state.player.qStacks = 2;
    for (const touch of [false, true]) assert.match(renderHud(touch), />2\/2<\/span>/);
  });
});

test('menu advertises only potion key 1, Karma owns the potion quest, and Đèo Gió sits beside Cầu Gió', () => {
  const title = renderToStaticMarkup(createElement(TitleScreen, {
    existingSave: null, muted: true,
  } as ComponentProps<typeof TitleScreen>));
  assert.match(title, /1 Bình máu Poro/);
  assert.doesNotMatch(title, /1\/2\/3 Vật phẩm/);
  withDevEngine((_engine, state) => {
    window.matchMedia = () => ({ matches: false }) as MediaQueryList;
    const hud: ReturnType<typeof buildHudSnapshot> = {
      ...buildHudSnapshot(state), firstPotionGranted: false, isDevMode: false,
      unlockedRegions: ['wasteland_prologue', 'ionia_bridge', 'ionia_village'],
    };
    const gameHud = renderToStaticMarkup(createElement(GameHud, { hud, muted: true } as ComponentProps<typeof GameHud>));
    assert.match(gameHud, /Nói chuyện với Karma ở Làng Cổ Ionia/);
    const renderModal = (activeModal: ComponentProps<typeof GameModals>['activeModal']) =>
      renderToStaticMarkup(createElement(GameModals, {
        hud, gameState: 'PLAYING', activeModal,
      } as ComponentProps<typeof GameModals>));
    assert.match(renderModal('QUEST_LOG'), /Nói chuyện với Karma tại Làng Cổ Ionia/);
    const map = renderModal('WORLD_MAP');
    const position = (region: string) => {
      const point = map.match(new RegExp('style="left:([\\d.]+)%;top:([\\d.]+)%"[^>]*><button[^>]+aria-label="' + region));
      assert.ok(point, region);
      return [Number(point[1]), Number(point[2])];
    };
    const [passX, passY] = position('Đèo Gió Hoang Vắng');
    const [bridgeX, bridgeY] = position('Cầu Gió');
    assert.ok(passX < bridgeX && bridgeX - passX <= 10);
    assert.ok(Math.abs(passY - bridgeY) <= 10);
  });
});

test('player status shows the live Q3 window for Yasuo and Yone only', () => {
  withDevEngine((_engine, state) => {
    const renderHud = (touch: boolean) => {
      window.matchMedia = () => ({ matches: touch }) as MediaQueryList;
      return renderToStaticMarkup(createElement(GameHud, {
        hud: buildHudSnapshot(state), muted: true,
      } as ComponentProps<typeof GameHud>));
    };
    for (const [champion, label, icon] of [
      ['yasuo', 'Yasuo', '/assets/aistudio/image_748dc827.png'],
      ['yone', 'Yone', '/assets/yone/q3.png'],
    ] as const) {
      selectDevUnit(state, champion);
      for (const touch of [false, true]) {
        state.player.qStacks = 2;
        state.player.qStackTimer = 5.1;
        let html = renderHud(touch);
        const status = html.match(new RegExp(`aria-label="Q3 ${label}\\. Còn 6 giây để dùng\\."[^>]*>(.*?)</span></span>`));
        assert.ok(status, label);
        assert.ok(status[1].includes(icon));
        assert.match(status[1], />6$/);

        state.player.qStackTimer = 0.1;
        html = renderHud(touch);
        assert.match(html, new RegExp(`aria-label="Q3 ${label}\\. Còn 1 giây để dùng\\."`));
        state.player.qStackTimer = 0;
        assert.doesNotMatch(renderHud(touch), /aria-label="Q3 /);
        state.player.qStacks = 1;
        state.player.qStackTimer = 6;
        assert.doesNotMatch(renderHud(touch), /aria-label="Q3 /);
        state.player.qStacks = 0;
        assert.doesNotMatch(renderHud(touch), /aria-label="Q3 /);
      }
    }

    selectDevUnit(state, 'shen');
    state.allyChampion.shenEmpowerStacks = 3;
    state.player.qStacks = 2;
    state.player.qStackTimer = 6;
    for (const touch of [false, true]) assert.doesNotMatch(renderHud(touch), /aria-label="Q3 /);
  });
});

test('all timed status badges share digits-only rendering without hiding tooltip units', () => {
  withDevEngine((_engine, state) => {
    window.matchMedia = () => ({ matches: false }) as MediaQueryList;
    selectDevUnit(state, 'yasuo');
    state.player.qStacks = 2;
    state.player.qStackTimer = 5.1;
    const hud = {
      ...buildHudSnapshot(state),
      yasuoShieldWindow: .3,
      hpPotionRegenTimer: 4.3,
      hpPotionRegenMaxDuration: 6,
      yoneSpiritTimer: 2.1,
      activeBoss: null,
    };
    const html = renderToStaticMarkup(createElement(GameHud, { hud, muted: true } as ComponentProps<typeof GameHud>));
    const allBadges = [...html.matchAll(/data-status-countdown=""[^>]*>([^<]*)<\/span>/g)].map(match => match[1]);
    assert.deepEqual(allBadges, ['1', '6', '5', '3']);
    assert.match(html, /Còn 6 giây để dùng/);
    assert.doesNotMatch(html, />[1-9]\d*s<\/span>/);
  });
});

test('Yasuo bot faces and blocks real Karma and Irelia skill shots before taking damage', () => {
  withDevEngine((engine, state) => {
    for (const [champion, skill, side] of [['karma', 'Q', -1], ['irelia', 'R', 1]] as const) {
      engine.selectDevUnit(champion);
      engine.selectDevUnit('yasuo_bot');
      state.dev.panelOpen = false;
      const e = state.enemies[0], p = state.player;
      Object.assign(e, { x: 1220, y: p.y + p.h - e.h, onGround: true, vx: 0 });
      Object.assign(p, { x: 1220 + side * 230, facing: -side, onGround: true });
      const hp = e.hp;
      engine.triggerSkillFromUi(skill);
      assert.ok(state.projectiles.some((proj: any) => proj.fromPlayer && proj.isSkill));
      let blocked = false;
      for (let i = 0; i < 42; i++) {
        updateEnemies(state, 1 / 120);
        updateProjectiles(state, 1 / 120);
        blocked ||= state.dev.damageLogs.some((entry: any) => entry.targetName === 'Tường Gió (W)');
      }
      assert.ok(blocked, champion + ' must actually collide with Wind Wall');
      assert.equal(state.windWalls[0]?.facing, side);
      assert.ok(e.bot.cooldowns.w > 0);
      assert.equal(e.hp, hp);
    }
  });
});

test('Yasuo bot does not waste W on distant, outbound, off-height, wrong target, or cooldown shots', () => {
  withDevEngine((engine, state) => {
    engine.selectDevUnit('karma');
    engine.selectDevUnit('yasuo_bot');
    state.dev.panelOpen = false;
    const e = state.enemies[0], p = state.player;
    Object.assign(e, { x: 1220, y: p.y + p.h - e.h, onGround: true, vx: 0 });
    p.x = e.x - 350;
    for (const which of ['distant', 'outbound', 'high', 'wrong-target', 'too-late', 'cooldown']) {
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      e.bot.action = null;
      e.bot.thinkDelay = 1;
      e.bot.cooldowns.w = which === 'cooldown' ? 2 : 0;
      state.projectiles = [{
        x: cx - (which === 'distant' ? 600 : which === 'too-late' ? 42 : 240),
        y: cy - (which === 'high' ? 200 : 0), vx: which === 'outbound' ? -630 : 630, vy: 0,
        fromPlayer: true, isSkill: true, life: 1, radius: 10, damage: 100,
        color: 'green', glowColor: 'green', style: 'orb',
        ...(which === 'wrong-target' ? { lockedTargetOnly: true, homing: { target: { kind: 'enemy', uid: 999 }, turnRate: 4 } } : {}),
      }];
      updateEnemies(state, 1 / 120);
      assert.notEqual(e.bot.action?.move, 'w', which);
    }
  });
});


test('Yasuo bot still blocks an incoming tornado and does not recast behind its existing wall', () => {
  withDevEngine((engine, state) => {
    engine.selectDevUnit('yasuo_bot');
    state.dev.panelOpen = false;
    const e = state.enemies[0], p = state.player;
    Object.assign(e, { x: 1220, y: p.y + p.h - e.h, onGround: true, vx: 0 });
    p.x = e.x - 260;
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    const pushTornado = () => state.tornadoes.push({
      x: cx - 215, y: cy, vx: 576, radius: 24, life: .7, damage: 100,
      rotation: 0, hitIds: new Set(),
    });
    pushTornado();
    updateEnemies(state, 1 / 120);
    assert.equal(e.bot.action?.move, 'w', 'Wind Wall takes priority over generic jump');
    const hp = e.hp;
    for (let i = 1; i < 55; i++) {
      updateEnemies(state, 1 / 120);
      updateTornadoes(state, 1 / 120);
    }
    assert.equal(state.windWalls.length, 1);
    assert.equal(state.tornadoes.length, 0);
    assert.equal(e.hp, hp);
    e.bot.action = null;
    e.bot.cooldowns.w = 0;
    pushTornado();
    updateEnemies(state, 1 / 120);
    assert.notEqual(e.bot.action?.move, 'w', 'existing wall already covers the threat');
  });
});

test('Karma bot E only shields itself; Mantra E heals living allied bots, never the player', () => {
  withDevEngine((engine, state) => {
    engine.selectDevUnit('karma_bot');
    state.dev.panelOpen = false;
    const e = state.enemies[0];
    const nearby = structuredClone(e);
    const far = structuredClone(e);
    const defeated = structuredClone(e);
    nearby.x += 65;
    defeated.x -= 50;
    far.x += 350;
    nearby.uid += 1;
    defeated.uid += 2;
    far.uid += 3;
    e.hp = e.maxHp - 200;
    nearby.hp = nearby.maxHp - 10;
    far.hp = far.maxHp - 100;
    defeated.hp = 0;
    defeated.dead = true;
    state.enemies = [e, nearby, far, defeated];
    const p = state.player;
    p.hp = p.maxHp - 100;
    const humanHp = p.hp;
    const cast = (mantra: boolean) => {
      const visual = createInitialAllyChampionState();
      visual.karmaMantra = mantra;
      visual.karmaMantraTimer = mantra ? 6 : 0;
      e.bot.ionian = { visual, cast: { move: 'e', spent: false, facing: 1, mantra }, marked: 0, tether: 0 };
      updateIonianBot(state, e, e.bot, 'karma', 0.01);
      return visual;
    };
    const normal = cast(false);
    assert.equal(normal.moveBoostTimer, 0);
    assert.equal(e.hp, e.maxHp - 200);
    assert.equal(e.bot.shield, Math.round(e.maxHp * .10));
    assert.equal(nearby.hp, nearby.maxHp - 10);
    assert.equal(nearby.bot.shield, 0);

    assert.equal(cast(true).moveBoostTimer, 0, 'Mantra E does not speed up bot Karma');
    assert.equal(e.hp, e.maxHp - 200 + Math.round(e.maxHp * .06));
    assert.equal(e.bot.shield, Math.round(e.maxHp * .15));
    assert.equal(nearby.hp, nearby.maxHp);
    assert.equal(nearby.bot.shield, Math.round(nearby.maxHp * .15));
    assert.equal(far.hp, far.maxHp - 100);
    assert.equal(far.bot.shield, 0);
    assert.equal(defeated.hp, 0);
    assert.equal(defeated.bot.shield, 0);
    assert.equal(p.hp, humanHp);
    assert.equal(state.yone.shield, 0);
  });
});
