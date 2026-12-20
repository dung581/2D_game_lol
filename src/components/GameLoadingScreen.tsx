import type { EntryProgress } from '../game/systems/entryPreparation';

export function GameLoadingScreen({ mode, completed, total }: EntryProgress & { mode: 'story' | 'dev' }) {
  const percent = total > 0 ? Math.floor(completed / total * 100) : 0;
  return (
    <section className="fixed inset-0 z-[60] flex items-center justify-center bg-[#080f1c] px-6 text-slate-100" aria-label="Đang tải tài nguyên">
      <div className="w-full max-w-sm text-center">
        <div aria-hidden="true" className="mx-auto mb-6 h-12 w-12 rounded-full border-2 border-teal-300/20 border-t-teal-300 motion-safe:animate-spin" />
        <div className="text-xs font-bold uppercase tracking-widest text-teal-300">{mode === 'dev' ? 'Chế độ Dev' : 'Hành Trình Runeterra'}</div>
        <h2 className="mt-2 text-xl font-semibold">Đang tải tài nguyên…</h2>
        <div role="progressbar" aria-label="Tiến độ tải" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
          className="mt-5 h-1.5 overflow-hidden rounded bg-slate-800">
          <div className="h-full rounded bg-teal-300 transition-[width] motion-reduce:transition-none" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-3 text-xs text-slate-400">Chuẩn bị hình ảnh và âm thanh · {percent}%</p>
      </div>
    </section>
  );
}
