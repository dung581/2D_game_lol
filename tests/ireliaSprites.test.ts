import assert from 'node:assert/strict';
import test from 'node:test';
import { existsSync } from 'node:fs';
import { IRELIA_DEFEAT_SECONDS, IRELIA_MODEL_SRC, ireliaDefeatAge, ireliaFrameIndex, ireliaFrameRect, selectIreliaPose } from '../src/game/systems/ireliaSprites';
import { CHAMPION_PORTRAITS } from '../src/game/worldData';

test('Irelia cycles all eight frames and slides through jump by vertical speed', () => {
  for (const [pose, fps] of [['idle', 7], ['run', 12]] as const) {
    assert.deepEqual(Array.from({ length: 8 }, (_, i) => ireliaFrameIndex(pose, (i + 0.25) / fps)), [0,1,2,3,4,5,6,7]);
    assert.equal(ireliaFrameIndex(pose, 8.25 / fps), 0);
  }
  assert.deepEqual([-620,-550,-450,-200,0,200,410,520].map(v => ireliaFrameIndex('jump', 0, v)), [0,1,2,3,4,5,6,7]);
  assert.equal(ireliaFrameIndex('die', 0, 0, -1), 0);
  assert.equal(ireliaFrameIndex('die', 0, 0, IRELIA_DEFEAT_SECONDS + 1), 7);
});

test('Irelia uses one pixel scale across poses and reads only in-bounds frames', () => {
  for (const pose of ['idle', 'run', 'jump', 'die'] as const) {
    for (let i = 0; i < 8; i++) {
      const r = ireliaFrameRect(pose, i, 88);
      assert.ok(r.sx >= 0 && r.sy >= 0 && r.sx + r.sw <= 2172 && r.sy + r.sh <= 724);
      assert.equal(r.dw / r.sw, 88 / 272);
      assert.ok(r.dx < 0 && r.dy < 0);
    }
    assert.ok(existsSync('public/assets/irelia/model/irelia-' + pose + '.webp'));
  }
  assert.equal(CHAMPION_PORTRAITS.irelia, '/assets/aistudio/image_a3e267bf.png');
  assert.ok(existsSync('public' + IRELIA_MODEL_SRC));
  assert.equal(existsSync('public/assets/ionia-allies/irelia.webp'), false);
});

test('Irelia prioritizes defeat, hit and cast without changing combat state', () => {
  assert.equal(selectIreliaPose({ defeatAge: 0, hit: true, active: true }), 'die');
  assert.equal(selectIreliaPose({ hit: true, active: true }), 'hit');
  assert.equal(selectIreliaPose({ active: true, onGround: false }), 'cast');
  assert.equal(selectIreliaPose({ onGround: false, running: true }), 'jump');
  assert.equal(selectIreliaPose({ running: true }), 'run');
  assert.equal(selectIreliaPose({}), 'idle');
  const entity = {};
  assert.equal(ireliaDefeatAge(entity, true, 7), 0);
  assert.equal(ireliaDefeatAge(entity, true, 7.5), 0.5);
  assert.equal(ireliaDefeatAge(entity, false, 8), undefined);
  assert.equal(ireliaDefeatAge(entity, true, 8.5), 0);
});

test('Irelia W keeps its cast body animation when hit rather than swapping to hit pose',()=>{
 assert.equal(selectIreliaPose({holdingW:true,active:true,hit:true}),'cast');
 assert.equal(selectIreliaPose({holdingW:true,active:true,hit:true,defeatAge:0}),'die');
});
