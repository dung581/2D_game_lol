import { ALLY_CHAMPION_SKILLS, isPlayableIonianAlly } from '../game/champions/ioniaAlliesCombat';
import type { ChampionKind } from '../game/types';
import { CHAMPION_NAMES } from '../game/worldData';

type Binding = readonly [keys: string, action: string];
const MOVEMENT: readonly Binding[] = [
  ['← / →', 'Di chuyển trái / phải'],
  ['Space / ↑', 'Nhảy'],
  ['↓ + Space / ↑', 'Rơi qua sàn có thể xuyên'],
];
const MENUS: readonly Binding[] = [
  ['F / Enter', 'Tương tác với nhân vật hoặc cổng'],
  ['P', 'Mở cửa hàng khi đứng gần'],
  ['M', 'Bản đồ Runeterra'],
  ['B', 'Túi đồ và nâng bình máu'],
  ['Esc', 'Tạm dừng / tiếp tục'],
];
const CHAMPION_SKILLS = {
  yasuo: [['Q', 'Bão Kiếm'], ['W', 'Tường Gió'], ['E', 'Quét Kiếm'], ['R', 'Trăn Trối']],
  yone: [['Q', 'Tử Kiếm'], ['W', 'Trảm Hồn'], ['E', 'Xuất Hồn / Nhập Xác'], ['R', 'Đoạt Mệnh']],
  zed: [['Q', 'Phi Tiêu Sắc Lẻm'], ['W', 'Phân Thân Bóng Tối'], ['E', 'Đường Kiếm Bóng Tối'], ['R', 'Dấu Ấn Tử Thần']],
} as const satisfies Record<'yasuo' | 'yone' | 'zed', readonly Binding[]>;

function ControlGroup({ title, controls }: { title: string; controls: readonly Binding[] }) {
  return (
    <section>
      <h3 className="mb-1 text-xs font-bold text-teal-300">{title}</h3>
      <dl className="divide-y divide-slate-800">
        {controls.map(([keys, action]) => (
          <div key={keys} className="grid grid-cols-[minmax(5.5rem,auto)_1fr] items-baseline gap-2 py-1.5 text-xs">
            <dt><kbd className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-semibold text-slate-100">{keys}</kbd></dt>
            <dd className="text-slate-300">{action}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function KeyboardControlsGuide({ champion }: { champion: ChampionKind }) {
  const skills: readonly Binding[] = isPlayableIonianAlly(champion)
    ? ALLY_CHAMPION_SKILLS[champion].skills.map(({ key, name }) => [key, name] as const)
    : CHAMPION_SKILLS[champion as keyof typeof CHAMPION_SKILLS];
  return (
    <details className="border-t border-slate-800">
      <summary className="cursor-pointer px-3 py-3 text-sm font-semibold text-slate-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-400">
        Phím điều khiển
      </summary>
      <div className="space-y-3 px-3 pb-3">
        <p className="text-xs text-slate-400">Đây là các phím mặc định. Trên điện thoại, dùng joystick và nút trên màn hình.</p>
        <ControlGroup title="Di chuyển" controls={MOVEMENT} />
        <ControlGroup title={`Chiến đấu · ${CHAMPION_NAMES[champion]}`} controls={[
          ['A', 'Đánh thường'],
          ['`', 'Đổi mục tiêu khi chức năng chọn mục tiêu đang bật (phím dưới Esc)'],
          ...skills,
          ['1', 'Dùng bình máu Poro'],
        ]} />
        <ControlGroup title="Tương tác và menu" controls={MENUS} />
      </div>
    </details>
  );
}
