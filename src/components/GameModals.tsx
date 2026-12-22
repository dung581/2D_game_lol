import { Droplet } from 'lucide-react';
import { RESOURCE_STYLE } from '../game/systems/combatResource';
import { CRITICAL_DAMAGE_MULTIPLIER, getChampionCritChance } from '../game/systems/combat';
import { TARGET_RETICLE_SRC } from '../game/systems/targetReticle';
import { KeyboardControlsGuide } from './KeyboardControlsGuide';
import { DEFAULT_CHANNEL_VOLUME, DEFAULT_GAME_VOLUME, type AudioChannel } from '../game/settings';
import { IONIA_GEAR, type IoniaGear } from '../game/systems/ioniaGear';
import { X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { GameScreenState, HudSnapshot, RegionId } from '../game/types';
import {
  CHAMPION_NAMES,
  CHAMPION_STAT_ICONS,
  CRITICAL_HIT_ICON_SRC,
  IONIA_POTION_MERCHANT_SRC,
  PORO_POTION_ICON_SRC,
  QUESTS,
  REGION_ORDER,
  REGIONS,
  REGION_MIN_LEVEL,
  getForwardLevelRequirement,
  getNextPoroPotionUpgrade,
  getStoryRespawnRegion,
} from '../game/worldData';
import { ChampionSkillPanel } from './ChampionSkillPanel';
import { YONE_SPIRIT_TRAVEL_HINT } from '../game/yone';

const WORLD_MAP_POINTS: Record<RegionId, { x: number; y: number }> = {
  wasteland_prologue: { x: 51, y: 29 },
  ionia_bridge: { x: 57, y: 25 },
  ionia_village: { x: 63, y: 21 },
  ionia_forest: { x: 69, y: 24 },
  noxus_bastion: { x: 39, y: 28 },
  shurima_ruins: { x: 46, y: 75 },
};

export type ActiveModalType =
  | null
  | 'AUDIO'
  | 'NPC_ELDER'
  | 'NPC_MERCHANT'
  | 'NPC_SHEN'
  | 'NPC_IRELIA'
  | 'WORLD_MAP'
  | 'BAG_UPGRADE'
  | 'QUEST_LOG'
  | 'PLAYER_STATS';

interface GameModalsProps {
  gameState: GameScreenState;
  activeModal: ActiveModalType;
  onBuyIoniaGear: (key: IoniaGear) => { ok: boolean; message: string };
  hud: HudSnapshot;
  muted?: boolean;
  onToggleMute?: () => void;
  volume?: number;
  onVolume?: (value: number) => void;
  channelVolumes?: Record<AudioChannel, number>;
  onChannelVolume?: (channel: AudioChannel, value: number) => void;
  meleeTargeting?: boolean;
  onMeleeTargeting?: (enabled: boolean) => void;
  autoAttackOnFocus?: boolean;
  onAutoAttackOnFocus?: (enabled: boolean) => void;
  onCloseModal: () => void;
  onResume: () => void;
  onRestart: () => void;
  onRespawn: () => void;
  onReturnTitle: () => void;
  onBuyPotion: (type: 'hp') => { ok: boolean; message: string };
  onUpgradeHpPotion: () => { ok: boolean; message: string };
  onTravelRegion: (regionId: RegionId) => boolean;
}

function VolumeSlider({ label, value, onChange }: { label: string; value: number; onChange?: (value: number) => void }) {
  const percent = Math.round(value * 100);
  return (
    <label className="block text-sm text-slate-200">
      <span className="flex justify-between gap-3"><span>{label}</span><span>{percent}%</span></span>
      <input type="range" aria-label={label} min={0} max={100} step={1} value={percent}
        onChange={event => onChange?.(Number(event.currentTarget.value) / 100)}
        className="mt-1 w-full cursor-pointer accent-teal-400" />
    </label>
  );
}

type AudioMixerProps = Pick<GameModalsProps, 'muted' | 'onToggleMute' | 'volume' | 'onVolume' | 'channelVolumes' | 'onChannelVolume'>;

function AudioMixer({ muted, onToggleMute, volume = DEFAULT_GAME_VOLUME, onVolume,
  channelVolumes = DEFAULT_CHANNEL_VOLUME, onChannelVolume }: AudioMixerProps) {
  return (
    <div className="space-y-3">
      <VolumeSlider label="Âm lượng game" value={volume} onChange={onVolume} />
      <VolumeSlider label="Hiệu ứng (SFX)" value={channelVolumes.sfx} onChange={value => onChannelVolume?.('sfx', value)} />
      <VolumeSlider label="Giọng tướng" value={channelVolumes.voice} onChange={value => onChannelVolume?.('voice', value)} />
      <button type="button" onClick={onToggleMute}
        className="min-h-10 w-full cursor-pointer border border-slate-700 px-3 text-sm text-slate-200 hover:border-teal-400 focus-visible:ring-2 focus-visible:ring-teal-400">
        {muted ? 'Bật lại âm thanh' : 'Tắt tiếng tất cả'}
      </button>
    </div>
  );
}

type CombatSettingsProps = Pick<GameModalsProps, 'meleeTargeting' | 'onMeleeTargeting' | 'autoAttackOnFocus' | 'onAutoAttackOnFocus'>;

function CombatSettings({ meleeTargeting, onMeleeTargeting, autoAttackOnFocus, onAutoAttackOnFocus }: CombatSettingsProps) {
  return (<>
    <label className="flex cursor-pointer items-start gap-3 border-t border-slate-800 px-3 py-3">
      <input type="checkbox" role="switch" aria-label="Khóa mục tiêu cận chiến" checked={meleeTargeting}
        onChange={(event) => onMeleeTargeting?.(event.currentTarget.checked)} className="mt-1 h-4 w-4 shrink-0 accent-teal-400" />
      <span className="min-w-0 flex-1"><span className="block text-sm text-slate-100">Khóa mục tiêu cận chiến</span>
        <span className="block text-xs text-slate-400">Phím ` (dưới Esc) chọn địch trên màn hình. Bấm A để chạy tới tầm đánh.</span>
      </span>
      <span aria-hidden="true" data-target-reticle-preview="" className="ml-auto block size-9 shrink-0 self-center bg-no-repeat"
        style={{ backgroundImage: `url(${TARGET_RETICLE_SRC})`, backgroundSize: '300% 200%', backgroundPosition: '0% 100%' }} />
    </label>
    <label className="flex cursor-pointer items-start gap-3 border-t border-slate-800 px-3 py-3">
      <input type="checkbox" role="switch" aria-label="Tự đánh khi đổi mục tiêu" checked={autoAttackOnFocus}
        onChange={(event) => onAutoAttackOnFocus?.(event.currentTarget.checked)} className="mt-1 h-4 w-4 shrink-0 accent-teal-400" />
      <span className="min-w-0 flex-1"><span className="block text-sm text-slate-100">Tự đánh khi đổi mục tiêu</span>
        <span className="block text-xs text-slate-400">Bấm dấu huyền để áp sát và đánh thường liên tục vào mục tiêu mới. Di chuyển hoặc dùng chiêu để hủy.</span>
      </span>
    </label>
  </>);
}

function AudioDialog({ onClose, settings, ...mixer }: AudioMixerProps & { onClose: () => void; settings?: CombatSettingsProps }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  return (
    <dialog id="game-audio-dialog" ref={dialog} aria-labelledby="game-audio-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onKeyDown={event => event.stopPropagation()}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100%_-_2rem))] overflow-y-auto border border-slate-700 bg-[#0b1220] p-5 text-slate-100 shadow-2xl backdrop:bg-black/60">
      <header className="mb-4 flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <h2 id="game-audio-title" className="font-display text-lg font-bold">{settings ? 'Cài Đặt' : 'Âm thanh'}</h2>
        <button type="button" onClick={onClose} aria-label="Đóng cài đặt âm thanh"
          className="flex h-9 w-9 cursor-pointer items-center justify-center border border-slate-700 hover:border-teal-400 focus-visible:ring-2 focus-visible:ring-teal-400">
          <X className="h-4 w-4" />
        </button>
      </header>
      {settings && <h3 className="mb-3 text-sm font-semibold text-amber-200">Âm thanh</h3>}
      <AudioMixer {...mixer} />
      {settings && (
        <section aria-label="Điều khiển" className="mt-5 border border-slate-800">
          <h3 className="px-3 py-2 text-sm font-semibold text-amber-200">Điều khiển</h3>
          <CombatSettings {...settings} />
        </section>
      )}
    </dialog>
  );
}

export const GameModals: React.FC<GameModalsProps> = ({
  gameState,
  activeModal,
  onBuyIoniaGear,
  hud,
  muted = false,
  onToggleMute,
  volume = DEFAULT_GAME_VOLUME,
  onVolume,
  channelVolumes = DEFAULT_CHANNEL_VOLUME,
  onChannelVolume,
  meleeTargeting = false,
  onMeleeTargeting,
  autoAttackOnFocus = false,
  onAutoAttackOnFocus,
  onCloseModal,
  onResume,
  onRestart,
  onRespawn,
  onReturnTitle,
  onBuyPotion,
  onUpgradeHpPotion,
  onTravelRegion,
}) => {
  const [playerTab, setPlayerTab] = useState<'stats' | 'skills'>('stats');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [upgradeResult, setUpgradeResult] = useState<{ ok: boolean; message: string } | null>(null);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
  };

  const audioMixer = { muted, onToggleMute, volume, onVolume, channelVolumes, onChannelVolume };
  const combatSettings = { meleeTargeting, onMeleeTargeting, autoAttackOnFocus, onAutoAttackOnFocus };
  if (activeModal === 'AUDIO') return <AudioDialog onClose={onCloseModal} {...audioMixer} settings={gameState === 'TITLE_MENU' ? combatSettings : undefined} />;

  if (gameState === 'PAUSED') {
    return (
      <ModalShell title="Tạm Dừng">
        <p className="mb-6 text-sm text-slate-300">
          Ngọn gió tạm lắng xuống. Bạn muốn tiếp tục cuộc hành trình tại Runeterra?
        </p>
        <details className="mb-4 border border-slate-800">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-200">Cài đặt</summary>
          <CombatSettings {...combatSettings} />
          <KeyboardControlsGuide champion={hud?.champion ?? 'yasuo'} />
        </details>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="h-11 bg-teal-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-teal-400 whitespace-nowrap cursor-pointer"
          >
            Tiếp Tục
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="h-11 border border-slate-800 bg-transparent px-5 text-sm font-medium text-slate-400 transition-colors hover:text-slate-200 whitespace-nowrap cursor-pointer"
          >
            Về Màn Hình Chính
          </button>
        </div>
      </ModalShell>
    );
  }

  if (gameState === 'GAME_OVER') {
    const retryRavine = !hud.isDevMode && hud.regionId === 'wasteland_prologue';
    const checkpoint = retryRavine ? 'wasteland_prologue' : getStoryRespawnRegion(hud.unlockedRegions);
    return (
      <ModalShell title={`${CHAMPION_NAMES[hud.champion]} Đã Gục Ngã`}>
        <p className="mb-4 text-sm text-slate-300">
          {hud.devDuel ? 'Bắt đầu lại kèo đấu với bot hiện tại.' : retryRavine ? 'Thử lại từ đầu Đèo Gió. Quái xuất hiện lại; cấp độ, kinh nghiệm và trang bị được giữ nguyên.' : `Hồi sinh tại ${REGIONS[checkpoint].name}, giữ nguyên trang bị và cấp độ hiện tại.`}
        </p>
        {!hud.isDevMode && Boolean(hud.deathGoldAmount) && (
          <p className="mb-4 text-sm text-amber-300">
            Rơi {hud.deathGoldAmount} vàng. Quay lại nhấn F để nhặt. Chết thêm lần nữa trước khi nhặt sẽ mất túi này.
          </p>
        )}
        <div className="mb-6 flex items-center gap-4 text-xs text-slate-400 font-mono-num">
          <span>Cấp {hud.level}</span>
          <span aria-hidden="true">·</span>
          <span>{hud.totalKills} Quái đã hạ</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-amber-300"><img src="/assets/icons/money_icon.svg" alt="" className="h-4 w-4" />{hud.gold}</span>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onRespawn}
            className="h-11 flex-1 bg-teal-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-teal-400 whitespace-nowrap cursor-pointer"
          >
            {hud.devDuel ? 'Đấu lại' : retryRavine ? 'Thử Lại Đèo Gió' : checkpoint === 'ionia_village' ? 'Hồi Sinh Tại Làng' : 'Hồi Sinh Tại Đèo Gió'}
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="h-11 border border-slate-700 bg-slate-900 px-5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap cursor-pointer"
          >
            Màn Hình Chính
          </button>
        </div>
      </ModalShell>
    );
  }

  if (gameState === 'VICTORY') {
    return (
      <ModalShell title="Chinh Phục Runeterra">
        <p className="mb-4 text-sm leading-relaxed text-slate-200">
          Yasuo đã vượt qua Rừng Linh Hồn Ionia, đột phá Pháo Đài Noxus và đánh bại Hoàng Đế Cát Azir Huyễn Ảnh tại Shurima!
        </p>
        <div className="mb-6 grid grid-cols-3 gap-3 border border-slate-800 bg-slate-950/70 p-3 text-center font-mono-num">
          <div>
            <div className="text-[11px] text-slate-400">Cấp Độ</div>
            <div className="text-lg font-bold text-teal-300">{hud.level}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Đã Hạ Gục</div>
            <div className="text-lg font-bold text-slate-100">{hud.totalKills}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Tài Sản</div>
            <div className="inline-flex items-center justify-center gap-1 text-lg font-bold text-amber-300"><img src="/assets/icons/money_icon.svg" alt="" className="h-5 w-5" />{hud.gold}</div>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onResume}
            className="h-11 flex-1 bg-teal-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-teal-400 whitespace-nowrap cursor-pointer"
          >
            Tiếp Tục Khám Phá
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="h-11 border border-slate-700 bg-slate-900 px-5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap cursor-pointer"
          >
            Chơi Lại
          </button>
        </div>
      </ModalShell>
    );
  }

  if (!activeModal) return null;

  if (activeModal === 'NPC_ELDER' || activeModal === 'QUEST_LOG') {
    const activeQuest = QUESTS[hud.questIndex];
    const isElder = activeModal === 'NPC_ELDER';
    const karmaUnlocked = hud.unlockedRegions.includes('ionia_village');
    return (
      <ModalShell title={isElder ? 'Sư Phụ Souma · Nhiệm Vụ' : 'Danh Sách Nhiệm Vụ'} onClose={onCloseModal}>
        <p className="mb-4 text-sm leading-relaxed text-slate-300">
          {isElder
            ? '“Gió không bao giờ đứng yên một chỗ. Hãy rèn giũa thanh kiếm của con qua các vùng đất Runeterra.”'
            : 'Theo dõi toàn bộ nhiệm vụ đã hoàn thành, nhiệm vụ hiện tại và các chặng tiếp theo tại Runeterra.'}
        </p>

        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {QUESTS.map((q, idx) => {
            const done = idx < hud.questIndex;
            const active = idx === hud.questIndex;
            return (
              <div
                key={q.id}
                className={`border p-3 ${
                  active
                    ? 'border-teal-500/70 bg-teal-950/30'
                    : done
                    ? 'border-emerald-800/60 bg-emerald-950/20'
                    : 'border-slate-800 bg-slate-950/60 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100">
                    {idx + 1}. {q.title}
                  </span>
                  <span
                    className={`text-xs font-mono-num whitespace-nowrap ${
                      done ? 'text-emerald-300' : active ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    {done ? '✓ Hoàn thành' : active ? `${Math.min(hud.questKills, q.targetCount)}/${q.targetCount}` : 'Chưa mở'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">{q.description}</p>
                <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400 font-mono-num">
                  <span>Vùng: {q.regionHint}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300">+{q.rewardGold} Vàng</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-purple-300">+{q.rewardExp} EXP</span>
                </div>
              </div>
            );
          })}

          <div
            className={`border p-3 ${
              hud.firstPotionGranted
                ? 'border-emerald-800/60 bg-emerald-950/20'
                : karmaUnlocked
                ? 'border-teal-500/70 bg-teal-950/30'
                : 'border-slate-800 bg-slate-950/60 opacity-60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-100">
                Nhiệm vụ phụ · Gặp Karma nhận 2 Bình máu Poro
              </span>
              <span
                className={`text-xs font-mono-num whitespace-nowrap ${
                  hud.firstPotionGranted ? 'text-emerald-300' : karmaUnlocked ? 'text-teal-300' : 'text-slate-400'
                }`}
              >
                {hud.firstPotionGranted ? '✓ Hoàn thành' : karmaUnlocked ? 'Đang thực hiện' : 'Chưa mở'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Nói chuyện với Karma tại Làng Cổ Ionia để nhận 2 Bình máu Poro miễn phí.
            </p>
            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400 font-mono-num">
              <span>Vùng: Làng Cổ Ionia</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-300">+2 Bình máu Poro</span>
            </div>
          </div>
        </div>

        {activeQuest ? (
          <div className="mt-4 text-xs text-teal-300">
            Nhiệm vụ hiện tại: Đi tới {activeQuest.regionHint} để hoàn thành mục tiêu.
          </div>
        ) : (
          <div className="mt-4 text-xs text-emerald-300">
            Bạn đã hoàn thành toàn bộ nhiệm vụ cốt truyện Runeterra!
          </div>
        )}
      </ModalShell>
    );
  }

  if (activeModal === 'PLAYER_STATS') {
    const num = (value: number) => value.toLocaleString('vi-VN');
    const percent = (ratio: number) => `${(ratio * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;
    const stats: { label: string; value: string; icon: string | null; detail: string; color?: string }[] = [
      { label: 'Máu tối đa', value: num(hud.maxHp), icon: CHAMPION_STAT_ICONS.health, detail: 'Lượng máu tối đa của tướng.', color: '#fb7185' },
      ...(hud.resource ? [{ label: RESOURCE_STYLE[hud.resource.kind].label + ' tối đa', value: num(hud.resource.max), icon: null, detail: 'Giới hạn tối đa của tài nguyên dùng để thi triển kỹ năng.', color: RESOURCE_STYLE[hud.resource.kind].color }] : []),
      { label: 'Công kích', value: num(hud.attackDamage), icon: CHAMPION_STAT_ICONS.attack, detail: 'Chỉ số dùng để tính sát thương đòn đánh thường và kỹ năng có tỉ lệ Công kích.' },
      { label: 'Sức mạnh phép thuật', value: num(hud.magicPower), icon: CHAMPION_STAT_ICONS.magicPower, detail: 'Chỉ số dùng cho kỹ năng có tỉ lệ Sức mạnh phép thuật.' },
      { label: 'Giáp', value: num(hud.armor), icon: CHAMPION_STAT_ICONS.armor, detail: 'Giảm sát thương vật lý nhận vào.' },
      { label: 'Kháng phép', value: num(hud.magicResist), icon: CHAMPION_STAT_ICONS.magicResist, detail: 'Giảm sát thương phép nhận vào.' },
      { label: 'Tốc độ đánh', value: hud.attackSpeed.toFixed(2), icon: CHAMPION_STAT_ICONS.attackSpeed, detail: 'Số đòn đánh thường mỗi giây.' },
      { label: 'Tốc độ di chuyển', value: num(Math.round(hud.moveSpeed)), icon: CHAMPION_STAT_ICONS.moveSpeed, detail: 'Tốc độ di chuyển tính theo đơn vị mỗi giây.' },
      { label: 'Tỉ lệ chí mạng', value: percent(getChampionCritChance(hud.level)), icon: CRITICAL_HIT_ICON_SRC, detail: `Sát thương chí mạng: ${percent(CRITICAL_DAMAGE_MULTIPLIER)} sát thương gốc, trước giáp hoặc kháng phép.` },
    ];
    return (
      <ModalShell
        title={<span className="inline-flex flex-wrap items-center gap-x-2"><span>{CHAMPION_NAMES[hud.champion]}</span><span className="inline-flex items-center gap-1.5"><img src={CHAMPION_STAT_ICONS.level} alt="" className="h-4 w-4 shrink-0 object-contain" />Lv.{hud.level}</span></span>}
        onClose={() => { setPlayerTab('stats'); onCloseModal(); }}
      >
        <div className="mb-4 grid grid-cols-2 gap-2" aria-label="Thông tin tướng" role="group">
          {(['stats', 'skills'] as const).map((tab) => (
            <button
              key={tab}
              id={`champion-${tab}-tab`}
              type="button"
              aria-pressed={playerTab === tab}
              onClick={() => setPlayerTab(tab)}
              className={`min-h-10 border px-3 text-sm font-semibold cursor-pointer ${playerTab === tab ? 'border-teal-500 bg-teal-950/60 text-teal-200' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}
            >
              {tab === 'stats' ? 'Chỉ số' : 'Kỹ năng'}
            </button>
          ))}
        </div>
        {playerTab === 'skills' ? <ChampionSkillPanel key={hud.champion} hud={hud} /> : (
          <div id="champion-stats-panel" aria-labelledby="champion-stats-tab" className="grid grid-cols-2 gap-2" data-champion-icon-stats>
            {stats.map(({ label, value, icon, detail, color }, i) => (
              <div key={label} className="relative flex min-w-0 items-center justify-between gap-2 border border-slate-700/80 bg-slate-900/70 px-2.5 py-1">
                <button
                  type="button"
                  aria-label={label}
                  aria-describedby={`champion-stat-tip-${i}`}
                  onClick={(e) => e.currentTarget.focus()}
                  onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.currentTarget.blur(); } }}
                  className="peer inline-flex h-8 w-8 shrink-0 cursor-help items-center justify-center rounded focus-visible:outline-2 focus-visible:outline-teal-300"
                >
                  {icon ? <img src={icon} alt="" className="h-5 w-5 object-contain" /> : <Droplet aria-hidden="true" className="h-5 w-5" style={{ color }} />}
                </button>
                <span data-stat-value className="text-right text-sm font-bold text-slate-100 font-mono-num" style={{ color }}>{value}</span>
                <span
                  id={`champion-stat-tip-${i}`}
                  role="tooltip"
                  className={`pointer-events-none absolute z-10 hidden w-52 max-w-[calc(100vw-5rem)] border border-slate-600 bg-[#090f1c] px-2.5 py-2 text-xs text-slate-200 shadow-xl peer-[:hover]:block peer-focus:block ${i % 2 ? 'right-0' : 'left-0'} ${Math.floor(i / 2) === Math.floor((stats.length - 1) / 2) ? 'bottom-full mb-1' : 'top-full mt-1'}`}
                >
                  <strong className="mb-0.5 block text-amber-200">{label}</strong>
                  {detail}
                </span>
              </div>
            ))}
          </div>
        )}
      </ModalShell>
    );
  }

  if (activeModal === 'NPC_MERCHANT' || activeModal === 'NPC_SHEN' || activeModal === 'NPC_IRELIA' || activeModal === 'BAG_UPGRADE') {
    const merchant = activeModal !== 'BAG_UPGRADE';
    const weaponMerchant = activeModal === 'NPC_SHEN' || activeModal === 'NPC_IRELIA';
    const gearKey = activeModal === 'NPC_SHEN' ? 'guard' : 'blade';
    const gear = IONIA_GEAR[gearKey];
    const nextPotionUpgrade = getNextPoroPotionUpgrade(hud.hpPotionHealPercent);
    const canUpgradePotion = Boolean(nextPotionUpgrade && hud.gold >= nextPotionUpgrade.cost);

    return (
      <ModalShell
        title={activeModal === 'NPC_MERCHANT' ? 'Karma · Bình máu Poro' : activeModal === 'NPC_SHEN' ? 'Shen · Vũ khí phòng thủ' : activeModal === 'NPC_IRELIA' ? 'Irelia · Vũ khí tấn công' : 'Túi Đồ & Vật Phẩm'}
        onClose={onCloseModal}
        merchant={merchant}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3 text-sm font-mono-num">
          <span className="text-slate-300">Tài sản hiện có</span>
          <span className="inline-flex items-center gap-1 text-base font-bold text-amber-300"><img src="/assets/icons/money_icon.svg" alt="" className="h-5 w-5" />{hud.gold}</span>
        </div>

        {feedback && (
          <div className="mb-4 border border-teal-500/40 bg-teal-950/40 px-3 py-2 text-xs text-teal-200">
            {feedback}
          </div>
        )}

        {weaponMerchant && (
          <section className="mb-3 border border-sky-700/60 bg-sky-950/40 p-3 text-sm text-sky-100">
            <div className="font-bold">{gear.title}</div>
            <p className="mt-1 text-xs">{gearKey === 'blade' ? '+12 Công' : '+10 Giáp · +10 Kháng phép'}</p>
            <button className="mt-2 min-h-9 rounded bg-sky-600 px-3 text-xs font-bold disabled:opacity-40" type="button"
              disabled={!!hud.ioniaGear?.[gearKey] || hud.gold < gear.cost}
              onClick={() => showFeedback(onBuyIoniaGear(gearKey).message)}>
              {hud.ioniaGear?.[gearKey] ? 'Đã trang bị' : `Mua · ${gear.cost} vàng`}
            </button>
          </section>
        )}
        <div className={activeModal === 'NPC_MERCHANT' ? 'mx-auto max-w-xl' : ''}>
        {activeModal === 'NPC_MERCHANT' && (
          <div className="space-y-3">
          <div className="flex items-center gap-2 border border-teal-700/50 bg-teal-950/30 p-2">
            <img src="/assets/aistudio/image_3bef3627.png" alt="Karma" className="h-16 w-16 shrink-0 rounded object-cover" />
            <div>
              <div className="font-display text-sm font-bold text-teal-200">Karma</div>
              <p className="mt-1 text-xs leading-relaxed text-slate-200">
                Hãy mang Bình máu Poro theo. Ta có thể giúp ngươi nâng cấp nó khi cần.
              </p>
            </div>
          </div>
          <section className="border border-amber-600/50 bg-amber-950/20 p-3">
            <div className="font-display text-sm font-bold text-amber-200">Nâng cấp Bình máu Poro</div>
            <p className="mt-1 text-xs text-slate-300">
              Hiện tại: hồi {hud.hpPotionHealPercent}% HP / 6 giây · mang tối đa {hud.hpPotionCapacity} bình
            </p>
            {nextPotionUpgrade ? (
              <button
                type="button"
                disabled={!canUpgradePotion}
                onClick={() => {
                  if (!canUpgradePotion) return;
                  setUpgradeResult(onUpgradeHpPotion());
                }}
                className={`mt-2 w-full px-3 py-2 text-xs font-semibold transition-colors ${
                  canUpgradePotion
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                    : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                }`}
              >
                Nâng lên {nextPotionUpgrade.healPercent}% ({nextPotionUpgrade.cost.toLocaleString('vi-VN')} Vàng)
                {nextPotionUpgrade.addsPotion ? ' · +1 bình' : ''}
              </button>
            ) : (
              <div className="mt-2 text-xs font-semibold text-emerald-300">Đã tối đa: 20% HP · 5 bình</div>
            )}
          </section>
          </div>
        )}

        {activeModal === 'BAG_UPGRADE' && (
          <div className="border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
              <img src={PORO_POTION_ICON_SRC} alt="" className="h-6 w-6 rounded-sm object-contain" />
              Bình máu Poro (1)
            </div>
            <div className="mt-1 text-xs text-slate-400 font-mono-num">
              Có: {hud.hpPotions}/{hud.hpPotionCapacity} · Hồi {hud.hpPotionHealPercent}% HP / 6 giây
            </div>
            <button
              type="button"
              disabled={!hud.firstPotionGranted || hud.hpPotions >= hud.hpPotionCapacity}
              onClick={() => showFeedback(onBuyPotion('hp').message)}
              className="mt-3 h-9 w-full bg-slate-800 text-xs font-semibold text-amber-300 transition-colors hover:bg-slate-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              {!hud.firstPotionGranted ? 'Gặp Karma trước' : hud.hpPotions >= hud.hpPotionCapacity ? 'Đã đủ bình' : 'Mua (35 Vàng)'}
            </button>
          </div>
        )}
        </div>
        {activeModal === 'NPC_MERCHANT' && upgradeResult && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4" role="presentation">
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="potion-upgrade-result-title"
              className={`w-full max-w-sm border bg-[#0b1220] p-5 text-center shadow-2xl ${upgradeResult.ok ? 'border-emerald-500/70' : 'border-rose-500/70'}`}
            >
              <div className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full text-2xl font-bold ${upgradeResult.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}>
                {upgradeResult.ok ? '✓' : '×'}
              </div>
              <h3 id="potion-upgrade-result-title" className={`font-display text-lg font-bold ${upgradeResult.ok ? 'text-emerald-200' : 'text-rose-200'}`}>
                {upgradeResult.ok ? 'Nâng cấp thành công' : 'Nâng cấp thất bại'}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{upgradeResult.message}</p>
              <button
                type="button"
                autoFocus
                onClick={() => setUpgradeResult(null)}
                className={`mt-5 h-10 w-full font-semibold text-slate-950 cursor-pointer ${upgradeResult.ok ? 'bg-emerald-400 hover:bg-emerald-300' : 'bg-rose-400 hover:bg-rose-300'}`}
              >
                Đã hiểu
              </button>
            </section>
          </div>
        )}
      </ModalShell>
    );
  }

  if (activeModal === 'WORLD_MAP') {
    const travelLockReason = hud.bossTravelLockReason ?? (hud.yoneSpiritTimer !== null ? YONE_SPIRIT_TRAVEL_HINT : undefined);
    const travelBlocked = travelLockReason !== undefined;
    return (
      <ModalShell title="Bản Đồ Runeterra" onClose={onCloseModal} wide>
        {travelLockReason && <p className="mb-3 text-xs text-rose-300" role="status">{travelLockReason}</p>}
        <div className="relative overflow-hidden border-4 border-[#6b442a] bg-[#132027]">
          <img src="/assets/maps/runeterra-overview.webp" alt="Địa hình Runeterra với Ionia, Noxus và Shurima" className="block w-full" />
          {REGION_ORDER.map((id) => {
            const current = hud.regionId === id;
            const unlocked = hud.unlockedRegions.includes(id);
            const onOpeningRoute = !hud.isDevMode && (hud.regionId === 'wasteland_prologue' || hud.regionId === 'ionia_bridge');
            const needsPotion = !hud.isDevMode && id === 'ionia_forest' && !hud.firstPotionGranted;
            const minimum = hud.isDevMode ? undefined : getForwardLevelRequirement(hud.regionId, id, hud.level);
            const blocked = onOpeningRoute || needsPotion || minimum !== undefined;
            const region = REGIONS[id];
            const status = current
              ? 'Vị trí hiện tại'
              : minimum !== undefined
                ? `Cần cấp ${minimum} (hiện cấp ${hud.level})`
                : !unlocked
                  ? 'Chưa mở khóa'
                  : onOpeningRoute
                    ? 'Đi bộ qua Cầu Gió trước'
                    : needsPotion
                      ? 'Gặp Karma ở Làng Cổ Ionia trước'
                      : travelBlocked ? 'Không thể dịch chuyển lúc này' : 'Nhấn để dịch chuyển';
            return (
              <div
                key={id}
                style={{ left: `${WORLD_MAP_POINTS[id].x}%`, top: `${WORLD_MAP_POINTS[id].y}%` }}
                className="group absolute z-10 -translate-x-1/2 -translate-y-1/2 hover:z-20 focus-within:z-20"
              >
                <button
                  type="button"
                  disabled={!unlocked || current || travelBlocked || blocked}
                  aria-label={`${region.name} · ${region.subtitle} · ${status}`}
                  onClick={() => {
                    if (onTravelRegion(id)) onCloseModal();
                  }}
                  className={`flex h-6 w-6 items-center justify-center rounded-full sm:h-7 sm:w-7 ${
                    unlocked && !current && !travelBlocked && !blocked ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full border border-white/90 sm:h-3 sm:w-3 ${
                    current ? 'bg-amber-400 shadow-[0_0_8px_2px_rgba(250,204,21,.7)]' :
                    unlocked && !blocked && !travelBlocked ? 'bg-teal-400 shadow-[0_0_5px_1px_rgba(45,212,191,.65)]' :
                    'bg-slate-600/80'
                  }`} />
                </button>
                <div role="tooltip" className={`pointer-events-none absolute left-1/2 z-30 w-44 -translate-x-1/2 border border-amber-600/70 bg-[#0b1220]/95 px-3 py-2 text-center opacity-0 shadow-xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 ${WORLD_MAP_POINTS[id].y < 35 ? 'top-full mt-2' : 'bottom-full mb-2'}`}>
                  <div className="font-display text-sm font-bold text-amber-100">{region.name}</div>
                  <div className="text-[11px] text-slate-300">{region.subtitle} · Cấp {REGION_MIN_LEVEL[id]}+</div>
                  <div className={`mt-1 text-[11px] ${current ? 'text-amber-300' : unlocked && !travelBlocked && !blocked ? 'text-teal-300' : 'text-slate-400'}`}>{status}</div>
                </div>
              </div>
            );
          })}
        </div>
      </ModalShell>
    );
  }

  return null;
};

interface ModalShellProps {
  title: React.ReactNode;
  onClose?: () => void;
  wide?: boolean;
  merchant?: boolean;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, onClose, wide, merchant, children }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
    <div
      className={`max-h-[calc(100dvh-2rem)] w-full overflow-y-auto border border-slate-700 bg-[#0b1220] shadow-2xl ${merchant ? 'max-w-xl p-4' : 'p-6'} ${wide ? '' : merchant ? '' : 'max-w-lg'}`}
      style={wide ? { maxWidth: 'min(64rem, 88vw, calc((100dvh - 11rem) * 2.094 + 3rem))' } : undefined}
    >
      <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-800 pb-3">
        <h2 className="font-display text-lg font-bold tracking-wide text-slate-100">{title}</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-8 w-8 items-center justify-center border border-slate-700 text-slate-400 transition-colors hover:border-slate-500 hover:text-slate-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {children}
    </div>
  </div>
);
