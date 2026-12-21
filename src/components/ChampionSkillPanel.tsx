import type { HudSnapshot } from '../game/types';
import { CRITICAL_DAMAGE_MULTIPLIER, getChampionCritChance } from '../game/systems/combat';
import { CHAMPION_PASSIVES, LAST_BREATH_ICON_SRC, Q3_MIN_COOLDOWN, YASUO_PASSIVE_COOLDOWN, YASUO_TORNADO_RECOVERY } from '../game/worldData';
import { YONE_ASSETS, YONE_EXECUTE_HP_RATIO, YONE_MOVES, YONE_Q3_RECOVERY, YONE_SPIRIT_DURATION } from '../game/yone';

import { ALLY_CHAMPION_SKILLS, isPlayableIonianAlly } from '../game/champions/ioniaAlliesCombat';

const vi = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

export function ChampionSkillPanel({ hud }: { hud: HudSnapshot }) {
  const yone = hud.champion === 'yone';
  const passive = CHAMPION_PASSIVES[hud.champion];
  const damage = (ratio: number) => vi.format(Math.round(hud.attackDamage * ratio));
  const crit = vi.format(getChampionCritChance(hud.level) * 100);
  const cd = (seconds: number) => `Hồi ${vi.format(seconds)} giây`;
  const skills: Array<{ key: string; name: string; icon: string; note?: string; detail: string; mantraDetail?: string }> = isPlayableIonianAlly(hud.champion) ? [
    { key: 'Nội tại', name: passive.label, icon: passive.icon, note: undefined, detail: ALLY_CHAMPION_SKILLS[hud.champion].passiveDetail },
    ...ALLY_CHAMPION_SKILLS[hud.champion].skills.map((skill) => ({
      key: skill.key,
      name: skill.name,
      icon: skill.icon,
      note: cd(skill.key === 'Q' ? hud.maxCdQ : skill.key === 'W' ? hud.maxCdW : skill.key === 'E' ? hud.maxCdE : hud.maxCdR),
      detail: skill.detail,
      mantraDetail: skill.mantraDetail,
    })),
  ] : hud.champion === 'zed' ? [
    { key: 'Nội tại', name: passive.label, icon: passive.icon, detail: 'Đòn đánh lên mục tiêu dưới 50% máu gây thêm sát thương phép bằng 6% máu tối đa của chúng. Khi Zed và Bóng cùng đánh trúng, hồi 20 Nội năng.' },
    { key: 'Q', name: 'Phi Tiêu Sắc Lẻm', icon: passive.icon, note: `50 Nội năng · ${cd(hud.maxCdQ)}`, detail: 'Phóng phi tiêu xuyên thẳng theo hướng đang nhìn. Mọi Bóng còn tồn tại cũng phóng phi tiêu cùng hướng.' },
    { key: 'W', name: 'Phân Thân Bóng Tối', icon: passive.icon, note: `60 Nội năng · ${cd(hud.maxCdW)}`, detail: 'Lần đầu tạo Bóng tồn tại 4,5 giây. Bấm W lần nữa để đổi chỗ với Bóng trong tầm 460.' },
    { key: 'E', name: 'Đường Kiếm Bóng Tối', icon: passive.icon, note: `50 Nội năng · ${cd(hud.maxCdE)}`, detail: 'Chém vòng tròn quanh Zed và các Bóng. Bóng trúng mục tiêu làm chậm; đòn đánh từ nhiều nguồn chỉ gây sát thương một lần.' },
    { key: 'R', name: 'Dấu Ấn Tử Thần', icon: passive.icon, note: cd(hud.maxCdR), detail: 'Lao ra sau mục tiêu gần nhất, để lại Bóng R và đặt dấu ấn 3 giây. Dấu ấn phát nổ theo sát thương đã gây; bấm R lần nữa để đổi về Bóng R.' },
  ] : yone ? [
    { key: 'Nội tại', name: passive.label, icon: passive.icon, detail: 'Đòn đánh thường luân phiên hai kiếm: một gây sát thương vật lý, một gây sát thương phép. Cả hai đều có thể chí mạng.' },
    { key: 'Q', name: 'Tử Kiếm', icon: `${YONE_ASSETS}/q.png`, note: `Q1–Q2: ${cd(hud.maxCdQ)} · Q3: ${cd(Q3_MIN_COOLDOWN)}`, detail: `Q1 và Q2: mỗi cú ${damage(YONE_MOVES.qLeft.strike.multiplier)} sát thương vật lý gốc, có thể chí mạng. Trúng hai lần mở Q3: lao tới, hất tung và chí mạng khi trúng; hồi động tác ${vi.format(YONE_Q3_RECOVERY)} giây.` },
    { key: 'W', name: 'Trảm Hồn', icon: `${YONE_ASSETS}/w.png`, note: cd(hud.maxCdW), detail: `Chém phía trước, gây ${damage(YONE_MOVES.w.strike.multiplier)} sát thương phép gốc. Nếu trúng, nhận khiên trong 2 giây; khiên lớn hơn khi trúng nhiều mục tiêu.` },
    { key: 'E', name: 'Xuất Hồn / Nhập Xác', icon: `${YONE_ASSETS}/e-start.png`, note: cd(hud.maxCdE), detail: `Xuất hồn trong ${vi.format(YONE_SPIRIT_DURATION)} giây. Khi nhập xác, gây lại 30% sát thương đã ghi dấu. Mục tiêu có dấu còn tối đa ${vi.format(YONE_EXECUTE_HP_RATIO * 100)}% máu có thể bị kết liễu; không áp dụng cho bù nhìn.` },
    { key: 'R', name: 'Đoạt Mệnh', icon: `${YONE_ASSETS}/r.png`, note: cd(hud.maxCdR), detail: 'Lao và chém theo đường thẳng, hất tung rồi kéo mục tiêu trúng về điểm cuối. Luôn chí mạng, hiển thị hai phần sát thương vật lý và phép trong cùng một đòn.' },
  ] : [
    { key: 'Nội tại', name: passive.label, icon: passive.icon, detail: `Khi sẵn sàng, nhận sát thương tạo khiên bằng 3% máu tối đa trong 1,25 giây. Hết pha khiên mới bắt đầu hồi ${YASUO_PASSIVE_COOLDOWN} giây.` },
    { key: 'Q', name: 'Bão Kiếm / Lốc Xoáy', icon: '/assets/aistudio/image_aae412ae.png', note: `Q1–Q2: ${cd(hud.maxCdQ)} · Q3: ${cd(Q3_MIN_COOLDOWN)}`, detail: `Q1 và Q2: mỗi cú ${damage(1)} sát thương vật lý gốc, có thể chí mạng. Tích đủ hai lần, Q3 phóng lốc hất tung, sau đó hồi động tác ${vi.format(YASUO_TORNADO_RECOVERY)} giây; bấm Q3 trong lúc lướt E để xoáy quanh người.` },
    { key: 'W', name: 'Tường Gió', icon: '/assets/aistudio/image_f4f11d62.png', note: cd(hud.maxCdW), detail: 'Dựng tường gió chặn đạn bay của địch. Không chặn đòn chém cận chiến.' },
    { key: 'E', name: 'Quét Kiếm', icon: '/assets/aistudio/image_a2c359c0.png', note: cd(hud.maxCdE), detail: 'Lướt theo hướng đang quay mặt. Có thể bấm Q trong lúc lướt để chém xoáy thay vì đâm thẳng hoặc phóng lốc.' },
    { key: 'R', name: 'Trăn Trối', icon: LAST_BREATH_ICON_SRC, note: cd(hud.maxCdR), detail: 'Chỉ dùng lên mục tiêu đang bị hất tung. Ba nhát đầu gây sát thương vật lý và không chí mạng; nhát cuối hạ mục tiêu xuống luôn chí mạng.' },
  ];
  return (
    <section id="champion-skills-panel" aria-labelledby="champion-skills-tab">
      <p className="mb-3 text-xs leading-relaxed text-slate-400">
        Chí mạng cơ bản ở cấp {hud.level}: {crit}% · Sát thương chí mạng: {vi.format(CRITICAL_DAMAGE_MULTIPLIER * 100)}%. Sát thương gốc chưa tính chí mạng, giáp hoặc kháng phép.
      </p>
      <ul className="space-y-2">
        {skills.map((skill) => (
          <li key={skill.key} className="flex gap-3 border border-slate-700/80 bg-slate-900/70 p-2.5">
            <img src={skill.icon} alt="" className="h-9 w-9 shrink-0 border border-slate-700 object-cover" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <h3 className="text-sm font-semibold text-slate-100"><span className="text-teal-300">{skill.key}</span> · {skill.name}</h3>
                {skill.note && <span className="text-xs text-slate-400">{skill.note}</span>}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {skill.mantraDetail && <strong className="text-slate-100">Bản thường: </strong>}{skill.detail}
              </p>
              {skill.mantraDetail && (
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  <strong className="text-emerald-300">Sau R (Mantra): </strong>{skill.mantraDetail}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
