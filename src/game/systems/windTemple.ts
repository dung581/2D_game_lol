import type { GameEngineContext } from './context';

export const WIND_TEMPLE_REGION = 'ionia_wind_temple';
export const WIND_TEMPLE_QUEST = 'q_ionia_wind_temple';
export const BELL_SEQUENCE = ['leaf','wave','moon'] as const;
export type TempleBell = typeof BELL_SEQUENCE[number];
export const TEMPLE_CLUE_X = 386;
export const TEMPLE_GATE_X = 1970;
export const TEMPLE_GATE_Y = 750;
export const TEMPLE_BELLS: readonly {id:TempleBell;label:string;x:number;y:number;note:number}[] = [
  {id:'leaf',label:'Lá',x:615,y:700,note:392},
  {id:'wave',label:'Sóng',x:1020,y:645,note:494},
  {id:'moon',label:'Trăng',x:1580,y:750,note:587},
];

export function nextTempleBellStep(step:number,bell:TempleBell):number {
  return step < BELL_SEQUENCE.length && BELL_SEQUENCE[step]===bell ? step+1 : 0;
}

export function nearbyTempleBell(ctx:GameEngineContext) {
  if (ctx.save.currentRegion!==WIND_TEMPLE_REGION || ctx.gameState!=='PLAYING' || ctx.player.hp<=0) return;
  const p=ctx.player;
  return TEMPLE_BELLS.find(bell=>Math.abs(bell.x-p.x-p.w/2)<=74 && Math.abs(bell.y-p.y-p.h)<=48);
}
