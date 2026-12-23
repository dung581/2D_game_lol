import { karmaHandOrigin, karmaProjectileFlight, karmaProjectileDeckOffset } from '../src/game/systems/karmaProjectileOrigin';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWindBridge, updateWindBridge, windBridgeBodyOffset, windBridgeDip, windBridgeSurfaceDip } from '../src/game/systems/windBridge';
import { YasuoGameEngine } from '../src/game/engine';
import { soundFX } from '../src/game/audio';
import { REGIONS } from '../src/game/worldData';

const dt = 1 / 120;
const deck = REGIONS.ionia_bridge.platforms.find((p) => p.style === 'bridge')!;
const center = deck.x + deck.w / 2;
const width = 40;
const standing = { x: center - width / 2, y: deck.y - 60, w: width, h: 60, onGround: true };

function measureLanding(speed: number) {
  const bridge = createWindBridge(deck);
  let peak = 0;
  for (let frame = 0; frame < 55; frame++) {
    updateWindBridge(bridge, standing, dt, frame === 0 ? speed : 0);
    peak = Math.max(peak, windBridgeDip(bridge, center));
  }
  return { bridge, peak };
}

test('walking load is light and landing harder bends the bridge visibly more', () => {
  const walk = measureLanding(0).peak;
  const low = measureLanding(250).peak;
  const high = measureLanding(920).peak;
  assert.ok(walk > 3 && walk < 6);
  assert.ok(low > walk + 1);
  assert.ok(high > low + 2 && high <= 14);
});

test('bridge anchors stay fixed, sprung deck settles, and air or off-deck feet are unaffected', () => {
  const { bridge } = measureLanding(920);
  assert.equal(windBridgeDip(bridge, deck.x), 0);
  assert.equal(windBridgeDip(bridge, deck.x + deck.w), 0);
  assert.equal(windBridgeBodyOffset(bridge, { ...standing, onGround: false }), 0);
  assert.equal(windBridgeBodyOffset(bridge, { ...standing, x: deck.x - 45 }), 0);
  assert.equal(windBridgeBodyOffset(bridge, standing), windBridgeDip(bridge, center));
  const airborne = { ...standing, onGround: false };
  let min = 0;
  for (let i = 0; i < 240; i++) {
    updateWindBridge(bridge, airborne, dt, 0);
    min = Math.min(min, windBridgeDip(bridge, center));
  }
  assert.ok(min < -0.35, 'rebounds upward a little after the load leaves');
  assert.ok(Math.abs(windBridgeDip(bridge, center)) < 0.03);
  assert.equal(deck.y, 620, 'art never rewrites collision');
});

test('real engine landing transfers fall speed to bridge drawing, but leaves player feet at physics floor', () => {
  const oldWindow = globalThis.window, oldImage = globalThis.Image;
  const muted = soundFX.isMuted();
  const noop = () => {};
  Object.assign(globalThis, { window: { innerWidth: 1280, innerHeight: 720, addEventListener: noop, removeEventListener: noop }, Image: class {} });
  soundFX.setMuted(true);
  const canvas = { clientWidth: 1280, clientHeight: 720, getContext: () => ({ setTransform: noop }) };
  const engine: any = new YasuoGameEngine(canvas as any, {
    onHudUpdate: noop, onGameStateChange: noop, onOpenNpc: noop, onToggleMap: noop, onToggleBag: noop,
  });
  try {
    engine.startNewGame();
    engine.loadRegion('ionia_bridge', { x: center - 20, y: deck.y - 180 });
    engine.state.enemies = [];
    const p = engine.state.player;
    p.onGround = false;
    p.vy = 0;
    for (let n = 0; n < 180 && !p.onGround; n++) engine.update(dt);
    assert.equal(p.onGround, true);
    assert.equal(p.y + p.h, deck.y);
    let peak = 0;
    for (let n = 0; n < 35; n++) {
      engine.update(dt);
      peak = Math.max(peak, windBridgeDip(engine.windBridge, p.x + p.w / 2));
    }
    assert.ok(peak > 7, `real landing produces a stronger dip; got ${peak}`);
    assert.equal(p.y + p.h, deck.y);
    engine.loadRegion('ionia_village');
    assert.equal(engine.windBridge, undefined);
  } finally {
    engine.destroy();
    soundFX.setMuted(muted);
    Object.assign(globalThis, { window: oldWindow, Image: oldImage });
  }
});

test('reference suspension deck visibly sags at rest without moving its anchors or collision plane', () => {
  const bridge = createWindBridge(deck,52);
  assert.equal(windBridgeSurfaceDip(bridge,deck.x),0);
  assert.equal(windBridgeSurfaceDip(bridge,deck.x+deck.w),0);
  assert.equal(windBridgeSurfaceDip(bridge,center),52);
  assert.equal(windBridgeBodyOffset(bridge,standing),52);
  assert.equal(standing.y+standing.h,deck.y);
  assert.equal(windBridgeBodyOffset(bridge,{...standing,onGround:false}),0);
  updateWindBridge(bridge,standing,dt,700);
  assert.ok(windBridgeSurfaceDip(bridge,center)>52);
});

test('Karma hand shot follows the rendered bridge at launch and target, not logical flat coordinates',()=>{
  const bridge=createWindBridge(deck,52);
  const source={...standing,x:center-200-width/2};
  const target={...standing,x:center+width/2};
  for(const facing of [-1,1] as const){
    const start=karmaHandOrigin(source,facing);
    assert.equal(start.x,source.x+source.w/2+31*facing);
    assert.equal(start.y,deck.y-53);
    const flight=karmaProjectileFlight(source,start,target);
    const end={x:target.x+target.w/2,y:target.y+target.h/2};
    const startDip=windBridgeBodyOffset(bridge,source),endDip=windBridgeBodyOffset(bridge,target);
    assert.equal(karmaProjectileDeckOffset(bridge,flight,start),startDip);
    assert.equal(karmaProjectileDeckOffset(bridge,flight,end),endDip);
    assert.ok(Math.abs(karmaProjectileDeckOffset(bridge,flight,{x:(start.x+end.x)/2,y:(start.y+end.y)/2})-(startDip+endDip)/2)<1e-9);
    assert.equal(karmaProjectileDeckOffset(bridge,flight,end,{...target,onGround:false}),0);
    const airborne=karmaProjectileFlight({...source,onGround:false},start);
    assert.equal(karmaProjectileDeckOffset(bridge,airborne,start),0);
  }
});
