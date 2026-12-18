import React from 'react';
import { getRegionSchematic, MINIMAP_SIZE, MinimapMarker, pointOnMinimapSegment } from '../game/minimap';
import { RegionId } from '../game/types';
import { REGIONS } from '../game/worldData';

interface MinimapProps {
  regionId: RegionId;
  player: { x: number; y: number };
}

function MapMarker({ marker }: { marker: MinimapMarker }) {
  const danger = marker.kind === 'boss' || marker.kind === 'enemy';
  return (
    <g transform={`translate(${marker.x} ${marker.y})`}>
      <title>{marker.label}</title>
      {marker.kind === 'entrance' && <path d="M-5 3V-7Q0-14 5-7V3M-7 3H7" fill="none" stroke="#26443a" strokeWidth="2" />}
      {marker.kind === 'portal' && <g fill="none" stroke="#126b6a" strokeWidth="2"><ellipse cy="-3" rx="5" ry="8" /><path d="M-7 5H7" /></g>}
      {marker.kind === 'rest' && <path d="M-7 4L0-8 7 4ZM-2 4V0H2V4" fill="#a6653c" stroke="#473224" strokeWidth="1.5" />}
      {marker.kind === 'npc' && <circle cy="-2" r="3" fill="#668c4e" stroke="#faf1cf" strokeWidth="1.2" />}
      {marker.kind === 'training' && <path d="M-4-6H4V3H-4ZM0-6V-10" fill="#9a6a40" stroke="#4a3425" strokeWidth="1.2" />}
      {danger && <path d="M-4-7L4 1M4-7L-4 1" stroke={marker.kind === 'boss' ? '#ae283a' : '#956334'} strokeWidth="2.5" strokeLinecap="round" />}
    </g>
  );
}

export const Minimap: React.FC<MinimapProps> = ({ regionId, player }) => {
  const schematic = getRegionSchematic(regionId);
  const region = REGIONS[regionId];
  const ground = schematic.segments.find((segment) => segment.kind === 'ground');
  const route = (segment: typeof schematic.segments[number]) => Array.from({ length: 26 }, (_, index) => {
    const x = segment.worldStartX + (segment.worldEndX - segment.worldStartX) * index / 25;
    const point = pointOnMinimapSegment(schematic, segment, x);
    return `${point.x},${point.y}`;
  }).join(' ');

  return (
    <section aria-label={`Sơ đồ đường đi ${region.name}`} className="w-full border-4 border-[#6b442a] bg-[#d1c3a2] shadow-inner">
      <div className="border-b border-[#866748] bg-[#ae8a5f] px-3 py-1 font-display text-sm font-bold text-[#281d18]">{region.name}</div>
      <svg viewBox={`0 0 ${MINIMAP_SIZE.width} ${MINIMAP_SIZE.height}`} className="block aspect-square w-full" role="img" aria-label={`Đường đi ${region.name}; chấm vàng là vị trí nhân vật`}>
        <defs>
          <pattern id="map-grain" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="3" cy="5" r=".6" fill="#695d49" opacity=".35" /><circle cx="15" cy="13" r=".7" fill="#695d49" opacity=".25" /></pattern>
          <radialGradient id="map-player-glow"><stop stopColor="#ffd32a" stopOpacity=".85" /><stop offset="1" stopColor="#ffd32a" stopOpacity="0" /></radialGradient>
        </defs>
        <rect width="240" height="240" fill="#d7c8a8" />
        <rect width="240" height="240" fill="url(#map-grain)" />
        <path d="M0 29 Q49 7 83 34 T161 27 T240 44 L240 0H0Z" fill="#8a9b76" opacity=".45" />
        <path d="M0 139 Q44 119 75 150 T152 158 T240 130 L240 240H0Z" fill="#9b9577" opacity=".36" />
        <path d="M-10 67 Q60 82 93 55 T176 79 T250 60" fill="none" stroke="#8dada6" strokeWidth="15" opacity=".6" />
        <path d="M-10 67 Q60 82 93 55 T176 79 T250 60" fill="none" stroke="#c6d7c5" strokeWidth="5" opacity=".7" />
        <path d="M8 205l19-29 16 29m-22 0 19-25 15 25m138-102 18-28 18 28m-26 0 16-23 15 23" fill="none" stroke="#796f5d" strokeWidth="2.5" opacity=".6" />
        {[24, 47, 77, 171, 193, 218].map((x, index) => <g key={x} transform={`translate(${x} ${index % 2 ? 117 : 37})`} fill="#607b50" opacity=".7"><ellipse rx="6" ry="11" /><ellipse cx="6" cy="6" rx="5" ry="8" /></g>)}
        {schematic.markers.filter((marker) => marker.zone).map((marker) => <rect key={`${marker.id}-zone`} x={marker.zone!.startX} y={marker.y - 6} width={marker.zone!.endX - marker.zone!.startX} height="12" rx="4" fill="#a52b35" fillOpacity=".18" stroke="#a52b35" strokeOpacity=".5" strokeDasharray="2 2" />)}
        {ground && <polyline points={route(ground)} fill="none" stroke="#eee2c6" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />}
        {schematic.connectors.map((connector) => <line key={`${connector.fromId}-${connector.toId}`} x1={connector.fromX} y1={connector.fromY} x2={connector.toX} y2={connector.toY} stroke="#fff7dc" strokeWidth="5" strokeDasharray="2 4" />)}
        {schematic.segments.map((segment) => <polyline key={segment.id} points={route(segment)} fill="none" stroke={segment.kind === 'ground' ? '#664f3d' : '#536f63'} strokeWidth={segment.kind === 'ground' ? 2.5 : 2} strokeDasharray={segment.kind === 'ledge' ? '2 3' : undefined} strokeLinecap="round" strokeLinejoin="round" />)}
        {schematic.markers.map((marker) => <MapMarker key={marker.id} marker={marker} />)}
        <g aria-hidden="true"><circle cx={player.x} cy={player.y} r="10" fill="url(#map-player-glow)" /><circle cx={player.x} cy={player.y} r="4" fill="#f7bd20" stroke="#fff9d7" strokeWidth="1.5" /></g>
      </svg>
      <div className="border-t border-[#866748] bg-[#c2a982] px-2 py-1 text-center text-[10px] text-[#38281d]">● Vị trí hiện tại · ⨯ Kẻ địch · ◯ Cổng</div>
    </section>
  );
};
