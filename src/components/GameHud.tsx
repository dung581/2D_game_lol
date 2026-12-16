import { Backpack, Map as MapIcon, Pause, Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import { HudSnapshot } from '../game/types';
import { QUESTS } from '../game/worldData';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenMap: () => void;
  onOpenBag: () => void;
  onTriggerSkill: (skill: 'Q' | 'W' | 'E' | 'R' | 'HP' | 'MP' | 'WIND' | 'INTERACT') => void;
  onTouchKey: (code: string, down: boolean) => void;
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
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100));
  const expPct = Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expToNext)) * 100));
  const passiveReady = hud.passiveCd <= 0;
  const passivePct = passiveReady
    ? 100
    : Math.max(0, Math.min(100, ((hud.passiveMaxCd - hud.passiveCd) / Math.max(1, hud.passiveMaxCd)) * 100));

  const currentQuest = QUESTS[hud.questIndex];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 md:p-5">
      {/* Top Row: Player Stats | Region & Quest / Boss | Action Icons */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Yasuo Portrait & Meters */}
        <div className="flex items-center gap-3 bg-[#090f1c]/88 border border-slate-700/80 p-2.5 pr-4">
          <div className="relative h-14 w-14 shrink-0">
            <div className="h-full w-full rounded-full border-2 border-teal-400/70 bg-slate-950 overflow-hidden">
              <img
                src="/assets/aistudio/image_d8366e98.png"
                alt="Yasuo"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover scale-105"
              />
            </div>
            <span className="absolute -bottom-0.5 -right-1 border border-amber-400/50 bg-[#070b14]/95 px-1.5 py-0.5 text-[10px] font-bold leading-none text-amber-300 font-mono-num">
              Lv.{hud.level}
            </span>
          </div>

          <div className="w-44 md:w-52 space-y-1.5">
            {/* HP Bar */}
            <div>
              <div className="mb-0.5 flex items-center justify-between text-[11px] font-medium text-slate-200 font-mono-num">
                <span>HP</span>
                <span>{hud.hp}/{hud.maxHp}</span>
              </div>
              <div className="h-2.5 w-full bg-slate-900 border border-slate-700/70 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-[width] duration-100"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* MP & Passive Cooldown */}
            <div>
              <div className="mb-0.5 flex items-center justify-between text-[11px] font-medium text-sky-200 font-mono-num">
                <span>Nội Lực</span>
                <span>{hud.mp}/{hud.maxMp}</span>
              </div>
              <div className="h-2 w-full bg-slate-900 border border-slate-700/70 overflow-hidden flex">
                <div
                  className="h-full bg-sky-500 transition-[width] duration-100"
                  style={{ width: `${mpPct}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] font-medium font-mono-num">
                <span className="text-slate-300">Nội Tại (Chặn 1 đòn)</span>
                <span className={passiveReady ? 'text-cyan-300 font-bold' : 'text-slate-400'}>
                  {passiveReady ? 'Sẵn sàng' : `${Math.ceil(hud.passiveCd)}s`}
                </span>
              </div>
              <div className="mt-0.5 h-1 w-full bg-slate-900 overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-100 ${
                    passiveReady ? 'bg-cyan-300' : 'bg-cyan-700/80'
                  }`}
                  style={{ width: `${passivePct}%` }}
                />
              </div>
            </div>

            {/* EXP & Gold */}
            <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono-num pt-0.5">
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

          {!hud.isDevMode && hud.regionId === 'wasteland_prologue' && hud.questIndex === 0 && (
            <div className="bg-[#090f1c]/82 border border-slate-700/70 px-3.5 py-1.5 text-[11px] text-slate-300 font-mono-num flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
              <span className={hud.tutorialFlags.moved ? 'text-teal-300' : 'text-slate-300'}>
                {hud.tutorialFlags.moved ? '✓' : '·'} Mũi tên/Space: Chạy & Nhảy
              </span>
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

          {hud.activeBoss && (
            <div className="w-72 md:w-88 bg-[#090f1c]/92 border border-rose-500/60 px-3 py-2">
              <div className="mb-1 flex items-center justify-between text-xs font-semibold text-rose-200 font-mono-num">
                <span>{hud.activeBoss.name}</span>
                <span>{hud.activeBoss.hp}/{hud.activeBoss.maxHp}</span>
              </div>
              <div className="h-2.5 w-full bg-slate-950 border border-rose-900/70 overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-[width] duration-100"
                  style={{ width: `${(hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Utility Buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMap}
            title="Bản đồ Runeterra (M)"
            className="flex h-11 items-center gap-1.5 border border-slate-700/80 bg-[#090f1c]/90 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapIcon className="h-4 w-4" />
            <span className="hidden md:inline">Bản Đồ</span>
          </button>
          <button
            type="button"
            onClick={onOpenBag}
            title="Trang bị & Nâng cấp (B)"
            className="flex h-11 items-center gap-1.5 border border-slate-700/80 bg-[#090f1c]/90 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-amber-400/70 hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Backpack className="h-4 w-4" />
            <span className="hidden md:inline">Trang Bị</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="flex h-11 w-11 items-center justify-center border border-slate-700/80 bg-[#090f1c]/90 text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Tạm dừng (Esc)"
            className="flex h-11 w-11 items-center justify-center border border-slate-700/80 bg-[#090f1c]/90 text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 cursor-pointer"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Transient Zone / Quest Banner */}
      {hud.bannerMessage && (
        <div className="mx-auto bg-[#090f1c]/90 border border-teal-500/50 px-6 py-2 text-center font-display text-base font-bold tracking-wider text-teal-200">
          {hud.bannerMessage}
        </div>
      )}

      {/* Bottom Row: Interact Prompt + Ninja School 3 Skill Hotbar + Touch D-pad on mobile */}
      <div className="flex flex-col items-center gap-2.5">
        {hud.nearbyPrompt && (
          <button
            type="button"
            onClick={() => onTriggerSkill('INTERACT')}
            className="pointer-events-auto bg-[#090f1c]/95 border border-amber-400/80 px-4 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 cursor-pointer"
          >
            {hud.nearbyPrompt}
          </button>
        )}

        <div className="flex w-full items-end justify-between md:justify-center">
          {/* Mobile / Tablet Movement Pad (hidden on md+) */}
          <div className="pointer-events-auto flex items-center gap-2 md:hidden">
            <button
              type="button"
              onPointerDown={() => onTouchKey('ArrowLeft', true)}
              onPointerUp={() => onTouchKey('ArrowLeft', false)}
              onPointerLeave={() => onTouchKey('ArrowLeft', false)}
              className="flex h-12 w-12 items-center justify-center border border-slate-700 bg-[#090f1c]/90 text-slate-200 font-bold"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchKey('ArrowRight', true)}
              onPointerUp={() => onTouchKey('ArrowRight', false)}
              onPointerLeave={() => onTouchKey('ArrowRight', false)}
              className="flex h-12 w-12 items-center justify-center border border-slate-700 bg-[#090f1c]/90 text-slate-200 font-bold"
            >
              ▶
            </button>
            <button
              type="button"
              onPointerDown={() => onTouchKey('Space', true)}
              onPointerUp={() => onTouchKey('Space', false)}
              onPointerLeave={() => onTouchKey('Space', false)}
              className="flex h-12 w-14 items-center justify-center border border-teal-600/70 bg-[#090f1c]/90 text-teal-200 text-xs font-semibold"
            >
              Nhảy
            </button>
          </div>

          {/* Skill Hotbar */}
          <div className="pointer-events-auto flex items-center gap-2 bg-[#090f1c]/90 border border-slate-700/85 p-2">
            {/* Q: Steel Tempest (Q1 -> Q2 -> Q3) */}
            <SkillSlot
              hotkey="Q"
              label={hud.qStacks >= 2 ? 'Lốc Xoáy' : 'Bão Kiếm'}
              cd={hud.cdQ}
              maxCd={hud.maxCdQ}
              highlight={hud.qStacks >= 2}
              stacks={hud.qStacks}
              onClick={() => onTriggerSkill('Q')}
              iconSrc={
                hud.qStacks >= 2
                  ? '/assets/aistudio/image_748dc827.png'
                  : hud.qStacks === 1
                  ? '/assets/aistudio/image_a8f04bfd.png'
                  : '/assets/aistudio/image_aae412ae.png'
              }
            />

            {/* W: Wind Wall */}
            <SkillSlot
              hotkey="W"
              label="Tường Gió"
              cd={hud.cdW}
              maxCd={hud.maxCdW}
              onClick={() => onTriggerSkill('W')}
              iconSrc="/assets/aistudio/image_f4f11d62.png"
            />

            {/* E: Sweeping Blade */}
            <SkillSlot
              hotkey="E"
              label="Quét Kiếm"
              cd={hud.cdE}
              maxCd={hud.maxCdE}
              onClick={() => onTriggerSkill('E')}
              iconSrc="/assets/aistudio/image_a2c359c0.png"
            />

            {/* R: Last Breath */}
            <SkillSlot
              hotkey="R"
              label="Trăn Trối"
              cd={hud.cdR}
              maxCd={hud.maxCdR}
              highlight={hud.rReadyAirborne && hud.cdR <= 0}
              onClick={() => onTriggerSkill('R')}
              iconSrc="/assets/aistudio/image_0fc5ddfc.png"
            />

            <div className="mx-1 h-10 w-px bg-slate-700" />

            {/* Item 1: HP */}
            <button
              type="button"
              onClick={() => onTriggerSkill('HP')}
              title="Bình Máu (Phím 1)"
              className="relative flex h-13 w-12 flex-col items-center justify-center border border-slate-700 bg-slate-900/90 text-rose-400 transition-colors hover:border-rose-400/70 cursor-pointer"
            >
              <span className="absolute top-0.5 left-1 text-[10px] text-slate-400 font-mono-num">1</span>
              <span className="text-xs font-bold">+HP</span>
              <span className="text-[11px] text-slate-200 font-mono-num">x{hud.hpPotions}</span>
            </button>

            {/* Item 2: MP */}
            <button
              type="button"
              onClick={() => onTriggerSkill('MP')}
              title="Bình Nội Lực (Phím 2)"
              className="relative flex h-13 w-12 flex-col items-center justify-center border border-slate-700 bg-slate-900/90 text-sky-400 transition-colors hover:border-sky-400/70 cursor-pointer"
            >
              <span className="absolute top-0.5 left-1 text-[10px] text-slate-400 font-mono-num">2</span>
              <span className="text-xs font-bold">+MP</span>
              <span className="text-[11px] text-slate-200 font-mono-num">x{hud.mpPotions}</span>
            </button>

            {/* Item 3: Wind Elixir */}
            <button
              type="button"
              onClick={() => onTriggerSkill('WIND')}
              title="Cuồng Phong Đan (Phím 3): Sẵn sàng Nội Tại, hồi Q/E, +25% Công & +35% Tốc 8s"
              className={`relative flex h-13 w-12 flex-col items-center justify-center border transition-colors cursor-pointer ${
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
        </div>
      </div>
    </div>
  );
};

interface SkillSlotProps {
  hotkey: string;
  label: string;
  cd: number;
  maxCd: number;
  highlight?: boolean;
  stacks?: number;
  onClick: () => void;
  iconSrc: string;
}

const SkillSlot: React.FC<SkillSlotProps> = ({
  hotkey,
  label,
  cd,
  maxCd,
  highlight,
  stacks,
  onClick,
  iconSrc,
}) => {
  const onCd = cd > 0.05;
  const cdPct = onCd ? Math.min(100, (cd / Math.max(0.1, maxCd)) * 100) : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex h-14 w-14 flex-col items-center justify-end overflow-hidden border transition-colors cursor-pointer ${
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
          onCd ? 'brightness-50 saturate-50' : 'brightness-95'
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
      <span className="relative z-10 w-full bg-[#070b14]/82 py-0.5 text-center text-[10px] font-medium leading-none text-slate-100 whitespace-nowrap">
        {label}
      </span>

      {onCd && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/75 text-xs font-bold text-slate-100 font-mono-num"
          style={{ clipPath: `inset(${100 - cdPct}% 0 0 0)` }}
        >
          {cd.toFixed(1)}
        </div>
      )}
    </button>
  );
};
