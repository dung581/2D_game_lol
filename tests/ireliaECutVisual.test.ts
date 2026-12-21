import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawIreliaECutSprite, IRELIA_E_SLASH_SRC, ireliaECutVisualPose, sampleIreliaETrace, IRELIA_E_TRACE_TRAVEL_SECONDS } from '../src/game/systems/ireliaECutVisual';

test('the supplied E slash uses eight valid, sequential sprite frames and then disappears', () => {
  const asset = readFileSync('public' + IRELIA_E_SLASH_SRC);
  assert.equal(asset.toString('ascii',8,12),'WEBP');
  const cut = {x1:0,y1:0,x2:200,y2:0,at:0};
  const frames = [0,.1,.2,.4,.55,.7,.84,.96].map(progress => ireliaECutVisualPose(cut,progress,90)!);
  assert.deepEqual(frames.map(pose => pose.index),[0,1,2,3,4,5,6,7]);
  for (const {frame:[x,y,w,h]} of frames) assert.ok(x+w<=2048 && y+h<=682);
  const full = frames[3];
  assert.ok(Math.abs(full.x + full.width * 24 / 256) < 1e-9);
  assert.ok(Math.abs(full.x + full.width * 236 / 256 - 200) < 1e-9);
  assert.ok(Math.abs(full.y + full.height * (340 - 288) / 224) < 1e-9);
  for (const fading of frames.slice(4)) {
    assert.equal(fading.x,full.x);
    assert.equal(fading.y,full.y);
  }
  assert.ok(frames[7].alpha < frames[3].alpha);
  assert.equal(ireliaECutVisualPose(cut,1,90),undefined);
});

test('E slash draw rotates through the exact E1 to E2 angle in either direction', () => {
  const cut = {x1:220,y1:80,x2:40,y2:200,at:0};
  const calls: unknown[][] = [];
  const ctx = {
    save(){}, restore(){}, globalAlpha:1,
    translate(...args: number[]) { calls.push(['translate',...args]); },
    rotate(angle: number) { calls.push(['rotate',angle]); },
    drawImage(_image: unknown, ...args: number[]) { calls.push(['drawImage',...args]); }
  } as unknown as CanvasRenderingContext2D;
  drawIreliaECutSprite(ctx, {} as HTMLImageElement, cut, .4, 90);
  assert.deepEqual(calls[0],['translate',cut.x1,cut.y1]);
  assert.deepEqual(calls[1],['rotate',Math.atan2(cut.y2-cut.y1,cut.x2-cut.x1)]);
  assert.ok(Math.abs(Number(calls[2][7]) * 212 / 256 - Math.hypot(cut.x2-cut.x1,cut.y2-cut.y1)) < 1e-9);
});

test('both E traces build toward halfway, accelerate outward and fade after reaching the ends', () => {
  const d = IRELIA_E_TRACE_TRAVEL_SECONDS;
  const at = (t: number) => sampleIreliaETrace(t)!;
  assert.ok(at(d * .50).fraction < .35, 'first half of the time reveals less than half of the trace');
  assert.ok(Math.abs(at(d * .66).fraction - .50) < .04);
  assert.ok((at(d).fraction - at(d * .75).fraction) > (at(d * .25).fraction - at(0).fraction) * 2);
  assert.equal(at(d).fraction, 1);
  assert.equal(at(d + .10).fraction, 1);
  assert.ok(at(d + .10).fade > 0);
  assert.equal(sampleIreliaETrace(d + .2), undefined);
});
