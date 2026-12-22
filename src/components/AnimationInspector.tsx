import type {ChampionKind} from '../game/types';
import {CHAMPION_NAMES} from '../game/worldData';
import {ANIMATION_CLIPS} from '../game/systems/devAnimationCatalog';

export function AnimationInspector({champion,selected,onSelect}:{champion:ChampionKind;selected:string;onSelect:(id:string)=>void}){
  return <fieldset aria-label="Xem animation chung" className="border-t border-slate-800 pt-2">
    <legend className="pr-2 text-[11px] font-semibold text-teal-200">Xem Animation · {CHAMPION_NAMES[champion]}</legend>
    <div className="grid grid-cols-4 gap-1">
      {[{id:'auto',label:'Tự động'},...ANIMATION_CLIPS[champion]].map(item=><button key={item.id} type="button" aria-pressed={selected===item.id}
        onClick={()=>onSelect(item.id)} className={`px-1.5 py-1 text-[10px] font-medium border transition-colors cursor-pointer truncate ${selected===item.id?'border-teal-400 bg-teal-950/70 text-teal-200':'border-slate-800 bg-slate-900/75 text-slate-300 hover:border-slate-600'}`}>{item.label}</button>)}
    </div>
    <p className="mt-1 text-[10px] text-slate-400">Hiện trực tiếp trên nhân vật đang chơi. Chọn Tự động để quay lại chuyển động thật.</p>
  </fieldset>;
}
