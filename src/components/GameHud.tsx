import { ArrowUp, Backpack, Gamepad2, Map as MapIcon, Pause, RotateCw, Swords, Volume2, VolumeX, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { HudSnapshot } from '../game/types';
import {
  CHAMPION_PASSIVES, CHAMPION_PORTRAITS, LAST_BREATH_ICON_SRC, QUESTS,
  YASUO_PASSIVE_COOLDOWN, YASUO_R_MANA_COST, YASUO_W_MANA_COST,
} from '../game/worldData';
import { YONE_ASSETS } from '../game/yone';
import { TouchJoystick } from './TouchJoystick';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenMap: () => void;
  onOpenBag: () => void;
  onTriggerSkill: (skill: 'Q' | 'W' | 'E' | 'R' | 'A' | 'HP' | 'MP' | 'WIND' | 'INTERACT') => void;
  onTouchKey: (code: string, down: boolean) => void;
}

function detectTouchCapable(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth < 1024
  );
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  onToggleMute,
  onPause,
  onOpenMap,
  onOpenBag,
  onTriggerSkill,
  onTouchKey,
}) => {
  const [joystickOverride, setJoystickOverride] = useState<boolean | null>(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
    touchCapable: detectTouchCapable(),
  }));
  const [dismissRotateHint, setDismissRotateHint] = useState(false);

  useEffect(() => {
    const onResize = () => {
      setViewport({
        w: window.innerWidth,
        h: window.innerHeight,
        touchCapable: detectTouchCapable(),
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showJoystick = joystickOverride ?? viewport.touchCapable;
  const isCompactHeight = viewport.h <= 500;
  const isTabletLandscape = viewport.w >= 768 && viewport.w > viewport.h;
  const showPortraitHint =
    !dismissRotateHint && viewport.touchCapable && viewport.h > viewport.w && viewport.w < 920;

  const isYone = hud.champion === 'yone';
  const spiritActive = hud.yoneSpiritTimer !== null;
  const recallActive = hud.yoneRecallTimer !== null;
  const expPct = Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100));
  const showManaCost = !isYone && !hud.devNoCooldown;
  const statusTimer = hud.yoneRecallTimer ?? hud.yoneSpiritTimer;
  const activeBoss = hud.activeBoss;

  const currentQuest = QUESTS[hud.questIndex];

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-3.5 md:p-4"
      style={{
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Top Row: Player Stats | Region & Quest / Boss | Action Icons */}
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        {/* Top-Left: Champion Portrait & Meters */}
        <div className="flex shrink-0 items-center gap-2 bg-[#090f1c]/88 border border-slate-700/80 p-2">
          <div className="relative h-10 w-10 sm:h-12 sm:w-12 shrink-0">
            <div className={`h-full w-full rounded-full border-2 bg-slate-950 overflow-hidden ${isYone ? 'border-rose-400/80' : 'border-teal-400/70'}`}>
              <img
                src={CHAMPION_PORTRAITS[hud.champion]}
                alt={isYone ? 'Yone' : 'Yasuo'}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <span className="absolute -bottom-0.5 -right-1 border border-amber-400/50 bg-[#070b14]/95 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-300 font-mono-num">
              Lv.{hud.level}
            </span>
          </div>

          <div className="w-28 sm:w-36 md:w-40 space-y-1">
            <div className="flex items-center justify-between gap-1 text-[10px] font-medium text-slate-200 font-mono-num">
              <span>HP{hud.yoneShield > 0 && <span className="ml-1 text-white">+{hud.yoneShield}</span>}</span>
              <span>{hud.hp}/{hud.maxHp}</span>
            </div>
            <HealthBar hp={hud.hp} maxHp={hud.maxHp} shield={hud.yoneShield} executeReady={hud.duelPlayerExecuteReady} />
            <div className="flex min-h-6 items-center gap-1.5" aria-label="Trạng thái">
              <PassiveStatus champion={hud.champion} cd={hud.passiveCd} maxCd={hud.passiveMaxCd} />
              {statusTimer !== null && (
                <span className="pointer-events-auto relative flex h-6 items-center gap-1 overflow-hidden border border-rose-800 bg-rose-950/70 pr-1 text-[10px] text-rose-100 font-mono-num"
                  title={recallActive ? 'Đang nhập xác' : 'Xuất hồn'}>
                  <img src={`${YONE_ASSETS}/${recallActive ? 'e-back' : 'e-start'}.png`} alt="" className="h-full w-5 object-cover" />
                  {statusTimer.toFixed(1)}s
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-1 text-[10px] text-slate-300 font-mono-num whitespace-nowrap">
              <span>EXP {Math.floor(expPct)}%</span>
              <span className="text-amber-300 font-semibold">{hud.gold} Vàng</span>
            </div>
          </div>
        </div>

        {/* Top-Center: Region, Quest Objective & Boss Bar */}
        <div className="hidden sm:flex flex-col items-center gap-2 max-w-md text-center">
          <div className="bg-[#090f1c]/85 border border-slate-700/70 px-4 py-1.5">
            <div className="font-display text-sm font-bold tracking-wider text-teal-300">
              {hud.regionName}
            </div>
            {hud.isDevMode ? (
              <div className="mt-0.5 text-xs text-amber-300 font-mono-num">
                Chế Độ Dev · Phòng Thử Nghiệm Unit
              </div>
            ) : currentQuest ? (
              <div className="mt-0.5 text-xs text-slate-300 font-mono-num">
                <span>{currentQuest.title}</span>
                <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span>
                <span className="text-amber-300">
                  {Math.min(hud.questKills, currentQuest.targetCount)}/{currentQuest.targetCount}
                </span>
              </div>
            ) : (
              <div className="mt-0.5 text-xs text-amber-300">
                Đã hoàn thành tất cả nhiệm vụ Runeterra
              </div>
            )}
          </div>

          {!hud.isDevMode && !showJoystick && hud.regionId === 'wasteland_prologue' && hud.questIndex === 0 && (
            <div className="bg-[#090f1c]/82 border border-slate-700/70 px-3.5 py-1.5 text-[11px] text-slate-300 font-mono-num flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <span className={hud.tutorialFlags.moved ? 'text-teal-300' : 'text-slate-300'}>
                {hud.tutorialFlags.moved ? '✓' : '·'} Mũi tên/Space: Chạy & Nhảy
              </span>
              <span>· A: Đánh thường</span>
              <span className={hud.tutorialFlags.qTornado ? 'text-teal-300' : 'text-slate-300'}>
                {hud.tutorialFlags.qTornado ? '✓' : '·'} Q x3: Lốc Xoáy
              </span>
              <span className={hud.tutorialFlags.windWall ? 'text-teal-300' : 'text-slate-300'}>
                {hud.tutorialFlags.windWall ? '✓' : '·'} W: Tường Gió
              </span>
              <span className={hud.tutorialFlags.dash ? 'text-teal-300' : 'text-slate-300'}>
                {hud.tutorialFlags.dash ? '✓' : '·'} E: Lướt
              </span>
              <span className={hud.tutorialFlags.ult ? 'text-teal-300' : 'text-slate-300'}>
                {hud.tutorialFlags.ult ? '✓' : '·'} R: Trăn Trối
              </span>
            </div>
          )}

          {activeBoss && (
            <div key={activeBoss.uid} className="w-48 lg:w-64 bg-[#090f1c]/92 border border-rose-500/60 px-2.5 py-1.5">
              <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-semibold text-rose-200 font-mono-num">
                <span>{activeBoss.name}{activeBoss.level !== undefined && <span className="ml-1 text-amber-300">Lv.{activeBoss.level}</span>}</span>
                <span className="whitespace-nowrap">
                  {activeBoss.hp}/{activeBoss.maxHp}{activeBoss.shield > 0 && <span className="ml-1 text-white">+{activeBoss.shield}</span>}
                </span>
              </div>
              <HealthBar hp={activeBoss.hp} maxHp={activeBoss.maxHp} shield={activeBoss.shield} executeReady={activeBoss.yoneExecuteReady} />
              {activeBoss.champion && (
                <div className="mt-1">
                  <PassiveStatus champion={activeBoss.champion} cd={activeBoss.passiveCd} maxCd={YASUO_PASSIVE_COOLDOWN} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setJoystickOverride(!showJoystick)}
            aria-label={showJoystick ? 'Tắt Joystick cảm ứng' : 'Bật Joystick cảm ứng'}
            title={showJoystick ? 'Tắt Joystick cảm ứng' : 'Bật Joystick cảm ứng'}
            className={`flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center border transition-colors cursor-pointer ${
              showJoystick
                ? 'border-teal-400/80 bg-teal-950/85 text-teal-300'
                : 'border-slate-700/80 bg-[#090f1c]/90 text-slate-300 hover:border-teal-400/70 hover:text-teal-300'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenMap}
            title="Bản đồ Runeterra (M)"
            className="flex h-9 sm:h-11 items-center gap-1.5 border border-slate-700/80 bg-[#090f1c]/90 px-2.5 sm:px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapIcon className="h-4 w-4" />
            <span className="hidden lg:inline">Bản Đồ</span>
          </button>
          <button
            type="button"
            onClick={onOpenBag}
            title="Trang bị & Nâng cấp (B)"
            className="flex h-9 sm:h-11 items-center gap-1.5 border border-slate-700/80 bg-[#090f1c]/90 px-2.5 sm:px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/70 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Backpack className="h-4 w-4" />
            <span className="hidden lg:inline">Trang Bị</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center border border-slate-700/80 bg-[#090f1c]/90 text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Tạm dừng (Esc)"
            className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center border border-slate-700/80 bg-[#090f1c]/90 text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 cursor-pointer"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Gentle landscape hint on touch portrait viewports */}
      {showPortraitHint && (
        <div className="pointer-events-auto mx-auto flex items-center gap-2 border border-amber-400/60 bg-[#090f1c]/92 px-3 py-1.5 text-[11px] text-amber-200">
          <RotateCw className="h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>Xoay ngang màn hình để điều khiển Joystick mượt hơn</span>
          <button
            type="button"
            onClick={() => setDismissRotateHint(true)}
            aria-label="Đóng gợi ý xoay ngang"
            className="ml-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Transient Zone / Quest Banner */}
      {hud.bannerMessage && (
        <div className="mx-auto bg-[#090f1c]/90 border border-teal-500/50 px-5 py-1.5 text-center font-display text-sm sm:text-base font-bold tracking-wider text-teal-200">
          {hud.bannerMessage}
        </div>
      )}

      {/* Bottom Row: Landscape Joystick Split (Tablet/Mobile) OR Centered Desktop Hotbar */}
      <div className="flex flex-col items-center gap-2">
        {hud.nearbyPrompt && (
          <button
            type="button"
            onClick={() => onTriggerSkill('INTERACT')}
            className="pointer-events-auto bg-[#090f1c]/95 border border-amber-400/80 px-4 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 cursor-pointer"
          >
            {hud.nearbyPrompt}
          </button>
        )}

        {showJoystick ? (
          <div className="flex w-full items-end justify-between gap-2">
            {/* Bottom-Left: Multi-touch Analog Joystick */}
            <div className="flex items-end pb-0.5 pl-0.5 sm:pb-1 sm:pl-1">
              <TouchJoystick
                onTouchKey={onTouchKey}
                size={isCompactHeight ? 102 : isTabletLandscape ? 124 : 112}
              />
            </div>

            {/* Bottom-Center: Compact Consumables Strip */}
            <div className="pointer-events-auto flex items-center gap-1 bg-[#090f1c]/88 border border-slate-700/80 p-1">
              <button
                type="button"
                onClick={() => onTriggerSkill('HP')}
                title="Bình Máu (Phím 1)"
                className="relative flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 flex-col items-center justify-center border border-slate-700 bg-slate-900/90 text-rose-400 transition-colors hover:border-rose-400/70 cursor-pointer"
              >
                <span className="text-[10px] font-bold leading-none">+HP</span>
                <span className="text-[10px] text-slate-200 font-mono-num leading-tight">x{hud.hpPotions}</span>
              </button>

              {!isYone && (
                <button
                  type="button"
                  onClick={() => onTriggerSkill('MP')}
                  title={`Bình Nội Lực (Phím 2) · ${hud.mp}/${hud.maxMp} nội lực`}
                  className="relative flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 flex-col items-center justify-center border border-slate-700 bg-slate-900/90 text-sky-400 transition-colors hover:border-sky-400/70 cursor-pointer"
                >
                  <span className="text-[10px] font-bold leading-none">+MP</span>
                  <span className="text-[10px] text-slate-200 font-mono-num leading-tight">x{hud.mpPotions}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onTriggerSkill('WIND')}
                title={isYone
                  ? 'Cuồng Phong Đan (Phím 3): Hồi Q/E, +25% Công & +35% Tốc 8s'
                  : 'Cuồng Phong Đan (Phím 3): Sẵn sàng Nội Tại, hồi Q/E, +25% Công & +35% Tốc 8s'}
                className={`relative flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 flex-col items-center justify-center border transition-colors cursor-pointer ${
                  hud.windBuffTimer > 0
                    ? 'border-teal-300 bg-teal-950/90 text-teal-200'
                    : 'border-slate-700 bg-slate-900/90 text-teal-300 hover:border-teal-400/70'
                }`}
              >
                <span className="text-[10px] font-bold leading-none">
                  {hud.windBuffTimer > 0 ? `${Math.ceil(hud.windBuffTimer)}s` : 'Gió'}
                </span>
                <span className="text-[10px] text-slate-200 font-mono-num leading-tight">x{hud.windElixirs}</span>
              </button>
            </div>

            {/* Bottom-Right: Ergonomic Thumb Combat Cluster (Q/W/E/R + Basic Attack + Jump) */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5 pr-0.5 pb-0.5 sm:pr-1 sm:pb-1">
              {/* Skills Row: Q, W, E, R */}
              <div className="flex items-center gap-1 sm:gap-1.5 bg-[#090f1c]/88 border border-slate-700/85 p-1 sm:p-1.5">
                <SkillSlot
                  hotkey="Q"
                  label={isYone ? (hud.qStacks >= 2 ? 'Tử Kiếm Q3' : 'Tử Kiếm') : (hud.qStacks >= 2 ? 'Lốc Xoáy' : 'Bão Kiếm')}
                  cd={hud.cdQ}
                  maxCd={hud.maxCdQ}
                  highlight={hud.qStacks >= 2}
                  stacks={hud.qStacks}
                  onClick={() => onTriggerSkill('Q')}
                  iconSrc={
                    isYone
                      ? `${YONE_ASSETS}/${hud.qStacks >= 2 ? 'q3' : 'q'}.png`
                      : hud.qStacks >= 2
                      ? '/assets/aistudio/image_748dc827.png'
                      : hud.qStacks === 1
                      ? '/assets/aistudio/image_a8f04bfd.png'
                      : '/assets/aistudio/image_aae412ae.png'
                  }
                  touchMode
                />

                <SkillSlot
                  hotkey="W"
                  label={isYone ? 'Trảm Hồn' : 'Tường Gió'}
                  cd={hud.cdW}
                  maxCd={hud.maxCdW}
                  manaCost={showManaCost ? YASUO_W_MANA_COST : undefined}
                  mana={hud.mp}
                  onClick={() => onTriggerSkill('W')}
                  iconSrc={isYone ? `${YONE_ASSETS}/w.png` : '/assets/aistudio/image_f4f11d62.png'}
                  touchMode
                />

                <SkillSlot
                  hotkey="E"
                  label={isYone ? (recallActive ? 'Đang Về' : spiritActive ? 'Nhập Xác' : 'Xuất Hồn') : 'Quét Kiếm'}
                  cd={hud.cdE}
                  maxCd={hud.maxCdE}
                  highlight={isYone && spiritActive}
                  disabled={isYone && recallActive}
                  onClick={() => onTriggerSkill('E')}
                  iconSrc={isYone ? `${YONE_ASSETS}/${spiritActive ? 'e-back' : 'e-start'}.png` : '/assets/aistudio/image_a2c359c0.png'}
                  touchMode
                />

                <SkillSlot
                  hotkey="R"
                  label={isYone ? 'Đoạt Mệnh' : 'Trăn Trối'}
                  cd={hud.cdR}
                  maxCd={hud.maxCdR}
                  manaCost={showManaCost ? YASUO_R_MANA_COST : undefined}
                  mana={hud.mp}
                  highlight={hud.rReadyAirborne}
                  onClick={() => onTriggerSkill('R')}
                  iconSrc={isYone ? `${YONE_ASSETS}/r.png` : LAST_BREATH_ICON_SRC}
                  touchMode
                />
              </div>

              {/* Primary Thumb Row: Basic Attack (A) + Jump */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onTriggerSkill('A');
                  }}
                  style={{ touchAction: 'manipulation' }}
                  className="flex h-12 w-20 sm:h-13 sm:w-24 items-center justify-center gap-1.5 border border-amber-400/75 bg-[#090f1c]/92 text-amber-200 font-semibold text-xs shadow-lg active:bg-amber-500/25 cursor-pointer"
                >
                  <Swords className="h-4 w-4 text-amber-300" />
                  <span>Đánh (A)</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onTouchKey('Space', true);
                  }}
                  onPointerUp={() => onTouchKey('Space', false)}
                  onPointerCancel={() => onTouchKey('Space', false)}
                  onPointerLeave={() => onTouchKey('Space', false)}
                  style={{ touchAction: 'manipulation' }}
                  className="flex h-12 w-20 sm:h-13 sm:w-24 items-center justify-center gap-1.5 border border-teal-400/75 bg-[#090f1c]/92 text-teal-200 font-semibold text-xs shadow-lg active:bg-teal-500/25 cursor-pointer"
                >
                  <ArrowUp className="h-4 w-4 text-teal-300" />
                  <span>Nhảy</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Desktop Skill Hotbar */
          <div className="pointer-events-auto flex items-center gap-1.5 bg-[#090f1c]/90 border border-slate-700/85 p-1.5">
            {/* Q: Steel Tempest (Q1 -> Q2 -> Q3) */}
            <SkillSlot
              hotkey="Q"
              label={isYone ? (hud.qStacks >= 2 ? 'Tử Kiếm Q3' : 'Tử Kiếm') : (hud.qStacks >= 2 ? 'Lốc Xoáy' : 'Bão Kiếm')}
              cd={hud.cdQ}
              maxCd={hud.maxCdQ}
              highlight={hud.qStacks >= 2}
              stacks={hud.qStacks}
              onClick={() => onTriggerSkill('Q')}
              iconSrc={
                isYone
                  ? `${YONE_ASSETS}/${hud.qStacks >= 2 ? 'q3' : 'q'}.png`
                  : hud.qStacks >= 2
                  ? '/assets/aistudio/image_748dc827.png'
                  : hud.qStacks === 1
                  ? '/assets/aistudio/image_a8f04bfd.png'
                  : '/assets/aistudio/image_aae412ae.png'
              }
            />

            {/* W: Wind Wall */}
            <SkillSlot
              hotkey="W"
              label={isYone ? 'Trảm Hồn' : 'Tường Gió'}
              cd={hud.cdW}
              maxCd={hud.maxCdW}
              manaCost={showManaCost ? YASUO_W_MANA_COST : undefined}
              mana={hud.mp}
              onClick={() => onTriggerSkill('W')}
              iconSrc={isYone ? `${YONE_ASSETS}/w.png` : '/assets/aistudio/image_f4f11d62.png'}
            />

            {/* E: Sweeping Blade */}
            <SkillSlot
              hotkey="E"
              label={isYone ? (recallActive ? 'Đang Về' : spiritActive ? 'Nhập Xác' : 'Xuất Hồn') : 'Quét Kiếm'}
              cd={hud.cdE}
              maxCd={hud.maxCdE}
              highlight={isYone && spiritActive}
              disabled={isYone && recallActive}
              onClick={() => onTriggerSkill('E')}
              iconSrc={isYone ? `${YONE_ASSETS}/${spiritActive ? 'e-back' : 'e-start'}.png` : '/assets/aistudio/image_a2c359c0.png'}
            />

            {/* R: Last Breath */}
            <SkillSlot
              hotkey="R"
              label={isYone ? 'Đoạt Mệnh' : 'Trăn Trối'}
              cd={hud.cdR}
              maxCd={hud.maxCdR}
              manaCost={showManaCost ? YASUO_R_MANA_COST : undefined}
              mana={hud.mp}
              highlight={hud.rReadyAirborne}
              onClick={() => onTriggerSkill('R')}
              iconSrc={isYone ? `${YONE_ASSETS}/r.png` : LAST_BREATH_ICON_SRC}
            />

            <div className="mx-1 h-10 w-px bg-slate-700" />

            {/* Item 1: HP */}
            <button
              type="button"
              onClick={() => onTriggerSkill('HP')}
              title="Bình Máu (Phím 1)"
              className="relative flex h-12 w-11 shrink-0 flex-col items-center justify-center border border-slate-700 bg-slate-900/90 text-rose-400 transition-colors hover:border-rose-400/70 cursor-pointer"
            >
              <span className="absolute top-0.5 left-1 text-[10px] text-slate-400 font-mono-num">1</span>
              <span className="text-xs font-bold">+HP</span>
              <span className="text-[11px] text-slate-200 font-mono-num">x{hud.hpPotions}</span>
            </button>

            {!isYone && (
              <button
                type="button"
                onClick={() => onTriggerSkill('MP')}
                title={`Bình Nội Lực (Phím 2) · ${hud.mp}/${hud.maxMp} nội lực`}
                className="relative flex h-12 w-11 shrink-0 flex-col items-center justify-center border border-slate-700 bg-slate-900/90 text-sky-400 transition-colors hover:border-sky-400/70 cursor-pointer"
              >
                <span className="absolute top-0.5 left-1 text-[10px] text-slate-400 font-mono-num">2</span>
                <span className="text-xs font-bold">+MP</span>
                <span className="text-[11px] text-slate-200 font-mono-num">x{hud.mpPotions}</span>
              </button>
            )}

            {/* Item 3: Wind Elixir */}
            <button
              type="button"
              onClick={() => onTriggerSkill('WIND')}
              title={isYone
                ? 'Cuồng Phong Đan (Phím 3): Hồi Q/E, +25% Công & +35% Tốc 8s'
                : 'Cuồng Phong Đan (Phím 3): Sẵn sàng Nội Tại, hồi Q/E, +25% Công & +35% Tốc 8s'}
              className={`relative flex h-12 w-11 shrink-0 flex-col items-center justify-center border transition-colors cursor-pointer ${
                hud.windBuffTimer > 0
                  ? 'border-teal-300 bg-teal-950/90 text-teal-200'
                  : 'border-slate-700 bg-slate-900/90 text-teal-300 hover:border-teal-400/70'
              }`}
            >
              <span className="absolute top-0.5 left-1 text-[10px] text-slate-400 font-mono-num">3</span>
              <span className="text-xs font-bold">
                {hud.windBuffTimer > 0 ? `${Math.ceil(hud.windBuffTimer)}s` : 'Gió'}
              </span>
              <span className="text-[11px] text-slate-200 font-mono-num">x{hud.windElixirs}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

function HealthBar({ hp, maxHp, shield, executeReady = false }: {
  hp: number;
  maxHp: number;
  shield: number;
  executeReady?: boolean;
}) {
  // Keep the shield as a segment to the right of HP. If HP + shield exceeds
  // max HP, scale both segments together so the bar remains inside its frame.
  const visualMax = Math.max(1, maxHp, hp + shield);
  const width = (amount: number) => `${Math.max(0, Math.min(100, (amount / visualMax) * 100))}%`;
  const hpWidth = width(hp);
  const shieldWidth = width(shield);
  const tween = 'transition-[width,left,opacity] duration-200 ease-out motion-reduce:transition-none';
  return (
    <div
      role="meter"
      aria-label="Máu"
      aria-valuenow={Math.max(0, hp)}
      aria-valuemax={maxHp}
      aria-valuetext={`${Math.max(0, hp)}/${maxHp} HP${shield > 0 ? `, ${shield} giáp ảo` : ''}`}
      className={`relative h-2.5 w-full overflow-hidden border bg-slate-950 ${
        executeReady ? 'border-rose-300 motion-safe:animate-pulse' : 'border-slate-700/80'
      }`}
    >
      <div aria-hidden="true" className={`absolute left-0 top-0 bottom-px ${executeReady ? 'bg-rose-300' : 'bg-red-500'} ${tween}`}
        style={{ width: hpWidth }} />
      {shield > 0 && (
        <div aria-hidden="true" className={`absolute top-0 bottom-px bg-slate-100 ${tween}`}
          style={{ left: hpWidth, width: shieldWidth }} />
      )}
    </div>
  );
}

function CooldownClock({ cd, maxCd }: { cd: number; maxCd: number }) {
  if (cd <= 0 || maxCd <= 0) return null;
  const angle = Math.min(1, cd / maxCd) * 360;
  return <span aria-hidden="true" className="absolute inset-0"
    style={{ background: `conic-gradient(from 0deg, transparent 0deg ${360 - angle}deg, rgba(2,6,23,0.86) ${360 - angle}deg 360deg)` }} />;
}

function PassiveStatus({ champion, cd, maxCd }: { champion: HudSnapshot['champion']; cd: number; maxCd: number }) {
  const passive = CHAMPION_PASSIVES[champion];
  const remaining = champion === 'yasuo' ? cd : 0;
  const detail = champion === 'yasuo'
    ? (remaining > 0 ? ` • hồi sau ${Math.ceil(remaining)} giây` : ' • chặn hoặc giảm sát thương đòn kế tiếp')
    : ' • chí mạng';
  const title = passive.label + detail;
  return (
    <span className="pointer-events-auto relative block h-6 w-6 shrink-0 overflow-hidden border border-slate-600"
      tabIndex={0} role="img" aria-label={title} title={title}>
      <img src={passive.icon} alt="" className="h-full w-full object-cover" />
      <CooldownClock cd={remaining} maxCd={maxCd} />
      {remaining > 0 && (
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-[9px] font-bold text-white drop-shadow font-mono-num">
          {Math.ceil(remaining)}
        </span>
      )}
    </span>
  );
}

interface SkillSlotProps {
  hotkey: string;
  label: string;
  cd: number;
  maxCd: number;
  highlight?: boolean;
  manaCost?: number;
  mana?: number;
  disabled?: boolean;
  stacks?: number;
  touchMode?: boolean;
  onClick: () => void;
  iconSrc: string;
}

const SkillSlot: React.FC<SkillSlotProps> = ({
  hotkey,
  label,
  cd,
  maxCd,
  highlight,
  manaCost,
  mana = 0,
  disabled,
  stacks,
  touchMode = false,
  onClick,
  iconSrc,
}) => {
  const onCd = cd > 0;
  const lowMana = manaCost !== undefined && mana < manaCost;

  const lastPointerFireRef = React.useRef(0);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!touchMode || disabled) return;
    e.preventDefault();
    lastPointerFireRef.current = performance.now();
    onClick();
  };

  const handleClick = () => {
    if (disabled) return;
    if (touchMode && performance.now() - lastPointerFireRef.current < 450) {
      return;
    }
    onClick();
  };

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      disabled={disabled}
      style={{ touchAction: 'manipulation' }}
      title={manaCost === undefined ? label : `${label} · ${manaCost} nội lực (${mana} hiện có)`}
      className={`relative flex shrink-0 flex-col items-center justify-end overflow-hidden border transition-colors cursor-pointer disabled:cursor-default ${
        touchMode ? 'h-11 w-11 sm:h-12 sm:w-12' : 'h-10 w-10 sm:h-12 sm:w-12'
      } ${
        highlight
          ? 'border-teal-300 shadow-[0_0_12px_rgba(94,234,212,0.45)]'
          : 'border-slate-700 hover:border-teal-500/70'
      }`}
    >
      <img
        src={iconSrc}
        alt={label}
        referrerPolicy="no-referrer"
        className={`absolute inset-0 h-full w-full object-cover transition-transform duration-150 ${
          lowMana ? 'brightness-50 saturate-50' : 'brightness-95'
        }`}
      />
      <span className="absolute top-0 left-0 z-10 bg-[#070b14]/88 px-1 py-0.5 text-[10px] font-bold leading-none text-slate-100 font-mono-num">
        {hotkey}
      </span>
      {stacks !== undefined && stacks > 0 && (
        <span className="absolute top-0 right-0 z-10 bg-[#070b14]/88 px-1 py-0.5 text-[10px] font-bold leading-none text-teal-300 font-mono-num">
          {stacks}/2
        </span>
      )}
      <span className="relative z-10 w-full truncate bg-[#070b14]/82 py-0.5 text-center text-[9px] font-medium leading-none text-slate-100 sm:text-[10px]">
        {label}
      </span>

      <CooldownClock cd={cd} maxCd={maxCd} />
      {onCd && (
        <span className="absolute inset-0 z-20 grid place-items-center pb-0.5 text-xs font-bold text-white drop-shadow font-mono-num">
          {cd >= 10 ? Math.ceil(cd) : Math.max(0.1, cd).toFixed(1)}
        </span>
      )}
    </button>
  );
};
