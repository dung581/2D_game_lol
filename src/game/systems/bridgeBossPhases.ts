import { REGIONS } from '../worldData';
import type { BridgeAssist } from './bridgeEncounter';

export type AtakhanPhase = 1|2|3;
export const BRIDGE_PHASE_SCENE_SECONDS = 1.8;
export const BRIDGE_INTEGRITY_MAX = 100;
export const BRIDGE_INTEGRITY_LIMIT_SECONDS = 90;
export const BRIDGE_COLLAPSE_SECONDS = 1.25;
export const ATAKHAN_PHASE_LINES = {
  2: [
    {speaker:'Atakhan',text:'Các ngươi tưởng đã làm ta chùn bước?'},
    {speaker:'Shen',text:'Nhìn mặt cầu. Đừng đứng cùng một chỗ!'},
  ],
  3: [
    {speaker:'Atakhan',text:'Vậy thì cả cây cầu sẽ chìm theo các ngươi!'},
    {speaker:'Yasuo',text:'Giữ đội hình. Chờ hắn hở sườn!'},
  ],
} as const;

export function atakhanPhaseAt(hp:number,maxHp:number):AtakhanPhase {
  if (hp<=Math.ceil(maxHp/3)) return 3;
  if (hp<=Math.ceil(maxHp*2/3)) return 2;
  return 1;
}
export function bridgePhaseHpFloor(fight:BridgeAssist|undefined):number {
  if (fight?.phase===1) return Math.ceil(fight.enemy.maxHp*2/3);
  if (fight?.phase===2) return Math.ceil(fight.enemy.maxHp/3);
  return 0;
}
export function bridgeCinematicLocked(fight?:BridgeAssist):boolean {
  return !!fight && !fight.enemy.dead && (!fight.opened || !!fight.phaseScene || !!fight.collapse);
}


// Keep both sides inside the rope span; do not affect free traversal or outro.
export function bridgeArenaBounds(fight?:BridgeAssist):{left:number;right:number}|undefined {
  if (!fight?.phase || !fight.opened || fight.enemy.dead || fight.collapse) return;
  const deck=REGIONS.ionia_bridge.platforms.find(p=>p.style==='bridge');
  if(!deck) return;
  const x=deck.x+deck.w/2,half=Math.min(490,deck.w*.38);
  return {left:x-half,right:x+half};
}
export function clampBridgeCombatant(fight:BridgeAssist|undefined,body:{x:number;w:number;vx:number}):void {
  const bounds=bridgeArenaBounds(fight);
  if(!bounds) return;
  const x=Math.max(bounds.left,Math.min(bounds.right-body.w,body.x));
  if(x!==body.x){body.x=x;body.vx=0;}
}
