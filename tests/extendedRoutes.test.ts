import assert from 'node:assert/strict';
import { test } from 'node:test';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import type { RegionId } from '../src/game/types';
import { REGIONS, REGION_ORDER } from '../src/game/worldData';

const beforeWidths = {
  wasteland_prologue: 2300, ionia_village: 1900, ionia_forest: 3000, noxus_bastion: 3100, shurima_ruins: 3200,
};
const beforeBossRightMargin = { ionia_forest: 420, noxus_bastion: 420, shurima_ruins: 440 };

test('each campaign route is one third longer with solid ground and valid spawn and portal positions', () => {
  for (const id of REGION_ORDER) {
    if (id === 'ionia_bridge') continue;
    const r = REGIONS[id];
    if (id==='ionia_wind_temple') assert.equal(r.width,2180);
    else if (id==='ionia_spirit_falls') assert.equal(r.width,2360);
    else if (id==='ionia_border_gate') assert.equal(r.width,2920);
    else assert.equal(r.width, beforeWidths[id] + Math.round(beforeWidths[id] / 3));
    if (id !== 'wasteland_prologue' && id !== 'ionia_wind_temple' && id !== 'ionia_spirit_falls' && id !== 'ionia_border_gate') assert.ok(r.platforms.some((p) => p.x === 0 && p.y === r.groundY && p.w === r.width && !p.oneWay));
    assert.ok(r.platforms.every((p) => p.x >= 0 && p.x + p.w <= r.width));
    assert.ok(r.npcs.every((n) => n.x > 0 && n.x < r.width));
    for (const p of r.portals) {
      assert.ok(p.x >= 0 && p.x <= r.width);
      assert.ok(p.targetX >= 0 && p.targetX < REGIONS[p.targetRegion].width);
    }
    for (const sp of r.spawns) {
      assert.ok(sp.patrolMinX <= sp.x && sp.x <= sp.patrolMaxX);
      assert.ok(r.platforms.some((p) => p.y === sp.y && sp.x >= p.x && sp.x < p.x + p.w));
    }
    if (id in beforeBossRightMargin) {
      const boss = r.spawns.filter((sp) => sp.kind.startsWith('boss_'));
      assert.equal(boss.length, 1);
      assert.equal(r.width - boss[0].x, beforeBossRightMargin[id as keyof typeof beforeBossRightMargin]);
    }
  }
  assert.equal(REGIONS.ionia_village.isSafeZone, true);
  assert.deepEqual(REGIONS.ionia_village.spawns.map((sp) => sp.kind), ['dummy']);
});

test('forward and return portals are moved with their routes and retain progression gates', () => {
  assert.equal(REGIONS.wasteland_prologue.portals[0].x, 2937);
  assert.equal(REGIONS.wasteland_prologue.portals[0].requiredQuestIndex, 1);
  const cases: Array<[RegionId, RegionId, number, number]> = [
    ['ionia_forest', 'ionia_village', 2273, 120],
    ['ionia_wind_temple', 'ionia_forest', 3780, 110],
    ['shurima_ruins', 'noxus_bastion', 3853, 160],
  ];
  for (const [from, to, targetX, distanceFromExit] of cases) {
    const back = REGIONS[from].portals.find((p) => p.targetRegion === to)!;
    const forward = REGIONS[to].portals.find((p) => p.targetRegion === from)!;
    assert.equal(back.targetX, targetX);
    assert.equal(forward.x - back.targetX, distanceFromExit);
    assert.equal(forward.targetX, REGIONS[from].spawnX);
  }
});

test('Yasuo can walk through the longer village and use the relocated forest gate', () => {
  const w = globalThis.window, img = globalThis.Image;
  const muted = soundFX.isMuted(), noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const canvas = { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) };
  const engine: any = new YasuoGameEngine(canvas as any, {
    onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop,
  });
  try {
    engine.startNewGame();
    engine.loadRegion('ionia_village');
    const state = engine.state;
    state.save.firstPotionGranted = true;
    state.save.level = 3;
    const portal = REGIONS.ionia_village.portals.find((gate) => gate.targetRegion === 'ionia_forest')!;
    engine.setTouchKey('ArrowRight', true);
    for (let i = 0; i < 1200 && state.player.x + state.player.w / 2 < portal.x - 32; i++) engine.update(1 / 120);
    engine.setTouchKey('ArrowRight', false);
    assert.ok(state.player.x > 1900, 'passed the old map edge');
    assert.ok(Math.abs(state.player.x + state.player.w / 2 - portal.x) <= 95);
    engine.triggerSkillFromUi('INTERACT');
    assert.equal(state.save.currentRegion, 'ionia_forest');
    assert.equal(state.player.x, portal.targetX);
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: w, Image: img });
  }
});

test('the wind temple route trends upward then downward, and its stone face can be crossed with one jump', () => {
  const w = globalThis.window, img=globalThis.Image;
  const muted=soundFX.isMuted(), noop=()=>{};
  Object.assign(globalThis,{window:{innerWidth:390,innerHeight:844,addEventListener:noop,removeEventListener:noop},Image:class{}});
  soundFX.setMuted(true);
  const engine:any=new YasuoGameEngine({clientWidth:390,clientHeight:844,getContext:()=>({setTransform:noop})} as any,{onHudUpdate:noop,onGameStateChange:noop,onOpenNpc:noop,onToggleMap:noop,onToggleBag:noop});
  try {
    engine.startNewGame();
    engine.loadRegion('ionia_wind_temple');
    const s=engine.state,p=s.player;
    s.enemies=[];
    Object.assign(p,{x:665,y:700-p.h,onGround:true,vx:0,vy:0});
    engine.setTouchKey('ArrowRight',true);
    for(let i=0;i<25;i++)engine.update(1/60);
    assert.ok(p.x+p.w<=715.001,'plateau stops ground movement without clipping');
    engine.setTouchKey('Space',true);
    for(let i=0;i<45;i++)engine.update(1/60);
    engine.setTouchKey('Space',false);
    assert.equal(p.y+p.h,645,'one jump reaches the crest');
    for(let i=0;i<150;i++)engine.update(1/60);
    engine.setTouchKey('ArrowRight',false);
    assert.ok(p.x>1400);
    assert.equal(p.y+p.h,750,'walk off the high courtyard to the valley below');
    assert.ok(p.x+p.w<=1920.001,'sealed gate cannot be walked through');
  } finally {
    engine.destroy();soundFX.setMuted(muted);Object.assign(globalThis,{window:w,Image:img});
  }
});
