import { QuestJournal } from './QuestJournal';
import {ShopTradeTabs,type ShopSellAction,type ShopOffer} from './ShopTradeTabs';
import { GameVersionLabel } from './GameVersionLabel';
import { type TrialChampion } from '../game/systems/championTrial';
import { PlayerInventory, type BagItemAction } from './PlayerInventory';
import { getNextManaPotionUpgrade,sanitizeManaPotionPercent,MANA_POTION_SECONDS,MANA_POTION_MAX_HEAL_PERCENT,potionBuyPrice } from '../game/systems/bagItems';
import { Droplet } from 'lucide-react';
import { resourceStyle } from '../game/systems/combatResource';
import { CRITICAL_DAMAGE_MULTIPLIER, getChampionCritChance } from '../game/systems/combat';
import { TARGET_RETICLE_SRC } from '../game/systems/targetReticle';
import { KeyboardControlsGuide } from './KeyboardControlsGuide';
import { DEFAULT_CHANNEL_VOLUME, DEFAULT_GAME_VOLUME, type AudioChannel } from '../game/settings';
import { IONIA_GEAR, UPGRADED_BOOTS, isUpgradedBoots, ownsBasicBoots, gearPurchasePrice, getGearDescription, IONIA_GEAR_SLOT_LABELS, isIoniaGearEquipped, equippedGearInSlot, type IoniaGear } from '../game/systems/ioniaGear';
import { Keyboard, Settings, Swords, Volume2, VolumeX, X } from 'lucide-react';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { shopViewportInsets } from './shopViewport';
import { GameScreenState, HudSnapshot, RegionId } from '../game/types';
import {
  CHAMPION_NAMES,
  CHAMPION_STAT_ICONS,
  CRITICAL_HIT_ICON_SRC,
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
  ionia_wind_temple: { x: 76, y: 29 },
  ionia_spirit_falls: { x: 83, y: 35 },
  ionia_border_gate: { x: 74, y: 43 },
  noxus_bastion: { x: 39, y: 28 },
  shurima_ruins: { x: 46, y: 75 },
};

export type ActiveModalType =
  | null
  | 'AUDIO'
  | 'CONFIRM_NEW_GAME'
  | 'NPC_MERCHANT'
  | 'NPC_SHEN'
  | 'NPC_IRELIA'
  | 'NPC_HAYUN'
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
  onOpenSettings?: () => void;
  onResume: () => void;
  onRestart: () => void;
  onConfirmNewGame?: () => void;
  onRespawn: () => void;
  onReturnTitle: () => void;
  onBagAction?: BagItemAction;
  onBuyTrial?: () => {ok:boolean;message:string};
  onSellShopItem?: ShopSellAction;
  onTrial?: (champion:TrialChampion) => {ok:boolean;message:string};
  onBuyPotion: (type: 'hp'|'mp') => { ok: boolean; message: string };
  onUpgradeManaPotion?: () => {ok:boolean;message:string};
  onUpgradeHpPotion: () => { ok: boolean; message: string };
  onTravelRegion: (regionId: RegionId) => boolean;
}

function VolumeSlider({ label, value, onChange }: { label: string; value: number; onChange?: (value: number) => void }) {
  const percent = Math.round(value * 100);
  return (
    <label className="grid gap-1.5 border-b border-slate-800 pb-3 text-sm text-slate-200" >
      <span className="flex justify-between gap-3"><span>{label}</span><span className="font-mono-num text-teal-300">{percent}%</span></span>
      <input type="range" aria-label={label} min={0} max={100} step={1} value={percent}
        onChange={event => onChange?.(Number(event.currentTarget.value) / 100)}
        className="h-5 w-full cursor-pointer accent-teal-400"  />
    </label>
  );
}

type AudioMixerProps = Pick<GameModalsProps, 'muted' | 'onToggleMute' | 'volume' | 'onVolume' | 'channelVolumes' | 'onChannelVolume'>;

function AudioMixer({ muted, onToggleMute, volume = DEFAULT_GAME_VOLUME, onVolume,
  channelVolumes = DEFAULT_CHANNEL_VOLUME, onChannelVolume }: AudioMixerProps) {
  return (
    <div className="grid gap-3" >
      <VolumeSlider label="Âm lượng game" value={volume} onChange={onVolume} />
      <VolumeSlider label="Hiệu ứng (SFX)" value={channelVolumes.sfx} onChange={value => onChannelVolume?.('sfx', value)} />
      <VolumeSlider label="Giọng tướng" value={channelVolumes.voice} onChange={value => onChannelVolume?.('voice', value)} />
      <button type="button" onClick={onToggleMute}
        className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-none border border-slate-700 bg-slate-900 px-3 text-sm text-slate-200 hover:border-teal-400 focus-visible:ring-2 focus-visible:ring-teal-400">
        {muted ? <VolumeX aria-hidden="true" className="size-4" /> : <Volume2 aria-hidden="true" className="size-4" />}
        {muted ? 'Bật lại âm thanh' : 'Tắt tiếng tất cả'}
      </button>
    </div>
  );
}

type CombatSettingsProps = Pick<GameModalsProps, 'meleeTargeting' | 'onMeleeTargeting' | 'autoAttackOnFocus' | 'onAutoAttackOnFocus'>;

function CombatSettings({ meleeTargeting, onMeleeTargeting, autoAttackOnFocus, onAutoAttackOnFocus }: CombatSettingsProps) {
  const options=[
    {title:'Khóa mục tiêu cận chiến',detail:'Máy tính: phím ` chọn địch, A chạy tới tầm đánh. Điện thoại: chạm địch hoặc nút Đổi mục tiêu.',enabled:meleeTargeting,change:onMeleeTargeting,reticle:true},
    {title:'Tự đánh khi đổi mục tiêu',detail:'Đổi mục tiêu hoặc bấm Đánh để áp sát và đánh liên tục. Di chuyển hoặc dùng chiêu để hủy.',enabled:autoAttackOnFocus,change:onAutoAttackOnFocus},
  ];
  return <div className="divide-y divide-slate-800">
    {options.map(item=><label key={item.title} className="flex cursor-pointer items-start gap-3 py-3 first:pt-0">
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-100">{item.title}</span>
        <span className="mt-1 block text-xs leading-relaxed text-slate-400">{item.detail}</span>
      </span>
      {item.reticle&&<span aria-hidden="true" data-target-reticle-preview="" className="block size-8 shrink-0 self-center bg-no-repeat"
        style={{backgroundImage:`url(${TARGET_RETICLE_SRC})`,backgroundSize:'300% 200%',backgroundPosition:'0% 100%'}}/>}
      <span className="flex shrink-0 flex-col items-center gap-1 pt-0.5">
        <input type="checkbox" role="switch" aria-label={item.title} checked={Boolean(item.enabled)}
          onChange={event=>item.change?.(event.currentTarget.checked)} className="peer sr-only"/>
        <span aria-hidden="true" className="relative block h-6 w-11 rounded-full border border-slate-600 bg-slate-800 after:absolute after:left-0.5 after:top-0.5 after:size-[18px] after:rounded-full after:bg-slate-400 after:transition-transform peer-checked:border-teal-400 peer-checked:bg-teal-700 peer-checked:after:translate-x-5 peer-checked:after:bg-white peer-focus-visible:ring-2 peer-focus-visible:ring-teal-300"/>
        <span aria-hidden="true" className="text-[10px] text-slate-400 peer-checked:text-teal-300">{item.enabled?'Bật':'Tắt'}</span>
      </span>
    </label>)}
  </div>;
}

const SETTINGS_TABS=[
  {id:'audio',title:'Âm thanh',icon:Volume2},
  {id:'combat',title:'Chiến đấu',icon:Swords},
  {id:'controls',title:'Điều khiển',icon:Keyboard},
] as const;
type SettingsTab=typeof SETTINGS_TABS[number]['id'];

function SettingsDialog({ onClose, settings, champion, ...mixer }: AudioMixerProps & {
  onClose: () => void; settings: CombatSettingsProps; champion: NonNullable<GameModalsProps['hud']>['champion'];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab,setTab]=useState<SettingsTab>('audio');
  const panel=useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => { if (element?.open) element.close(); };
  }, []);
  useEffect(()=>{if(panel.current)panel.current.scrollTop=0;},[tab]);
  return (
    <dialog id="game-audio-dialog" ref={dialog} aria-labelledby="game-audio-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onKeyDown={event => event.stopPropagation()}
      className="m-auto h-[min(32rem,calc(100dvh_-_1.5rem))] max-h-[calc(100dvh_-_1.5rem)] sm:h-[min(34rem,calc(100dvh_-_1.5rem))] w-[min(40rem,calc(100%_-_1.5rem))] max-w-none flex-col overflow-hidden rounded-none border border-slate-700 bg-[#0b1220] text-slate-100 shadow-2xl backdrop:bg-black/65 open:flex">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3 py-1.5 sm:px-5 sm:py-2">
        <h2 id="game-audio-title" className="font-display text-base font-bold sm:text-lg">Cài đặt</h2>
        <button type="button" onClick={onClose} aria-label="Đóng cài đặt"
          className="flex size-8 cursor-pointer sm:size-10 items-center justify-center rounded-none border border-slate-700 hover:border-teal-400 focus-visible:ring-2 focus-visible:ring-teal-400">
          <X aria-hidden="true" className="size-4" />
        </button>
      </header>
      <div role="tablist" aria-label="Danh mục cài đặt" className="grid shrink-0 grid-cols-3 border-b border-slate-800 bg-slate-950/45 px-2 sm:px-4">
        {SETTINGS_TABS.map((item,index)=><button key={item.id} id={'settings-'+item.id} role="tab" type="button"
          aria-selected={tab===item.id} aria-controls={'settings-panel-'+item.id} tabIndex={tab===item.id?0:-1}
          onClick={()=>setTab(item.id)}
          onKeyDown={event=>{
            const next=event.key==='ArrowRight'?(index+1)%3:event.key==='ArrowLeft'?(index+2)%3:event.key==='Home'?0:event.key==='End'?2:-1;
            if(next<0)return;
            event.preventDefault();
            const nextTab=SETTINGS_TABS[next].id;setTab(nextTab);
            dialog.current?.querySelector<HTMLElement>('#settings-'+nextTab)?.focus();
          }}
          className={`flex min-h-9 cursor-pointer items-center justify-center gap-1 sm:min-h-11 sm:gap-1.5 border-b-2 px-1 text-xs font-semibold transition-colors sm:text-sm ${tab===item.id?'border-teal-400 bg-teal-950/40 text-teal-200':'border-transparent text-slate-400 hover:text-slate-100'}`}>
          <item.icon aria-hidden="true" className="size-4 shrink-0"/><span>{item.title}</span>
        </button>)}
      </div>
      <div ref={panel} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-2 sm:px-4 sm:py-4 [scrollbar-color:#334155_transparent] [scrollbar-width:thin] sm:px-5">
        <section role="tabpanel" id="settings-panel-audio" aria-labelledby="settings-audio" hidden={tab!=='audio'}>
          <AudioMixer {...mixer}/>
        </section>
        <section role="tabpanel" id="settings-panel-combat" aria-labelledby="settings-combat" hidden={tab!=='combat'}>
          <CombatSettings {...settings}/>
        </section>
        <section role="tabpanel" id="settings-panel-controls" aria-labelledby="settings-controls" hidden={tab!=='controls'}>
          <KeyboardControlsGuide champion={champion}/>
        </section>
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 px-4 py-2 text-[10px] text-slate-400 sm:px-5">
        <span>Cài đặt được lưu tự động</span>
        <GameVersionLabel location="settings" className="text-right" />
      </footer>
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
  onOpenSettings,
  onCloseModal,
  onResume,
  onRestart,
  onConfirmNewGame,
  onRespawn,
  onReturnTitle,
  onBuyPotion,
  onBagAction,
  onBuyTrial,
  onSellShopItem,
  onTrial,
  onUpgradeHpPotion,
  onUpgradeManaPotion,
  onTravelRegion,
}) => {
  const [playerTab, setPlayerTab] = useState<'stats' | 'skills'>('stats');
  const audioMixer = { muted, onToggleMute, volume, onVolume, channelVolumes, onChannelVolume };
  const combatSettings = { meleeTargeting, onMeleeTargeting, autoAttackOnFocus, onAutoAttackOnFocus };
  if (activeModal === 'CONFIRM_NEW_GAME') return <NewGameConfirmation onCancel={onCloseModal} onConfirm={onConfirmNewGame} />;
  if (activeModal === 'AUDIO') return <SettingsDialog onClose={onCloseModal} {...audioMixer} settings={combatSettings} champion={hud?.champion ?? 'yasuo'} />;

  if (gameState === 'PAUSED') {
    return (
      <ModalShell title="Tạm Dừng">
        <p className="mb-6 text-sm text-slate-300">
          Ngọn gió tạm lắng xuống. Bạn muốn tiếp tục cuộc hành trình tại Runeterra?
        </p>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="h-11 bg-teal-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-teal-400 whitespace-nowrap cursor-pointer"
          >
            Tiếp Tục
          </button>
          <button type="button" onClick={onOpenSettings} aria-haspopup="dialog"
            className="flex h-11 cursor-pointer items-center justify-center gap-2 border border-slate-700 px-5 text-sm font-medium text-slate-200 hover:border-teal-400">
            <Settings aria-hidden="true" className="size-4" /> Cài đặt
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
      <ModalShell title={hud.bridgeCollapsed ? 'Cầu Gió Đã Sập' : `${CHAMPION_NAMES[hud.champion]} Đã Gục Ngã`}>
        <p className="mb-4 text-sm text-slate-300">
          {hud.bridgeCollapsed ? 'Cả đội đã rơi xuống vực. Quay lại thử trận Atakhan; cấp độ và trang bị được giữ nguyên.' : hud.devDuel ? 'Bắt đầu lại kèo đấu với bot hiện tại.' : retryRavine ? 'Thử lại từ đầu Đèo Gió. Quái xuất hiện lại; cấp độ, kinh nghiệm và trang bị được giữ nguyên.' : `Hồi sinh tại ${REGIONS[checkpoint].name}, giữ nguyên trang bị và cấp độ hiện tại.`}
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
            {hud.bridgeRetryAvailable ? 'Đánh Lại Cầu Gió' : hud.devDuel ? 'Đấu lại' : retryRavine ? 'Thử Lại Đèo Gió' : checkpoint === 'ionia_village' ? 'Hồi Sinh Tại Làng' : 'Hồi Sinh Tại Đèo Gió'}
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

  if (activeModal === 'QUEST_LOG') {
    return (
      <ModalShell title="Danh Sách Nhiệm Vụ" onClose={onCloseModal}>
        <QuestJournal hud={hud} />
      </ModalShell>
    );
  }

  if (activeModal === 'PLAYER_STATS' || activeModal === 'BAG_UPGRADE') {
    const num = (value: number) => value.toLocaleString('vi-VN');
    const percent = (ratio: number) => `${(ratio * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;
    const stats: { label: string; value: string; icon: string | null; detail: string; color?: string }[] = [
      { label: 'Máu tối đa', value: num(hud.maxHp), icon: CHAMPION_STAT_ICONS.health, detail: 'Lượng máu tối đa của tướng.', color: '#fb7185' },
      ...(hud.resource ? [{ label: resourceStyle(hud.resource.kind,hud.champion).label + ' tối đa', value: num(hud.resource.max), icon: null, detail: hud.champion==='yasuo' ? 'Di chuyển để tích Nộ; đủ 100 tạo khiên nội tại.' : 'Giới hạn tối đa của tài nguyên dùng để thi triển kỹ năng.', color: resourceStyle(hud.resource.kind,hud.champion).color }] : []),
      { label: 'Công kích', value: num(hud.attackDamage), icon: CHAMPION_STAT_ICONS.attack, detail: 'Chỉ số dùng để tính sát thương đòn đánh thường và kỹ năng có tỉ lệ Công kích.' },
      { label: 'Sức mạnh phép thuật', value: num(hud.magicPower), icon: CHAMPION_STAT_ICONS.magicPower, detail: 'Chỉ số dùng cho kỹ năng có tỉ lệ Sức mạnh phép thuật.' },
      { label: 'Giáp', value: num(hud.armor), icon: CHAMPION_STAT_ICONS.armor, detail: 'Giảm sát thương vật lý nhận vào.' },
      { label: 'Kháng phép', value: num(hud.magicResist), icon: CHAMPION_STAT_ICONS.magicResist, detail: 'Giảm sát thương phép nhận vào.' },
      { label: 'Tốc độ đánh', value: hud.attackSpeed.toFixed(2), icon: CHAMPION_STAT_ICONS.attackSpeed, detail: 'Số đòn đánh thường mỗi giây.' },
      { label: 'Tốc độ di chuyển', value: num(Math.round(hud.moveSpeed)), icon: CHAMPION_STAT_ICONS.moveSpeed, detail: 'Tốc độ di chuyển tính theo đơn vị mỗi giây.' },
      { label: 'Hút máu toàn phần', value: percent(hud.omnivamp ?? 0), icon: CHAMPION_STAT_ICONS.omnivamp, color: '#34d399', detail: 'Hồi máu theo sát thương đòn đánh và kỹ năng sau giảm thiểu, tính cả khiên, bù nhìn và sát thương dư. Không tính kết liễu tức thì.' },
      { label: 'Tỉ lệ chí mạng', value: percent(getChampionCritChance(hud.level)), icon: CRITICAL_HIT_ICON_SRC, detail: `Sát thương chí mạng: ${percent(CRITICAL_DAMAGE_MULTIPLIER)} sát thương gốc, trước giáp hoặc kháng phép.` },
    ];
    return (
      <ModalShell
        title={<span className="inline-flex flex-wrap items-center gap-x-2"><span>{CHAMPION_NAMES[hud.champion]}</span><span className="inline-flex items-center gap-1.5"><img src={CHAMPION_STAT_ICONS.level} alt="" className="h-4 w-4 shrink-0 object-contain" />Lv.{hud.level}</span></span>}
        onClose={() => { setPlayerTab('stats'); onCloseModal(); }}
        wide inventory
      >
        <PlayerInventory hud={hud} onAction={onBagAction} onTrial={onTrial} left={<>
        <div className="mb-1.5 grid grid-cols-2 gap-1 sm:mb-2 sm:gap-1.5" aria-label="Thông tin tướng" role="group">
          {(['stats', 'skills'] as const).map((tab) => (
            <button
              key={tab}
              id={`champion-${tab}-tab`}
              type="button"
              aria-pressed={playerTab === tab}
              onClick={() => setPlayerTab(tab)}
              className={`min-h-7 border px-1.5 text-[11px] font-semibold cursor-pointer sm:min-h-8 sm:px-2 sm:text-xs ${playerTab === tab ? 'border-teal-500 bg-teal-950/60 text-teal-200' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}
            >
              {tab === 'stats' ? 'Chỉ số' : 'Kỹ năng'}
            </button>
          ))}
        </div>
        {playerTab === 'skills' ? <ChampionSkillPanel key={hud.champion} hud={hud} /> : (
          <div id="champion-stats-panel" aria-labelledby="champion-stats-tab" className="grid grid-cols-2 gap-1 sm:gap-1.5" data-champion-icon-stats>
            {stats.map(({ label, value, icon, detail, color }, i) => (
              <div key={label} className="relative flex min-w-0 items-center justify-between gap-1 border border-slate-700/80 bg-slate-900/70 px-1.5 py-0 sm:gap-1.5 sm:px-2 sm:py-0.5">
                <button
                  type="button"
                  aria-label={label}
                  aria-describedby={`champion-stat-tip-${i}`}
                  onClick={(e) => e.currentTarget.focus()}
                  onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.currentTarget.blur(); } }}
                  className="peer inline-flex h-5 w-5 shrink-0 sm:h-6 sm:w-6 cursor-help items-center justify-center rounded focus-visible:outline-2 focus-visible:outline-teal-300"
                >
                  {icon ? <img src={icon} alt="" className="h-3.5 w-3.5 object-contain sm:h-4 sm:w-4" /> : <Droplet aria-hidden="true" className="h-3.5 w-3.5 sm:h-4 sm:w-4" style={{ color }} />}
                </button>
                <span data-stat-value className="text-right text-[11px] sm:text-xs font-bold text-slate-100 font-mono-num" style={{ color }}>{value}</span>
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
        </>} />
      </ModalShell>
    );
  }

  if (activeModal === 'NPC_MERCHANT' || activeModal === 'NPC_SHEN' || activeModal === 'NPC_IRELIA' || activeModal === 'NPC_HAYUN') {
    const unavailable = () => ({ok:false,message:'Cửa hàng chưa sẵn sàng.'});
    const gearOffer = (id:IoniaGear):ShopOffer => {
      const gear=IONIA_GEAR[id], upgrading=isUpgradedBoots(id)&&ownsBasicBoots(hud), price=gearPurchasePrice(id,hud), equipped=isIoniaGearEquipped(hud.ioniaGear,id), stored=!!hud.ioniaGearStored?.[id];
      return {id,count:Number(equipped||stored),level:gear.minLevel,
        actionLabel:upgrading?'Nâng cấp':undefined,
        description:getGearDescription(id)+(upgrading?' · Giày thường sẽ được dùng làm nguyên liệu.':'')+(equippedGearInSlot(hud.ioniaGear,gear.slot)&&!equipped&&!(upgrading&&equippedGearInSlot(hud.ioniaGear,gear.slot)==='boots')?` · Mua sẽ đổi ô ${IONIA_GEAR_SLOT_LABELS[gear.slot]} đang đeo.`:''),
        disabledReason:equipped?'Đã trang bị':stored?'Đã có trong ba lô':hud.level<gear.minLevel?`Cần cấp ${gear.minLevel}`:hud.gold<price?'Không đủ vàng':undefined,
        buy:()=>onBuyIoniaGear?.(id)??unavailable()};
    };
    const manaPercent=sanitizeManaPotionPercent(hud.manaPotionHealPercent);
    const hpUpgrade=getNextPoroPotionUpgrade(hud.hpPotionHealPercent),mpUpgrade=getNextManaPotionUpgrade(manaPercent);
    const mayBuyMana=hud.resource?.kind==='mana'||(!hud.isDevMode&&hud.champion==='yasuo');
    const hpOffer:ShopOffer={id:'hp',count:hud.hpPotions,description:`Hồi ${hud.hpPotionHealPercent}% HP tối đa trong 6 giây.`,
      disabledReason:hud.isDevMode&&hud.hpPotions>=99?'Đã đủ 99 bình HP':!hud.firstPotionGranted?'Nhận quà Karma trước':hud.gold<potionBuyPrice('hp',hud.hpPotionHealPercent)?'Không đủ vàng':undefined,
      buy:()=>onBuyPotion?.('hp')??unavailable(),
      upgrade:hpUpgrade?{label:`Nâng lên ${hpUpgrade.healPercent}% · ${hpUpgrade.cost.toLocaleString('vi-VN')} vàng`,disabled:hud.gold<hpUpgrade.cost||!onUpgradeHpPotion,run:()=>onUpgradeHpPotion?.()??unavailable()}
        :{label:'Đã tối đa: 20% HP',disabled:true,run:unavailable}};
    const mpOffer:ShopOffer={id:'mp',count:hud.manaPotions??0,description:`Hồi ${manaPercent}% MP tối đa trong ${MANA_POTION_SECONDS} giây · Chỉ tướng có Mana mới dùng được.`,
      disabledReason:!mayBuyMana?'Chỉ tướng dùng MP mới mua được':hud.isDevMode&&(hud.manaPotions??0)>=99?'Đã đủ 99 bình MP':hud.gold<potionBuyPrice('mp',manaPercent)?'Không đủ vàng':undefined,
      buy:()=>onBuyPotion?.('mp')??unavailable(),
      upgrade:mpUpgrade?{label:`Nâng lên ${mpUpgrade.healPercent}% · ${mpUpgrade.cost.toLocaleString('vi-VN')} vàng`,disabled:!mayBuyMana||hud.gold<mpUpgrade.cost||!onUpgradeManaPotion,run:()=>onUpgradeManaPotion?.()??unavailable()}
        :{label:`Đã tối đa: ${MANA_POTION_MAX_HEAL_PERCENT}% MP`,disabled:true,run:unavailable}};
    const offers=activeModal==='NPC_SHEN'?[gearOffer('doran'),gearOffer('doranHelmet')]:activeModal==='NPC_IRELIA'?[gearOffer('doranBlade'),gearOffer('scythe')]:activeModal==='NPC_HAYUN'?[gearOffer('boots'),...UPGRADED_BOOTS.map(gearOffer)]:[hpOffer,mpOffer,gearOffer('doranRing'),gearOffer('darkSeal')];
    const title=activeModal==='NPC_SHEN'?'Shen · Vũ khí phòng thủ':activeModal==='NPC_IRELIA'?'Irelia · Vũ khí tấn công':activeModal==='NPC_HAYUN'?'Hayun · Người Buôn Cổ Vật':'Karma · Cửa hàng bình hồi phục';
    return <ModalShell title={title} onClose={onCloseModal} merchant>
      <ShopTradeTabs key={activeModal} hud={hud} onSell={onSellShopItem} offers={offers}/>
    </ModalShell>;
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

/** Native modal traps focus, including the title's Enter shortcut and touch.
 * Cancel receives focus first; no save action occurs until explicit confirm. */
function NewGameConfirmation({onCancel,onConfirm}:{onCancel:()=>void;onConfirm?:()=>void}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current;
    if(dialog&&!dialog.open)dialog.showModal();
    return ()=>{if(dialog?.open)dialog.close();};
  },[]);
  return <dialog ref={ref} role="alertdialog" aria-modal="true" aria-labelledby="new-game-title" aria-describedby="new-game-warning"
    onCancel={event=>{event.preventDefault();onCancel();}}
    className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-none border border-amber-400/60 bg-[#0b1220] p-5 text-slate-100 shadow-2xl backdrop:bg-black/75">
    <h2 id="new-game-title" className="border-b border-slate-700 pb-3 font-display text-lg font-bold text-amber-200">Bắt đầu hành trình mới?</h2>
    <p id="new-game-warning" className="mt-4 text-sm leading-relaxed text-slate-300">
      Bạn có muốn dừng phần chơi hiện tại và bắt đầu lại từ đầu không? <strong className="text-amber-200">Tiến độ, cấp độ và vật phẩm đã lưu sẽ bị ghi đè.</strong>
    </p>
    <div className="mt-5 grid grid-cols-2 gap-3">
      <button type="button" autoFocus onClick={onCancel} className="min-h-11 border border-teal-500/70 bg-teal-950/80 px-3 py-2 text-sm font-semibold text-teal-100 hover:bg-teal-900 cursor-pointer">Hủy</button>
      <button type="button" onClick={onConfirm} className="min-h-11 border border-rose-500/70 bg-rose-950/80 px-3 py-2 text-sm font-semibold text-rose-100 hover:bg-rose-900 cursor-pointer">Chơi mới</button>
    </div>
  </dialog>;
}

interface ModalShellProps {
  title: React.ReactNode;
  onClose?: () => void;
  wide?: boolean;
  merchant?: boolean;
  inventory?:boolean;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, onClose, wide, merchant, inventory, children }) => {
  const [shopInsets,setShopInsets]=useState({top:132,bottom:16});
  useLayoutEffect(()=>{
    if(!merchant||typeof window==='undefined')return;
    const touch=window.matchMedia('(max-width: 767px), (pointer: coarse)');
    const hud=document.querySelector<HTMLElement>('[data-player-hud-stack]');
    const measure=()=>{
      const height=window.innerHeight;
      const bottom=hud?.getBoundingClientRect().bottom??100;
      const next=shopViewportInsets(height,bottom,touch.matches);
      setShopInsets(old=>old.top===next.top&&old.bottom===next.bottom?old:next);
    };
    measure();
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):undefined;
    if(hud)observer?.observe(hud);
    window.addEventListener('resize',measure);
    touch.addEventListener('change',measure);
    return ()=>{observer?.disconnect();window.removeEventListener('resize',measure);touch.removeEventListener('change',measure);};
  },[merchant]);
  return (
  <div data-merchant-layout={merchant?'responsive':undefined}
    style={merchant?shopInsets:undefined}
    className={`fixed inset-0 z-30 flex items-center justify-center ${merchant ? 'pointer-events-none bg-transparent px-2 [@media(min-width:768px)_and_(pointer:fine)]:justify-start' : 'bg-black/70 p-3 sm:p-4'}`}>
    <div data-shop-panel={merchant?'compact':undefined}
      className={`w-full overflow-y-auto border border-slate-700 bg-[#0b1220] shadow-2xl ${merchant ? 'pointer-events-auto max-h-full max-w-[22rem] [scrollbar-width:thin] bg-[#0b1220]/95 p-2.5' : inventory?'max-h-[calc(100dvh-1rem)] p-2 [scrollbar-width:thin] sm:p-3':'max-h-[calc(100dvh-2rem)] p-6'} ${wide ? '' : merchant ? '' : 'max-w-lg'}`}
      style={wide ? { maxWidth: inventory?'min(42rem, calc(100vw - 1rem))':'min(64rem, 88vw, calc((100dvh - 11rem) * 2.094 + 3rem))' } : undefined}
    >
      <div className={`flex items-center justify-between border-b border-slate-800 ${merchant?'mb-1.5 gap-2 pb-1.5':inventory?'mb-1.5 gap-2 pb-1.5 sm:mb-2 sm:pb-2':'mb-4 gap-4 pb-3'}`}>
        <h2 className={`min-w-0 font-display font-bold text-slate-100 ${merchant?'text-sm leading-tight':inventory?'text-sm leading-tight sm:text-base':'text-lg tracking-wide'}`}>{title}</h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className={`flex shrink-0 items-center justify-center border border-slate-700 text-slate-400 transition-colors hover:border-slate-500 hover:text-slate-100 cursor-pointer ${merchant||inventory?'size-7':'size-8'}`}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      {children}
    </div>
  </div>
  );
};
