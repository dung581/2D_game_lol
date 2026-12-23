import { spriteImageHeader } from './helpers/spriteImageHeader';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { IRELIA_BASIC_BODY_SRC, ireliaBasicBodyFrame, ireliaBasicBodyIndex } from '../src/game/systems/ireliaBasicSheets';
import { ireliaPixelPlacement, sharpenIreliaPixels } from '../src/game/systems/ireliaSpriteClarity';

test('each Irelia strike uses all eight registered frames on its own atlas', () => {
  const stages = [0, .18, .30, .40, .49, .58, .72, .9];
  assert.deepEqual(stages.map(ireliaBasicBodyIndex), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.notEqual(IRELIA_BASIC_BODY_SRC.down, IRELIA_BASIC_BODY_SRC.up);
  for (const swing of ['down', 'up'] as const) {
    const source = readFileSync('public' + IRELIA_BASIC_BODY_SRC[swing]);
    const { width, height, alpha, format } = spriteImageHeader(source);
    assert.equal(format, 'webp');
    assert.ok(alpha);
    const frames = stages.map(p => ireliaBasicBodyFrame(swing, p, 88));
    assert.equal(new Set(frames.map(f => f.sx + ',' + f.sy)).size, 8);
    for (const f of frames) {
      assert.ok(f.sx >= 0 && f.sy >= 0 && f.sx + f.sw <= width && f.sy + f.sh <= height);
      assert.ok(f.dx < 0 && f.dy < 0);
      assert.ok(Math.abs(f.dh / f.sh - frames[0].dw / frames[0].sw) < 1e-9);
    }
    assert.equal(-frames[0].dy, -frames[1].dy, 'first hop is registered to the standing floor, below the airborne boots');
  }
});

test('Irelia clarity pass increases interior detail without giving transparent silhouettes halos', () => {
  const w = 5, h = 5;
  const pixels = new Uint8ClampedArray(w*h*4);
  for (let i = 0; i < w*h; i++) pixels.set([100,100,100,255], i*4);
  pixels.set([145,145,145,255], 12*4);
  pixels.set([0,0,0,0], 6*4);
  sharpenIreliaPixels(pixels,w,h);
  assert.ok(pixels[12*4] > 145);
  assert.deepEqual([...pixels.slice(6*4,7*4)], [0,0,0,0]);
  assert.deepEqual([...pixels.slice(7*4,8*4)], [100,100,100,255]);
});

test('Irelia cached frames land on physical pixels at normal and mirrored DPR values', () => {
  const r = ireliaBasicBodyFrame('down', .4, 88);
  for (const dpr of [1, 1.25, 2]) for (const facing of [1, -1]) {
    const t = {a:dpr*facing, b:0, c:0, d:dpr, e:90.7, f:110.34};
    const w = Math.round(r.dw*dpr), h = Math.round(r.dh*dpr);
    const [x,y,dw,dh] = ireliaPixelPlacement(r,t,w,h);
    assert.ok(Math.abs(x*t.a+t.e-Math.round(x*t.a+t.e)) < 1e-9);
    assert.ok(Math.abs(y*t.d+t.f-Math.round(y*t.d+t.f)) < 1e-9);
    assert.ok(Math.abs(dw*dpr-w) < 1e-9 && Math.abs(dh*dpr-h) < 1e-9);
    assert.ok(Math.abs(x-r.dx)*dpr <= .501 && Math.abs(y-r.dy)*dpr <= .501);
    assert.deepEqual(ireliaPixelPlacement(r,{...t,c:.1},w,h),[r.dx,r.dy,r.dw,r.dh]);
  }
});
