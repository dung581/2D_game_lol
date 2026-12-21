import assert from 'node:assert/strict';
import test from 'node:test';
import { drawYoneWShield, sampleYoneWShield } from '../src/game/champions/yoneWShield';

test('W shield art runs all six phases only while an actual shield remains', () => {
  assert.deepEqual([2, 1.9, 1.81, 1.74, 1, .1]
    .map(time => sampleYoneWShield(50, time)?.frame), [0, 1, 2, 3, 4, 5]);
  assert.ok(sampleYoneWShield(50, .01)!.alpha < sampleYoneWShield(50, .15)!.alpha);
  assert.equal(sampleYoneWShield(0, 1), null);
  assert.equal(sampleYoneWShield(50, 0), null);
  const first = sampleYoneWShield(50, 1.5)!;
  const mid = sampleYoneWShield(50, 1)!;
  const late = sampleYoneWShield(50, .5)!;
  assert.equal(first.frame, mid.frame);
  assert.equal(mid.frame, late.frame);
  assert.ok(first.rotation < mid.rotation && mid.rotation < late.rotation);
});

test('shield sprite is centered on Yone and not drawn after depletion', () => {
  const calls: unknown[][] = [];
  const transforms: unknown[][] = [];
  const ctx = { globalAlpha: 1, save() {}, restore() {}, translate(...args: number[]) { transforms.push(args); }, rotate(angle: number) { transforms.push([angle]); }, drawImage(...args: unknown[]) { calls.push(args); } } as unknown as CanvasRenderingContext2D;
  const image = {} as CanvasImageSource;
  assert.ok(drawYoneWShield(ctx, image, 50, 1.74, 400, 270));
  assert.deepEqual(transforms[0], [400, 226]);
  assert.ok((transforms[1][0] as number) > 0);
  assert.deepEqual(calls[0], [image, 0, 400, 400, 400, -63, -63, 126, 126]);
  assert.equal(drawYoneWShield(ctx, image, 0, 1, 400, 270), false);
  assert.equal(calls.length, 1);
});
