import { useState } from 'react';
import type { HudSnapshot } from '../game/types';
import { buildQuestJournal } from '../game/systems/questJournal';

export function QuestJournal({ hud }: { hud: HudSnapshot }) {
  const [tab, setTab] = useState<'pending' | 'completed'>('pending');
  const journal = buildQuestJournal(hud);
  return <>
    <div role="group" aria-label="Trạng thái nhiệm vụ" className="mb-3 grid grid-cols-2 gap-2">
      {(['pending','completed'] as const).map(value => (
        <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}
          className={`min-h-11 min-w-0 border px-2 py-2 text-xs font-semibold sm:text-sm ${tab===value?'border-teal-500 bg-teal-950/60 text-teal-200':'border-slate-700 text-slate-300 hover:border-slate-500'}`}>
          {value==='pending'?'Chưa hoàn thành':'Đã hoàn thành'} ({journal[value].length})
        </button>
      ))}
    </div>
    <div key={tab} className="max-h-[min(20rem,55dvh)] space-y-2.5 overflow-y-auto pr-1" aria-label={tab==='pending'?'Nhiệm vụ chưa hoàn thành':'Nhiệm vụ đã hoàn thành'}>
      {journal[tab].map(q => (
        <section key={q.id} data-quest-id={q.id}
          className={`border p-3 ${q.status==='active'?'border-teal-500/70 bg-teal-950/30':q.status==='done'?'border-emerald-800/60 bg-emerald-950/20':'border-slate-800 bg-slate-950/60 opacity-60'}`}>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <h3 className="min-w-0 text-sm font-semibold text-slate-100">{q.title}</h3>
            <span className={`shrink-0 whitespace-nowrap text-xs font-mono-num ${q.status==='done'?'text-emerald-300':q.status==='active'?'text-amber-300':'text-slate-400'}`}>
              {q.status==='done'?'✓ Hoàn thành':q.status==='active'?q.progress ?? 'Đang thực hiện':'Chưa mở'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">{q.description}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400 font-mono-num">
            <span>Vùng: {q.regionHint}{q.giver?' · Giao bởi '+q.giver:''}</span>
            {q.rewardGold!==undefined && <span className="text-amber-300">+{q.rewardGold} Vàng</span>}
            {q.rewardExp!==undefined && <span className="text-purple-300">+{q.rewardExp} EXP</span>}
            {q.rewardItem && <span className="text-emerald-300">{q.rewardItem}</span>}
          </div>
        </section>
      ))}
      {journal[tab].length===0 && <p className="border border-slate-800 p-4 text-center text-sm text-slate-400">
        {tab==='pending'?'Bạn chưa có nhiệm vụ đang thực hiện.':'Bạn chưa hoàn thành nhiệm vụ nào.'}
      </p>}
    </div>
  </>;
}
