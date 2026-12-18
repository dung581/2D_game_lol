import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRegionSchematic, resolveMinimapPlayerPoint } from '../src/game/minimap';
import { REGION_ORDER, REGIONS } from '../src/game/worldData';

test('every drawn route and destination comes from its level data', () => {
  for (const regionId of REGION_ORDER) {
    const region = REGIONS[regionId];
    const schematic = buildRegionSchematic(regionId);
    assert.equal(schematic.segments.length, region.platforms.length);
    for (const segment of schematic.segments) {
      assert.ok(region.platforms.some((platform) =>
        platform.x === segment.worldStartX && platform.x + platform.w === segment.worldEndX &&
        platform.y === segment.worldFootY));
    }
    assert.equal(schematic.markers.filter((marker) => marker.kind === 'portal').length, region.portals.length);
    assert.equal(schematic.markers.filter((marker) => marker.kind === 'boss').length,
      region.spawns.filter((spawn) => spawn.kind.startsWith('boss_')).length);
  }
});

test('the player marker travels from the village gate toward the safe area in world order', () => {
  const schematic = buildRegionSchematic('ionia_village');
  const at = (x: number) => resolveMinimapPlayerPoint(schematic, { x, footY: 700, onGround: true }, 'ground');
  const gate = at(1760);
  const midway = at(1300);
  const safeArea = at(860);
  assert.ok(gate.x > midway.x && midway.x > safeArea.x);
  assert.ok(gate.y < safeArea.y);
});

test('jumping at the same X keeps the marker on its lane until the player lands', () => {
  const schematic = buildRegionSchematic('ionia_forest');
  const ground = resolveMinimapPlayerPoint(schematic, { x: 450, footY: 700, onGround: true });
  const jumping = resolveMinimapPlayerPoint(schematic, { x: 450, footY: 570, onGround: false }, ground.laneId);
  const landed = resolveMinimapPlayerPoint(schematic, { x: 450, footY: 560, onGround: true }, jumping.laneId);
  assert.equal(jumping.laneId, 'ground');
  assert.equal(jumping.x, ground.x);
  assert.equal(jumping.y, ground.y);
  assert.equal(landed.laneId, 'ledge-1');
  assert.ok(landed.y < ground.y);
});

test('high ledge connects through a reachable lower ledge, not straight to the ground', () => {
  const schematic = buildRegionSchematic('ionia_forest');
  const upper = schematic.segments.find((segment) => segment.worldStartX === 680);
  assert.ok(upper);
  const route = schematic.connectors.find((connector) => connector.toId === upper.id);
  assert.ok(route);
  assert.equal(route.fromId, 'ledge-1');
});
