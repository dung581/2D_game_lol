import { spriteImageHeader } from './helpers/spriteImageHeader';
import { shenWeaponPose, SHEN_SCABBARD_SRC } from '../src/game/systems/shenWeaponPose';
import { SHEN_SPIRIT_BLADE_SRC } from '../src/game/systems/shenSpiritBlade';
import { shenFabricOffset } from '../src/game/systems/shenRunFabric';
import { getShenQBladeOrbit } from '../src/game/systems/ioniaAlliesRenderer';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { advanceShenRunDistance, getShenAirborneAnchor, getShenFrame, getShenRunLayers, selectShenPose, SHEN_RUN_CYCLE_DISTANCE, SHEN_RUN_LEGS_SRC, SHEN_SHEETS, type ShenAnimation } from '../src/game/systems/shenSprites';

test('all six transparent Shen sheets exist with geometry for every frame', () => {
  for (const kind of Object.keys(SHEN_SHEETS) as ShenAnimation[]) {
    const sheet = SHEN_SHEETS[kind];
    const image = spriteImageHeader(readFileSync(new URL('../public' + sheet.src, import.meta.url)));
    assert.equal(image.width, 2048);
    assert.equal(image.height, sheet.height);
    assert.equal(image.alpha, true, 'RGBA sprites must preserve transparency');
    assert.equal(image.format, ['attack', 'skill'].includes(kind) ? 'png' : 'webp');
    let next = 0;
    for (let i = 0; i < sheet.footY.length; i++) {
      const frame = getShenFrame({ kind, frame: i }, 0);
      assert.equal(frame.sx, next, kind);
      next += frame.sw;
      assert.ok(frame.anchorX > 0 && frame.anchorX < frame.sw);
      assert.ok(frame.footY > 0 && frame.footY <= sheet.height);
    }
    assert.equal(next, 2048);
  }
});

test('Shen selects attack, skill, hit, idle, run, and physical jump/landing poses', () => {
  const p = { onGround: true, vx: 0, vy: 0, hitFlashTimer: 0 };
  const s = { actionTimer: 0, actionDuration: 1, actionKind: 'none', hurtAnimTimer: 0, shenLandingTimer: 0 };
  assert.equal(selectShenPose(p, s).kind, 'idle');
  assert.equal(selectShenPose({ ...p, vx: 85 }, s).kind, 'move');
  for (const [vy, frame] of [[-650, 0], [-390, 1], [-100, 2], [0, 3], [290, 4]]) {
    assert.deepEqual(selectShenPose({ ...p, onGround: false, vy }, s), { kind: 'jump', frame });
  }
  assert.deepEqual(selectShenPose(p, { ...s, shenLandingTimer: 0.08 }), { kind: 'jump', frame: 5 });
  assert.equal(selectShenPose(p, { ...s, actionTimer: 0.2, actionKind: 'basic' }).kind, 'attack');
  assert.equal(selectShenPose(p, { ...s, actionTimer: 0.2, actionKind: 'q' }).kind, 'skill');
  assert.equal(selectShenPose(p, { ...s, actionTimer: 0.2, actionKind: 'q', hurtAnimTimer: 0.2 }).kind, 'hit');
});

test('Shen run cycle advances by movement and loops through both planted-leg poses', () => {
  const p = { onGround: true, vx: 90, vy: 0, hitFlashTimer: 0 };
  const s = { actionTimer: 0, actionDuration: 1, actionKind: 'none', hurtAnimTimer: 0, shenRunDistance: 0 };
  const phases = Array.from({ length: 7 }, (_, i) => {
    s.shenRunDistance = advanceShenRunDistance(0, SHEN_RUN_CYCLE_DISTANCE * i / 6 + 0.00001);
    return getShenRunLayers(selectShenPose(p, s), 1000, 2048, 3072).legs.index;
  });
  assert.deepEqual(phases, [0, 1, 2, 3, 4, 5, 0]);
  assert.equal(advanceShenRunDistance(10, 0), 10);
  assert.equal(advanceShenRunDistance(10, -7), 17);
});

test('Shen only changes leg frames through the run loop, keeping the same hand-seal frame', () => {
  const png = readFileSync(new URL('../public' + SHEN_RUN_LEGS_SRC, import.meta.url));
  assert.equal(png.readUInt32BE(16), 3072);
  assert.equal(png.readUInt32BE(20), 535);
  const sequence = [0, 1, 2, 3, 4, 5].map(frame => getShenRunLayers({ kind: 'move', frame }, 0, 2048, 3072));
  assert.deepEqual(sequence.map(part => part.legs.index), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(sequence.map(part => part.torso.sx), [1024, 1024, 1024, 1024, 1024, 1024]);
  assert.ok(sequence.every(part => part.torso.footY === part.legs.footY));
});


test('Shen jump stabilizes his belt across folded poses and clips neither foot through the floor', () => {
  const measuredHipY = [315, 282, 189, 156, 260];
  measuredHipY.forEach((hipY, frame) => {
    const f = getShenFrame({ kind: 'jump', frame }, 0);
    assert.equal(getShenAirborneAnchor(f, 0.31, Infinity) - hipY, 110);
    assert.ok((f.footY - getShenAirborneAnchor(f, 0.31, 3)) * 0.31 <= 3.0001);
  });
});

test('Shen Q spirit pips alternate behind/in front without moving the surviving pips when one is consumed', () => {
  const t = 0.05;
  const before = getShenQBladeOrbit(0, 0, t, 3);
  assert.ok(before.some(orb => orb.behind) && before.some(orb => !orb.behind));
  assert.deepEqual(getShenQBladeOrbit(0, 0, t, 2), before.slice(0, 2));
  const halfTurn = getShenQBladeOrbit(0, 0, t + Math.PI / 4, 3);
  for (let i = 0; i < 3; i++) assert.notEqual(halfTurn[i].behind, before[i].behind);
});

test('Shen fabric trails behind with speed and ripples without moving its anchors', () => {
  for (const [band, anchor] of [['scarf', 320], ['sash', 176]] as const) {
    for (const t of [0, .07, .16, .25, 1]) {
      const root = shenFabricOffset(anchor, anchor, 320, t, band);
      assert.equal(Math.abs(root.x), 0);
      assert.equal(Math.abs(root.y), 0);
      const atRest = shenFabricOffset(anchor - 90, anchor, 0, t, band);
      assert.equal(Math.abs(atRest.x), 0);
      assert.equal(Math.abs(atRest.y), 0);
      const walking = shenFabricOffset(anchor - 90, anchor, 160, t, band);
      const running = shenFabricOffset(anchor - 90, anchor, 320, t, band);
      assert.ok(running.x < walking.x && walking.x < 0);
    }
    assert.notEqual(shenFabricOffset(anchor - 100, anchor, 320, .02, band).y,
      shenFabricOffset(anchor - 100, anchor, 320, .19, band).y);
  }
});

test('Shen keeps the empowered last swing, then returns to sheathed steel without replacing the separate Spirit Blade', () => {
  assert.equal(shenWeaponPose(0,false),'sheathed');
  assert.equal(shenWeaponPose(0,true,false),'steel');
  assert.equal(shenWeaponPose(3,false),'spirit');
  assert.equal(shenWeaponPose(0,true,true),'spirit','last Q stack is consumed when the animation starts');
  assert.equal(shenWeaponPose(0,false,true),'sheathed');
  assert.notEqual(SHEN_SCABBARD_SRC,SHEN_SPIRIT_BLADE_SRC);
  for (const src of [SHEN_SCABBARD_SRC,SHEN_SPIRIT_BLADE_SRC]) {
    assert.match(readFileSync(new URL('../public'+src,import.meta.url),'utf8'),/^<svg /);
  }
});
