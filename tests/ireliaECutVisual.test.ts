import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawIreliaECutSprite, IRELIA_E_SLASH_SRC, ireliaECutVisualPose } from '../src/game/systems/ireliaECutVisual';

test('the supplied E slash uses eight valid, sequential sprite frames and then disappears', () => {
  const asset = readFileSync('public' + IRELIA_E_SLASH_SRC);
  assert.equal(asset.toString('ascii',8,12),'WEBP');
  const cut = {x1:0,y1:0,x2:200,y2:0,at:0};
  const frames = [0,.1,.2,.4,.55,.7,.84,.96].map(progress => ireliaECutVisualPose(cut,progress,90)!);
  assert.deepEqual(frames.map(pose => pose.index),[0,1,2,3,4,5,6,7]);
  for (const {frame:[x,y,w,h]} of frames) assert.ok(x+w<=1288 && y+h<=560);
  assert.equal(frames[3].width,200);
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
  assert.equal(calls[2][7],Math.hypot(cut.x2-cut.x1,cut.y2-cut.y1));
});
