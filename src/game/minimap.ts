import { RegionId } from './types';
import { REGIONS } from './worldData';

export const MINIMAP_SIZE = { width: 240, height: 240, left: 19, right: 221, groundY: 197 } as const;

export interface MinimapSegment {
  id: string;
  kind: 'ground' | 'ledge';
  worldStartX: number;
  worldEndX: number;
  worldFootY: number;
  mapStartX: number;
  mapEndX: number;
}

export interface MinimapConnector {
  fromId: string;
  toId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

export interface MinimapMarker {
  id: string;
  kind: 'entrance' | 'portal' | 'rest' | 'boss' | 'enemy' | 'training' | 'npc';
  label: string;
  x: number;
  y: number;
  zone?: { startX: number; endX: number };
}

export interface RegionSchematic {
  regionId: RegionId;
  worldWidth: number;
  groundFootY: number;
  segments: MinimapSegment[];
  connectors: MinimapConnector[];
  markers: MinimapMarker[];
}

export interface MinimapPlayerWorldPosition {
  x: number;
  footY: number;
  onGround: boolean;
}

export interface MinimapPlayerPoint {
  laneId: string;
  x: number;
  y: number;
}

const MAX_REACHABLE_RISE = 190;
const MAX_REACHABLE_GAP = 170;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function intervalGap(a: MinimapSegment, b: MinimapSegment): number {
  return Math.max(0, a.worldStartX - b.worldEndX, b.worldStartX - a.worldEndX);
}

function mapPoint(worldX: number, worldFootY: number, worldWidth: number, groundFootY: number): { x: number; y: number } {
  const progress = clamp(worldX / worldWidth, 0, 1);
  const routeY = MINIMAP_SIZE.groundY - 151 * progress +
    12 * Math.sin(progress * Math.PI * 2) + 8 * Math.sin(progress * Math.PI * 4);
  return {
    x: MINIMAP_SIZE.left + progress * (MINIMAP_SIZE.right - MINIMAP_SIZE.left),
    y: routeY - Math.min(34, Math.max(0, groundFootY - worldFootY) * 0.12),
  };
}

export function pointOnMinimapSegment(schematic: RegionSchematic, segment: MinimapSegment, worldX: number): { x: number; y: number } {
  return mapPoint(clamp(worldX, segment.worldStartX, segment.worldEndX), segment.worldFootY,
    schematic.worldWidth, schematic.groundFootY);
}

export function buildRegionSchematic(regionId: RegionId): RegionSchematic {
  const region = REGIONS[regionId];
  const mapAt = (worldX: number, footY = region.groundY) => mapPoint(worldX, footY, region.width, region.groundY);
  const mapX = (worldX: number) => mapAt(worldX).x;
  const ground = region.platforms.find((platform) => !platform.oneWay && platform.y === region.groundY);
  if (!ground) throw new Error(`No ground corridor for minimap region ${regionId}`);

  const makeSegment = (id: string, kind: MinimapSegment['kind'], x: number, width: number, footY: number): MinimapSegment => ({
    id,
    kind,
    worldStartX: x,
    worldEndX: x + width,
    worldFootY: footY,
    mapStartX: mapX(x),
    mapEndX: mapX(x + width),
  });

  const groundSegment = makeSegment('ground', 'ground', ground.x, ground.w, ground.y);
  const ledges = region.platforms
    .map((platform, index) => ({ platform, index }))
    .filter(({ platform }) => platform.oneWay)
    .map(({ platform, index }) => makeSegment(`ledge-${index}`, 'ledge', platform.x, platform.w, platform.y))
    .sort((a, b) => b.worldFootY - a.worldFootY);

  const segments = [groundSegment, ...ledges];
  const connected = [groundSegment];
  const connectors: MinimapConnector[] = [];
  for (const ledge of ledges) {
    // A dotted link represents a reachable jump, never an invented corridor.
    const support = connected
      .filter((candidate) => ledge.worldFootY < candidate.worldFootY &&
        candidate.worldFootY - ledge.worldFootY <= MAX_REACHABLE_RISE &&
        intervalGap(candidate, ledge) <= MAX_REACHABLE_GAP)
      .sort((a, b) => intervalGap(a, ledge) - intervalGap(b, ledge) ||
        a.worldFootY - ledge.worldFootY - (b.worldFootY - ledge.worldFootY))[0];
    if (!support) continue;

    const overlapStart = Math.max(support.worldStartX, ledge.worldStartX);
    const overlapEnd = Math.min(support.worldEndX, ledge.worldEndX);
    const supportX = overlapStart <= overlapEnd
      ? (overlapStart + overlapEnd) / 2
      : support.worldEndX < ledge.worldStartX ? support.worldEndX : support.worldStartX;
    const ledgeX = overlapStart <= overlapEnd
      ? supportX
      : support.worldEndX < ledge.worldStartX ? ledge.worldStartX : ledge.worldEndX;
    connectors.push({
      fromId: support.id,
      toId: ledge.id,
      fromX: mapX(supportX),
      fromY: mapAt(supportX, support.worldFootY).y,
      toX: mapX(ledgeX),
      toY: mapAt(ledgeX, ledge.worldFootY).y,
    });
    connected.push(ledge);
  }

  const markers: MinimapMarker[] = [
    { id: 'entrance', kind: 'entrance', label: 'Lối vào', ...mapAt(region.spawnX) },
    ...region.portals.map((portal) => ({
      id: portal.id,
      kind: 'portal' as const,
      label: `Cổng tới ${REGIONS[portal.targetRegion].name}`,
      ...mapAt(portal.x),
    })),
    ...region.spawns.filter((spawn) => spawn.kind.startsWith('boss_')).map((spawn) => ({
      id: spawn.kind,
      kind: 'boss' as const,
      label: 'Khu vực boss',
      ...mapAt(spawn.x, spawn.y),
      zone: { startX: mapX(spawn.patrolMinX), endX: mapX(spawn.patrolMaxX) },
    })),
    ...region.spawns.filter((spawn) => !spawn.kind.startsWith('boss_')).map((spawn, index) => ({
      id: `spawn-${index}`,
      kind: (spawn.kind === 'dummy' ? 'training' : 'enemy') as MinimapMarker['kind'],
      label: spawn.kind === 'dummy' ? 'Bù nhìn tập kiếm' : 'Kẻ địch',
      ...mapAt(spawn.x, spawn.y),
    })),
    ...region.npcs.filter((npc) => npc.id !== 'merchant_kenji' || !region.isSafeZone).map((npc) => ({
      id: npc.id,
      kind: 'npc' as const,
      label: npc.name,
      ...mapAt(npc.x),
    })),
  ];
  if (region.isSafeZone) {
    const restX = region.npcs.find((npc) => npc.id === 'merchant_kenji')?.x ?? region.spawnX;
    markers.push({ id: 'safe-zone', kind: 'rest', label: 'Khu an toàn', ...mapAt(restX) });
  }

  return { regionId, worldWidth: region.width, groundFootY: region.groundY, segments, connectors, markers };
}

const schematicCache = new Map<RegionId, RegionSchematic>();

export function getRegionSchematic(regionId: RegionId): RegionSchematic {
  let schematic = schematicCache.get(regionId);
  if (!schematic) {
    schematic = buildRegionSchematic(regionId);
    schematicCache.set(regionId, schematic);
  }
  return schematic;
}

export function resolveMinimapPlayerPoint(
  schematic: RegionSchematic,
  player: MinimapPlayerWorldPosition,
  previousLaneId?: string,
): MinimapPlayerPoint {
  const groundedLane = player.onGround ? schematic.segments.find((segment) =>
    Math.abs(player.footY - segment.worldFootY) <= 3 &&
    player.x >= segment.worldStartX - 24 && player.x <= segment.worldEndX + 24
  ) : undefined;
  // Stay on the previous lane in mid-air. Landing, not a jump's Y movement,
  // is what establishes that the player has entered another route.
  const lane = groundedLane ?? schematic.segments.find((segment) => segment.id === previousLaneId) ?? schematic.segments[0];
  const progress = clamp((player.x - lane.worldStartX) / (lane.worldEndX - lane.worldStartX), 0, 1);
  return {
    laneId: lane.id,
    ...pointOnMinimapSegment(schematic, lane, lane.worldStartX + progress * (lane.worldEndX - lane.worldStartX)),
  };
}
