import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { drawYoneWSprite, getYoneWFrameIndex, YONE_W_CELL, YONE_W_DISPLAY_SCALE, YONE_W_FRAME_COUNT } from '../src/game/champions/yoneWSprite';
import { YONE_MOVES } from '../src/game/yone';

test('the W impact frame starts exactly at the existing strike; both sides share timing', () => {
  const { duration, strike } = YONE_MOVES.w;
  assert.equal(getYoneWFrameIndex(0, duration), 0);
  assert.equal(getYoneWFrameIndex(.08, duration), 1);
  assert.equal(getYoneWFrameIndex(strike.at - .001, duration), 2);
  assert.equal(getYoneWFrameIndex(strike.at, duration), 3);
  assert.equal(getYoneWFrameIndex(.275, duration), 4);
  assert.equal(getYoneWFrameIndex(duration, duration), 5);
  assert.equal(getYoneWFrameIndex(strike.at * 2, duration * 2), 3);
});

test('the W sheet draws one cell with the same pivot mirrored for left and right', () => {
  const sheet = {} as CanvasImageSource;
  for (const facing of [-1, 1] as const) {
    const calls: unknown[][] = [];
    const ctx = {
      save: () => {}, restore: () => {},
      translate: (...args: unknown[]) => calls.push(args),
      scale: (...args: unknown[]) => calls.push(args),
      drawImage: (...args: unknown[]) => calls.push(args),
    } as unknown as CanvasRenderingContext2D;
    drawYoneWSprite(ctx, sheet, 3, 100, 80, facing);
    const { width, height } = YONE_W_CELL;
    assert.deepEqual(calls, [[100, 83], [YONE_W_DISPLAY_SCALE * facing, YONE_W_DISPLAY_SCALE], [sheet, 0, height, width, height, -208, -456, width, height]]);
  }
});

test('the shipped W sheet is a lossless 3×2 WebP atlas', () => {
  const image = fs.readFileSync('public/assets/yone/w-diagonal.webp');
  assert.equal(image.toString('ascii', 0, 4), 'RIFF');
  assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8L');
  assert.equal(image[20], 0x2f);
  const size = image.readUInt32LE(21);
  assert.equal(1 + (size & 0x3fff), YONE_W_CELL.columns * YONE_W_CELL.width);
  assert.equal(1 + ((size >> 14) & 0x3fff), YONE_W_FRAME_COUNT / YONE_W_CELL.columns * YONE_W_CELL.height);
});

import { drawYoneWIdleRig } from '../src/game/champions/yoneWIdleRig';
import { YONE_FRAMES } from '../src/game/yoneFrames';

test('W uses the unchanged Idle cell and scale for the character, including mirrored strikes', () => {
  const atlas = {} as CanvasImageSource;
  const [sx, sy, w, h, center] = YONE_FRAMES.idle[0];
  for (const frame of [0, 1, 2, 3, 4, 5]) {
    for (const facing of [-1, 1] as const) {
      const draws: unknown[][] = [];
      const transforms: unknown[][] = [];
      const ctx = {
        save() {}, restore() {}, rotate() {}, beginPath() {}, moveTo() {}, lineTo() {},
        closePath() {}, rect() {}, clip() {}, bezierCurveTo() {}, quadraticCurveTo() {}, fill() {},
        createLinearGradient: () => ({ addColorStop() {} }),
        translate: (...args: unknown[]) => transforms.push(args),
        scale: (...args: unknown[]) => transforms.push(args),
        drawImage: (...args: unknown[]) => draws.push(args),
      } as unknown as CanvasRenderingContext2D;
      drawYoneWIdleRig(ctx, atlas, frame, 100, 80, facing);
      assert.deepEqual(transforms.slice(0, 3), [[100, 83], [facing * .57, .57], [-center, -h]]);
      assert.equal(draws.length, frame === 0 || frame === 5 ? 1 : 3);
      for (const draw of draws) assert.deepEqual(draw, [atlas, sx, sy, w, h, 0, 0, w, h]);
    }
  }
});
