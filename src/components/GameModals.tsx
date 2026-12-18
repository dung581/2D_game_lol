import { Check, Lock, Shield, Sword, X } from 'lucide-react';
import React, { useState } from 'react';
import { GameScreenState, HudSnapshot, RegionId } from '../game/types';
import {
  ARMOR_TIERS,
  PORO_POTION_ICON_SRC,
  QUESTS,
  REGION_ORDER,
  REGIONS,
  WEAPON_TIERS,
} from '../game/worldData';
import { YONE_SPIRIT_TRAVEL_HINT } from '../game/yone';
import { Minimap } from './Minimap';

const WORLD_MAP_POINTS: Record<RegionId, { x: number; y: number }> = {
  wasteland_prologue: { x: 43, y: 77 },
  ionia_village: { x: 63, y: 21 },
  ionia_forest: { x: 66, y: 25 },
  noxus_bastion: { x: 39, y: 28 },
  shurima_ruins: { x: 43, y: 75 },
};

export type ActiveModalType =
  | null
  | 'NPC_ELDER'
  | 'NPC_MERCHANT'
  | 'WORLD_MAP'
  | 'BAG_UPGRADE';

interface GameModalsProps {
  gameState: GameScreenState;
  activeModal: ActiveModalType;
  hud: HudSnapshot;
  onCloseModal: () => void;
  onResume: () => void;
  onRestart: () => void;
  onRespawn: () => void;
  onReturnTitle: () => void;
  onBuyPotion: (type: 'hp' | 'mp' | 'wind') => { ok: boolean; message: string };
  onUpgradeWeapon: () => { ok: boolean; message: string };
  onUpgradeArmor: () => { ok: boolean; message: string };
  onTravelRegion: (regionId: RegionId) => boolean;
}

export const GameModals: React.FC<GameModalsProps> = ({
  gameState,
  activeModal,
  hud,
  onCloseModal,
  onResume,
  onRestart,
  onRespawn,
  onReturnTitle,
  onBuyPotion,
  onUpgradeWeapon,
  onUpgradeArmor,
  onTravelRegion,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
  };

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
          <button
            type="button"
            onClick={onRestart}
            className="h-11 border border-slate-700 bg-slate-900 px-5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-500 whitespace-nowrap cursor-pointer"
          >
            Chơi Lại Từ Đầu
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
    return (
      <ModalShell title={hud.champion === 'yone' ? 'Yone Đã Gục Ngã' : 'Yasuo Đã Gục Ngã'}>
        <p className="mb-4 text-sm text-slate-300">
          {hud.devDuel ? 'Bắt đầu lại kèo đấu với bot hiện tại.' : 'Hồi sinh tại Làng Cổ Ionia với đầy đủ trang bị và cấp độ hiện tại.'}
        </p>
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
            {hud.devDuel ? 'Đấu lại' : 'Hồi Sinh Tại Làng'}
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

  if (activeModal === 'NPC_ELDER') {
    const activeQuest = QUESTS[hud.questIndex];
    return (
      <ModalShell title="Sư Phụ Souma · Nhiệm Vụ" onClose={onCloseModal}>
        <p className="mb-5 text-sm leading-relaxed text-slate-300">
          “Gió không bao giờ đứng yên một chỗ. Hãy rèn giũa thanh kiếm của con qua các vùng đất Runeterra.”
        </p>

        <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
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
                    ? 'border-slate-800 bg-slate-900/40 opacity-70'
                    : 'border-slate-800 bg-slate-950/60 opacity-55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100">
                    {idx + 1}. {q.title}
                  </span>
                  <span className="text-xs font-mono-num text-amber-300 whitespace-nowrap">
                    {done ? 'Hoàn thành' : active ? `${Math.min(hud.questKills, q.targetCount)}/${q.targetCount}` : 'Chưa mở'}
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
        </div>

        {activeQuest && (
          <div className="mt-4 text-xs text-teal-300">
            Nhiệm vụ hiện tại: Đi tới {activeQuest.regionHint} để hoàn thành mục tiêu.
          </div>
        )}
      </ModalShell>
    );
  }

  if (activeModal === 'NPC_MERCHANT' || activeModal === 'BAG_UPGRADE') {
    const curWeapon = WEAPON_TIERS[hud.weaponTier];
    const nextWeapon = WEAPON_TIERS[hud.weaponTier + 1];
    const curArmor = ARMOR_TIERS[hud.armorTier];
    const nextArmor = ARMOR_TIERS[hud.armorTier + 1];

    return (
      <ModalShell
        title={activeModal === 'NPC_MERCHANT' ? 'Thương Nhân Kenji · Rèn & Dược Phẩm' : 'Trang Bị & Rèn Kiếm'}
        onClose={onCloseModal}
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

        <div className="space-y-4">
          {/* Potions / Items 1, 2, 3 */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <img src={PORO_POTION_ICON_SRC} alt="" className="h-5 w-5 rounded-sm object-contain" />
                Bình máu Poro (1)
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 font-mono-num">
                Có: {hud.hpPotions} · Hồi 16% HP / 6 giây
              </div>
              <button
                type="button"
                onClick={() => showFeedback(onBuyPotion('hp').message)}
                className="mt-2.5 h-8 w-full bg-slate-800 text-[11px] font-semibold text-amber-300 transition-colors hover:bg-slate-700 cursor-pointer"
              >
                Mua (35 Vàng)
              </button>
            </div>

            <div className="border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-xs font-semibold text-sky-300">Nội Lực (2)</div>
              <div className="mt-0.5 text-[11px] text-slate-400 font-mono-num">
                Có: {hud.mpPotions} · +55% MP
              </div>
              <button
                type="button"
                onClick={() => showFeedback(onBuyPotion('mp').message)}
                className="mt-2.5 h-8 w-full bg-slate-800 text-[11px] font-semibold text-amber-300 transition-colors hover:bg-slate-700 cursor-pointer"
              >
                Mua (30 Vàng)
              </button>
            </div>

            <div className="border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-xs font-semibold text-teal-300">Phong Đan (3)</div>
              <div className="mt-0.5 text-[11px] text-slate-400 font-mono-num">
                Có: {hud.windElixirs} · +Công/Tốc
              </div>
              <button
                type="button"
                onClick={() => showFeedback(onBuyPotion('wind').message)}
                className="mt-2.5 h-8 w-full bg-slate-800 text-[11px] font-semibold text-amber-300 transition-colors hover:bg-slate-700 cursor-pointer"
              >
                Mua (45 Vàng)
              </button>
            </div>
          </div>

          {/* Weapon Upgrade */}
          <div className="border border-slate-800 bg-slate-950/70 p-3.5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Sword className="h-5 w-5 text-teal-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-slate-100">{curWeapon.name}</div>
                <div className="text-xs text-slate-400 font-mono-num">
                  Công +{curWeapon.atkBonus} {nextWeapon ? `-> Tiếp theo: ${nextWeapon.name} (+${nextWeapon.atkBonus})` : '· Tối đa'}
                </div>
              </div>
            </div>
            {nextWeapon ? (
              <button
                type="button"
                onClick={() => showFeedback(onUpgradeWeapon().message)}
                className="h-10 px-4 bg-teal-500 text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-400 whitespace-nowrap shrink-0 cursor-pointer font-mono-num"
              >
                Rèn ({nextWeapon.cost} Vàng)
              </button>
            ) : (
              <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">Tối Đa</span>
            )}
          </div>

          {/* Armor Upgrade */}
          <div className="border border-slate-800 bg-slate-950/70 p-3.5 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Shield className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-slate-100">{curArmor.name}</div>
                <div className="text-xs text-slate-400 font-mono-num">
                  HP +{curArmor.hpBonus} · Giáp +{curArmor.defBonus}
                  {nextArmor ? ` -> ${nextArmor.name}` : ' · Tối đa'}
                </div>
              </div>
            </div>
            {nextArmor ? (
              <button
                type="button"
                onClick={() => showFeedback(onUpgradeArmor().message)}
                className="h-10 px-4 bg-amber-500 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer font-mono-num"
              >
                Nâng ({nextArmor.cost} Vàng)
              </button>
            ) : (
              <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">Tối Đa</span>
            )}
          </div>
        </div>
      </ModalShell>
    );
  }

  if (activeModal === 'WORLD_MAP') {
    const travelBlocked = hud.yoneSpiritTimer !== null;
    return (
      <ModalShell title="Bản Đồ Runeterra · Dịch Chuyển Nhanh" onClose={onCloseModal} wide>
        <p className={`mb-4 text-xs ${travelBlocked ? 'text-rose-300' : 'text-slate-400'}`}>
          {travelBlocked ? YONE_SPIRIT_TRAVEL_HINT : 'Chọn vùng đất đã mở khóa để dịch chuyển tức thời như Cổng Làng Ninja School.'}
        </p>

        <div className="mb-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(220px,280px)]">
          <div className="relative self-start overflow-hidden border-4 border-[#6b442a] bg-[#132027]">
            <img src="/assets/maps/runeterra-overview.png" alt="Địa hình Runeterra với Ionia, Noxus và Shurima" className="block w-full" />
            <div
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-amber-400 p-1 shadow-[0_0_14px_5px_rgba(250,204,21,.7)]"
              style={{ left: `${WORLD_MAP_POINTS[hud.regionId].x}%`, top: `${WORLD_MAP_POINTS[hud.regionId].y}%` }}
              title={REGIONS[hud.regionId].name}
            />
          </div>
          <Minimap regionId={hud.regionId} player={hud.minimapPlayer} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {REGION_ORDER.map((id) => {
            const reg = REGIONS[id];
            const unlocked = hud.unlockedRegions.includes(id);
            const current = hud.regionId === id;

            return (
              <button
                key={id}
                type="button"
                disabled={!unlocked || current || travelBlocked}
                onClick={() => {
                  if (onTravelRegion(id)) {
                    onCloseModal();
                  }
                }}
                className={`group relative overflow-hidden border text-left transition-colors cursor-pointer ${
                  current
                    ? 'border-teal-400 bg-teal-950/40'
                    : unlocked && !travelBlocked
                    ? 'border-slate-700 bg-slate-900/80 hover:border-teal-400/70'
                    : 'border-slate-800 bg-slate-950/70 opacity-60 cursor-not-allowed'
                }`}
              >
                <div className="relative h-20 w-full overflow-hidden">
                  <img
                    src={reg.bgImage}
                    alt={reg.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090f1c] via-[#090f1c]/40 to-transparent" />
                </div>

                <div className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-slate-100">{reg.name}</div>
                    <div className="text-[11px] text-slate-400">{reg.subtitle}</div>
                  </div>
                  {current ? (
                    <Check className="h-4 w-4 text-teal-400 shrink-0" />
                  ) : !unlocked || travelBlocked ? (
                    <Lock className="h-4 w-4 text-slate-500 shrink-0" />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </ModalShell>
    );
  }

  return null;
};

interface ModalShellProps {
  title: string;
  onClose?: () => void;
  wide?: boolean;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({ title, onClose, wide, children }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
    <div className={`max-h-[calc(100vh-2rem)] w-full overflow-y-auto border border-slate-700 bg-[#0b1220] p-6 shadow-2xl ${wide ? 'max-w-6xl' : 'max-w-lg'}`}>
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
