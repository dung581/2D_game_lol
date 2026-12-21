import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawReferenceRavineRock } from '../src/game/systems/referenceRavine';
import { REGIONS } from '../src/game/worldData';

test('Đèo Gió summit draws broad rock panels over the full collision surface, not a stretched edge', () => {
  const before = globalThis.Image;
  const widths: number[][] = [];
  const context = {
    drawImage(_img: unknown, ...geometry: number[]) { widths.push(geometry); },
    save() {}, restore() {}, translate() {}, scale() {},
  } as unknown as CanvasRenderingContext2D;
  globalThis.Image = class {
    complete = true;
    naturalWidth = 398;
    naturalHeight = 270;
  } as unknown as typeof Image;
  try {
    const summit = REGIONS.wasteland_prologue.platforms[6];
    assert.ok(drawReferenceRavineRock(context, summit, 6));
    const [lip, ...panels] = widths;
    assert.ok(panels.length > 1);
    assert.ok(panels.every(panel => panel[2] >= 150 && panel[6] <= 400));
    assert.ok(Math.abs(lip[2] + panels.reduce((sum, panel) => sum + panel[6], 0) - summit.w) < 0.01);
  } finally {
    globalThis.Image = before;
  }
});
