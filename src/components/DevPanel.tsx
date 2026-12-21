import { ChevronDown, ChevronUp, Crosshair, Flame, LogOut, RotateCcw, Shield, Sparkles, Swords, Trash2 } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { YasuoAnimName } from '../game/sprites';
import { CombatSkill, DevUnitKind, EnemyKind, HudSnapshot, RegionId } from '../game/types';
import type { ChampionKind } from '../game/types';
import { CHAMPION_NAMES, CHAMPION_PORTRAITS, DEV_CHAMPION_LEVEL, ENEMY_TEMPLATES, isChampionKind } from '../game/worldData';
import { ALLY_CHAMPION_SKILLS, isPlayableIonianAlly } from '../game/champions/ioniaAlliesCombat';
import { YONE_SPIRIT_TRAVEL_HINT } from '../game/yone';

interface DevPanelProps {
  hud: HudSnapshot;
  onSelectUnit: (unit: DevUnitKind) => void;
  onSpawnUnit: () => void;
  onSpawnPracticeLine: (count: 10 | 15) => void;
  onClearUnits: () => void;
  onTriggerAttack: () => void;
  onTriggerSkill: (skill: CombatSkill) => void;
  onTriggerAirborne: () => void;
  onSelectYasuoAnim: (anim: YasuoAnimName | 'auto') => void;
  onUpdateConfig: (opts: {
    level?: number;
    timeScale?: number;
    godMode?: boolean;
    noCooldown?: boolean;
    enemyAiActive?: boolean;
    regionId?: RegionId;
  }) => void;
  onResetPlayer: () => void;
  onClearLogs: () => void;
  onPanelVisibilityChange: (visible: boolean) => void;
  onExitDevMode: () => void;
}

const CHAMPION_ROSTER = Object.keys(CHAMPION_NAMES) as ChampionKind[];
const ENEMY_UNIT_ORDER: EnemyKind[] = [
  ...CHAMPION_ROSTER.map(champion => `${champion}_bot` as const),
  'dummy',
  'wasteland_stalker',
  'wasteland_scout',
  'spirit_wisp',
  'shadow_archer',
  'boss_azakana',
  'noxus_trooper',
  'noxus_cannoneer',
  'boss_darius',
  'sand_sentinel',
  'sun_mage',
  'boss_azir',
];

const YASUO_ANIMS: Array<{ id: YasuoAnimName | 'auto'; label: string }> = [
  { id: 'auto', label: 'Tự động' },
  { id: 'idle', label: 'Đứng' },
  { id: 'run', label: 'Chạy' },
  { id: 'slash', label: 'Chém' },
  { id: 'q_skill', label: 'Q' },
  { id: 'w_skill', label: 'W' },
  { id: 'e_skill', label: 'E' },
  { id: 'eq_combo', label: 'EQ Combo' },
  { id: 'r_1', label: 'R1' },
  { id: 'r_2', label: 'R2' },
  { id: 'r_3', label: 'R3' },
  { id: 'r_4', label: 'R4' },
  { id: 'wind_wall', label: 'Tường Gió' },
  { id: 'q3_aura', label: 'Aura Q3' },
  { id: 'q3_tornado', label: 'Lốc Q3' },
  { id: 'hurt', label: 'Trúng đòn' },
  { id: 'defeat', label: 'Ngã gục' },
];

const REGION_OPTIONS: Array<{ id: RegionId; label: string }> = [
  { id: 'ionia_village', label: 'Làng Ionia' },
  { id: 'wasteland_prologue', label: 'Đèo Hoang' },
  { id: 'ionia_bridge', label: 'Cầu Gió' },
  { id: 'ionia_forest', label: 'Rừng Ionia' },
  { id: 'noxus_bastion', label: 'Noxus' },
  { id: 'shurima_ruins', label: 'Shurima' },
];

export const DevPanel: React.FC<DevPanelProps> = ({
  hud,
  onSelectUnit,
  onSpawnUnit,
  onSpawnPracticeLine,
  onClearUnits,
  onTriggerAttack,
  onTriggerSkill,
  onTriggerAirborne,
  onSelectYasuoAnim,
  onUpdateConfig,
  onResetPlayer,
  onClearLogs,
  onPanelVisibilityChange,
  onExitDevMode,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    onPanelVisibilityChange(!collapsed);
  }, [collapsed]);

  const selected = hud.devSelectedUnit;
  const selectedEnemyTemplate = isChampionKind(selected) ? null : ENEMY_TEMPLATES[selected];
  const isYone = hud.champion === 'yone';
  const allyChamp = isPlayableIonianAlly(hud.champion) ? hud.champion : null;
  const championName = CHAMPION_NAMES[hud.champion];

  const getEnemyHitKindLabel = (kind: EnemyKind): string => {
    const tmpl = ENEMY_TEMPLATES[kind];
    if (tmpl.botChampion === 'yasuo') return 'Tích Q3, nối E + Q3 và dùng R khi đối thủ trên không';
    if (tmpl.botChampion === 'yone') return 'Dùng khiên W, xuất hồn áp sát và thu hồn kết liễu';
    if (tmpl.botChampion === 'karma') return 'Giữ khoảng cách, dùng Q bám đuổi và Mantra';
    if (tmpl.botChampion === 'shen') return 'Áp sát bằng E, đánh Kiếm Hồn và dựng vòm chặn đòn';
    if (tmpl.botChampion === 'irelia') return 'Đánh dấu bằng E hoặc R, rồi dùng Q để áp sát và đặt lại hồi chiêu';
    if (tmpl.isDummy) return 'Mục tiêu tập luyện (không phải unit thường · không tấn công)';
    if (tmpl.isBoss || tmpl.attackType === 'leap' || kind === 'noxus_cannoneer' || kind === 'sun_mage') {
      return hud.champion === 'yasuo' ? 'Kỹ năng (có thể kích hoạt khiên Yasuo)' : 'Kỹ năng';
    }
    return hud.champion === 'yasuo' ? 'Đánh thường (có thể kích hoạt khiên Yasuo)' : 'Đánh thường';
  };

  if (collapsed) {
    return (
      <div className="pointer-events-auto fixed top-20 right-4 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setCollapsed(false);
            onPanelVisibilityChange(true);
          }}
          className="flex items-center gap-2 h-10 px-3.5 border border-teal-400/70 bg-[#090f1c]/95 text-xs font-semibold text-teal-300 hover:bg-slate-900 cursor-pointer"
        >
          <span>Mở Bảng Dev</span>
          <ChevronDown className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onExitDevMode}
          className="flex items-center gap-1.5 h-10 px-3 border border-slate-700 bg-[#090f1c]/95 text-xs font-medium text-slate-200 hover:border-rose-400/70 hover:text-rose-300 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Thoát Dev</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Bảng điều khiển Chế độ Dev"
      className="pointer-events-auto fixed top-16 right-4 z-30 flex w-[356px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-8.5rem)] flex-col border border-slate-700/85 bg-[#090f1c]/94 text-slate-100 shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5 shrink-0">
        <div>
          <div className="font-display text-sm font-bold text-teal-300">Chế Độ Dev · Test Unit</div>
          <div className="text-[11px] text-slate-400">
            Kiểm tra animation & sát thương trực tiếp
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onExitDevMode}
            title="Thoát về Menu Chính"
            className="flex h-8 items-center gap-1 border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-medium text-slate-300 hover:border-rose-400/70 hover:text-rose-300 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Thoát</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setCollapsed(true);
              onPanelVisibilityChange(false);
            }}
            aria-label="Thu gọn bảng Dev"
            className="flex h-8 w-8 items-center justify-center border border-slate-700 bg-slate-900 text-slate-300 hover:border-teal-400/70 hover:text-teal-300 cursor-pointer"
          >
            <ChevronUp className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* 1. Unit Selector */}
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-200">
            <span>Chọn Unit</span>
            <span className="text-[11px] font-normal text-slate-400 font-mono-num">
              Trên sân: {hud.devActiveEnemiesCount}
            </span>
          </div>
          <div className="space-y-2">
            <div role="group" aria-label="Tướng của bạn">
              <p className="mb-1 text-[11px] font-semibold text-slate-400">Tướng của bạn</p>
              <div className="flex flex-wrap gap-1.5">
                {CHAMPION_ROSTER.map(champion => (
                  <button key={champion} type="button" title={CHAMPION_NAMES[champion]}
                    aria-label={CHAMPION_NAMES[champion]} aria-pressed={hud.champion === champion}
                    onClick={() => onSelectUnit(champion)}
                    className={`h-10 w-10 overflow-hidden border transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-teal-300 ${hud.champion === champion ? 'border-teal-300 ring-1 ring-teal-300' : 'border-slate-700 hover:border-slate-400'}`}>
                    <img src={CHAMPION_PORTRAITS[champion]} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
            <div role="group" aria-label="Đối thủ">
              <p className="mb-1 text-[11px] font-semibold text-slate-400">Đối thủ</p>
              <div className="flex max-h-36 flex-wrap items-start gap-1.5 overflow-y-auto pr-0.5">
                {ENEMY_UNIT_ORDER.map(kind => {
                  const tmpl = ENEMY_TEMPLATES[kind];
                  const active = hud.devSelectedUnit === kind;
                  const avatar = tmpl.botChampion ? CHAMPION_PORTRAITS[tmpl.botChampion] : undefined;
                  return (
                    <button key={kind} type="button" title={tmpl.name} aria-label={tmpl.name}
                      aria-pressed={active} onClick={() => onSelectUnit(kind)}
                      className={`h-10 border transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-teal-300 ${avatar ? 'w-10 overflow-hidden' : 'max-w-full truncate px-2 text-left text-[11px] font-medium'} ${active ? 'border-teal-300 bg-teal-950/60 text-teal-200' : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'}`}>
                      {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : tmpl.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 2. Selected Unit Details & Actions */}
        {selectedEnemyTemplate ? (
          <div className="border-t border-slate-800 pt-3 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-100">{selectedEnemyTemplate.name}</div>
                <div className="mt-0.5 text-[11px] text-slate-400 font-mono-num">
                  {selectedEnemyTemplate.botChampion
                    ? `${championName} vs ${selectedEnemyTemplate.name}`
                    : `HP ${selectedEnemyTemplate.isDummy ? '∞' : selectedEnemyTemplate.hp} · ATK ${selectedEnemyTemplate.atk} · AP ${selectedEnemyTemplate.magicPower ?? selectedEnemyTemplate.atk} · Tầm ${selectedEnemyTemplate.attackRange}`}
                </div>
                <div className="mt-0.5 text-[11px] text-cyan-300/90">
                  {getEnemyHitKindLabel(hud.devSelectedUnit as EnemyKind)}
                </div>
              </div>
            </div>

            {selectedEnemyTemplate.botChampion && (
              <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300" aria-label="Chế độ bot">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                Bot Thử thách
              </p>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={selectedEnemyTemplate.isDummy}
                onClick={onTriggerAttack}
                className="col-span-2 flex items-center justify-center gap-1.5 h-9 bg-teal-500 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Swords className="h-3.5 w-3.5" />
                <span>{selectedEnemyTemplate.botChampion ? 'Đấu lại' : 'Test Đòn Đánh (Animation + Damage)'}</span>
              </button>

              <button
                type="button"
                onClick={onSpawnUnit}
                className="flex items-center justify-center gap-1.5 h-8 border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-medium text-slate-200 hover:border-teal-400/70 cursor-pointer"
              >
                <Crosshair className="h-3.5 w-3.5 text-teal-300" />
                <span>Triệu hồi thêm</span>
              </button>

              <button
                type="button"
                onClick={onTriggerAirborne}
                className="flex items-center justify-center gap-1.5 h-8 border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-medium text-slate-200 hover:border-sky-400/70 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                <span>Hất tung (Test R)</span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateConfig({ enemyAiActive: !hud.devEnemyAiActive })}
                className={`flex items-center justify-center gap-1.5 h-8 border px-2.5 text-[11px] font-medium cursor-pointer ${
                  hud.devEnemyAiActive
                    ? 'border-amber-400/80 bg-amber-950/50 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>AI Tự đánh: {hud.devEnemyAiActive ? 'Bật' : 'Tắt'}</span>
              </button>

              <button
                type="button"
                onClick={onClearUnits}
                className="flex items-center justify-center gap-1.5 h-8 border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-medium text-rose-300 hover:border-rose-400/70 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa quái</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="border-t border-slate-800 pt-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-teal-300">{championName} · Cấp {hud.level}</span>
            </div>

            {/* Level */}
            <div className="flex items-center justify-between border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-[11px]">
              <span className="text-slate-400">Cấp độ</span>
              <div className="flex items-center gap-1.5 font-mono-num">
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ level: Math.max(1, hud.level - 1) })}
                  className="px-1.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  -
                </button>
                <span className="text-slate-100">{hud.level}</span>
                <button
                  type="button"
                  onClick={() => onUpdateConfig({ level: Math.min(DEV_CHAMPION_LEVEL, hud.level + 1) })}
                  className="px-1.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            {isYone ? (
              <div>
                <div className="mb-1 text-[11px] font-semibold text-slate-300">Thử kỹ năng Yone</div>
                <div className="grid grid-cols-4 gap-1">
                  {(['Q', 'W', 'E', 'R'] as const).map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      disabled={hud.yoneRecallTimer !== null}
                      onClick={() => onTriggerSkill(skill)}
                      className="border border-rose-900/80 bg-rose-950/50 px-1 py-1 text-[11px] font-semibold text-rose-200 hover:border-rose-400 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {skill === 'E' && hud.yoneRecallTimer !== null ? 'Đang về' : skill === 'E' && hud.yoneSpiritTimer !== null ? 'E · Về' : `Thử ${skill}`}
                    </button>
                  ))}
                </div>
              </div>
            ) : allyChamp ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-300">Thử kỹ năng {championName}</span>
                  {allyChamp === 'karma' && hud.allyChampion?.karmaMantra && (
                    <span className="border border-emerald-400/70 bg-emerald-950/70 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">Mantra sẵn sàng</span>
                  )}
                  {allyChamp === 'shen' && (hud.allyChampion?.shenEmpowerStacks ?? 0) > 0 && (
                    <span className="border border-indigo-400/70 bg-indigo-950/70 px-1.5 py-0.5 text-[10px] font-bold text-indigo-200">Kiếm Hồn x{hud.allyChampion?.shenEmpowerStacks}</span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {ALLY_CHAMPION_SKILLS[allyChamp].skills.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      disabled={item.key === 'R' && allyChamp === 'karma' && Boolean(hud.allyChampion?.karmaMantra)}
                      onClick={() => onTriggerSkill(item.key)}
                      title={item.mantraDetail ? `Bản thường: ${item.detail}\nSau R (Mantra): ${item.mantraDetail}` : item.detail}
                      className="border border-teal-800/80 bg-teal-950/50 px-1 py-1 text-[11px] font-semibold text-teal-200 hover:border-teal-400 cursor-pointer"
                    >
                      {item.key === 'R' && allyChamp === 'karma' && hud.allyChampion?.karmaMantra ? 'R ×' : `Thử ${item.key}`}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] leading-snug text-slate-400">
                  {ALLY_CHAMPION_SKILLS[allyChamp].passiveDetail}
                </p>
              </div>
            ) : (
              <div>
                <div className="mb-1 text-[11px] font-semibold text-slate-300">Xem Animation Yasuo</div>
                <div className="grid grid-cols-4 gap-1">
                  {YASUO_ANIMS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectYasuoAnim(item.id)}
                      className={`px-1.5 py-1 text-[10px] font-medium border transition-colors cursor-pointer truncate ${
                        hud.devYasuoAnimOverride === item.id
                          ? 'border-teal-400 bg-teal-950/70 text-teal-200'
                          : 'border-slate-800 bg-slate-900/75 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {isYone || allyChamp ? (
                <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-200">
                  <kbd className="border border-slate-700 bg-slate-900 px-1.5 font-bold">A</kbd> Đánh thường
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onTriggerAttack}
                  className="flex items-center justify-center gap-1.5 h-8 bg-teal-500 px-2.5 text-[11px] font-semibold text-slate-950 hover:bg-teal-400 cursor-pointer"
                >
                  <Swords className="h-3.5 w-3.5" />
                  <span>Test Chiêu Q</span>
                </button>
              )}
              <button
                type="button"
                onClick={onSpawnUnit}
                className="flex items-center justify-center gap-1.5 h-8 border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-medium text-slate-200 hover:border-teal-400/70 cursor-pointer"
              >
                <Crosshair className="h-3.5 w-3.5 text-amber-300" />
                <span>Gọi Bù Nhìn</span>
              </button>
            </div>
          </div>
        )}

        <fieldset className="border-t border-slate-800 pt-2" aria-label="Hàng lính tập 1 máu">
          <legend className="pr-2 text-[11px] font-semibold text-teal-200">Hàng lính tập · 1 máu</legend>
          <p className="mb-1.5 text-[10px] text-slate-400">Làng Ionia · Lính đứng yên, dùng hồi chiêu thật</p>
          <div className="flex gap-2">
            {([10, 15] as const).map((count) => (
              <button key={count} type="button" className="h-8 flex-1 cursor-pointer border border-slate-700 bg-slate-900 text-xs text-teal-200 hover:border-teal-400"
                onClick={() => { onSpawnPracticeLine(count); setCollapsed(true); }}>
                {count} lính
              </button>
            ))}
          </div>
        </fieldset>

        {/* 3. Playback Speed, Toggles & Arena */}
        <div className="border-t border-slate-800 pt-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-300">Tốc độ</span>
            <div className="flex items-center gap-1">
              {[0.25, 0.5, 1].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onUpdateConfig({ timeScale: spd })}
                  className={`px-2 py-0.5 text-[11px] font-mono-num border cursor-pointer ${
                    hud.devTimeScale === spd
                      ? 'border-teal-400 bg-teal-950/70 text-teal-200'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateConfig({ godMode: !hud.devGodMode })}
              className={`flex items-center justify-center gap-1 h-7 border px-1.5 text-[10px] font-medium cursor-pointer ${
                hud.devGodMode
                  ? 'border-emerald-400/70 bg-emerald-950/50 text-emerald-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400'
              }`}
            >
              <Shield className="h-3 w-3" />
              <span>Bất tử: {hud.devGodMode ? 'Bật' : 'Tắt'}</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateConfig({ noCooldown: !hud.devNoCooldown })}
              className={`flex items-center justify-center gap-1 h-7 border px-1.5 text-[10px] font-medium cursor-pointer ${
                hud.devNoCooldown
                  ? 'border-sky-400/70 bg-sky-950/50 text-sky-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400'
              }`}
            >
              <span>0s CD: {hud.devNoCooldown ? 'Bật' : 'Tắt'}</span>
            </button>

            <button
              type="button"
              onClick={onResetPlayer}
              className="flex items-center justify-center gap-1 h-7 border border-slate-700 bg-slate-900 px-1.5 text-[10px] font-medium text-slate-200 hover:border-teal-400/70 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Hồi đầy</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1 pt-0.5">
            {REGION_OPTIONS.map((reg) => (
              <button
                key={reg.id}
                type="button"
                disabled={hud.yoneSpiritTimer !== null}
                title={hud.yoneSpiritTimer !== null ? YONE_SPIRIT_TRAVEL_HINT : undefined}
                onClick={() => onUpdateConfig({ regionId: reg.id })}
                className={`px-2 py-0.5 text-[10px] border cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                  hud.regionId === reg.id
                    ? 'border-amber-400/70 bg-amber-950/40 text-amber-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                {reg.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Damage Telemetry */}
        <div className="border-t border-slate-800 pt-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Thống Kê Sát Thương</span>
            <button
              type="button"
              onClick={onClearLogs}
              className="text-[10px] text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Xóa log
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono-num">
            <div className="border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">Unit gây lên {championName}</div>
              <div className="mt-0.5 font-bold text-rose-300">
                Vừa đánh: {hud.devLastDamageTaken}
              </div>
              <div className="text-[10px] text-slate-400">Tổng: {hud.devTotalDamageTaken}</div>
            </div>
            <div className="border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-400">{championName} gây lên Unit</div>
              <div className="mt-0.5 font-bold text-teal-300">
                Vừa đánh: {hud.devLastDamageDealt}
              </div>
              <div className="text-[10px] text-slate-400">Tổng: {hud.devTotalDamageDealt}</div>
            </div>
          </div>

          <div className="space-y-1 max-h-36 overflow-y-auto">
            {hud.devDamageLogs.length === 0 ? (
              <div className="py-2 text-center text-[11px] text-slate-500">
                Chưa có đòn đánh nào được ghi nhận.
              </div>
            ) : (
              hud.devDamageLogs.map((log) => (
                <div
                  key={log.id}
                  className="border border-slate-800/90 bg-slate-950/75 px-2.5 py-1.5 text-[10px] font-mono-num"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-slate-200">
                      {log.sourceName} → {log.targetName}
                    </span>
                    <span className={log.finalDamage === 0 ? 'text-cyan-300 font-bold' : 'text-amber-300 font-bold'}>
                      {log.finalDamage === 0 ? '0 DMG' : `${log.finalDamage} DMG`}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-slate-400">
                    <span>
                      {log.hitType === 'basic' ? 'Đánh thường' : 'Kỹ năng'} · Gốc {log.rawDamage}
                    </span>
                    <span className="truncate text-slate-300">{log.note}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </aside>
  );
};
