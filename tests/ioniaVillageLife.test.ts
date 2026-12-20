import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawIoniaVillageLife, getVillageButterflyWorldPosition, getVillagePetalWorldPosition } from '../src/game/systems/ioniaVillageLife';

test('a jumping camera scrolls the same butterflies and petals by the camera offset', () => {
  const savedImage = globalThis.Image;
  Object.assign(globalThis, { Image: class {} });
  try {
    const width = 1900, ground = 700, time = 1, dx = 80, dy = 120;
    const origins: Array<[number, number]> = [];
    const ctx = new Proxy({}, {
      get: (_target, key) => key === 'translate'
        ? (x: number, y: number) => origins.push([x, y])
        : () => {},
    }) as CanvasRenderingContext2D;
    const petal = getVillagePetalWorldPosition(5, time, width, ground);
    const butterfly = getVillageButterflyWorldPosition(2, time, width, ground);
    const drawn = (x: number, y: number) => origins.some(([a, b]) => a === x && b === y);
    drawIoniaVillageLife(ctx, 1200, 780, 0, 0, ground, time, width);
    assert.ok(drawn(petal.x, petal.y));
    assert.ok(drawn(butterfly.x, butterfly.y));
    origins.length = 0;
    drawIoniaVillageLife(ctx, 1200, 780, dx, dy, ground, time, width);
    assert.ok(drawn(petal.x - dx, petal.y - dy));
    assert.ok(drawn(butterfly.x - dx, butterfly.y - dy));
  } finally {
    Object.assign(globalThis, { Image: savedImage });
  }
});
