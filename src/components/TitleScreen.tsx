import { Volume2, VolumeX } from 'lucide-react';
import React from 'react';
import { PlayerSaveData } from '../game/types';
import { REGIONS } from '../game/worldData';

interface TitleScreenProps {
  existingSave: PlayerSaveData | null;
  muted: boolean;
  onToggleMute: () => void;
  onStartContinue: () => void;
  onNewGame: () => void;
  onStartDevMode: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  existingSave,
  muted,
  onToggleMute,
  onStartContinue,
  onNewGame,
  onStartDevMode,
}) => {
  const hasProgress = existingSave && (existingSave.level > 1 || existingSave.totalKills > 0 || existingSave.questIndex > 0);
  const regionName = existingSave ? (REGIONS[existingSave.currentRegion]?.name || 'Đèo Gió Hoang Vắng') : 'Đèo Gió Hoang Vắng';

  return (
    <div
      className="relative h-dvh w-dvw overflow-x-hidden overflow-y-auto bg-[#070b14] text-slate-100"
      style={{ touchAction: 'pan-y' }}
    >
      {/* Key Art Backdrop */}
      <img
        src="/src/assets/images/title_key_art_1797381566553.jpg"
        alt="Yasuo nhìn về vùng đất Ionia trên đỉnh núi Runeterra"
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-full w-full object-cover object-center pointer-events-none"
      />

      {/* Measured Scrim masking left-side negative space for crisp 4.5:1+ contrast */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(7,11,20,0.96) 0%, rgba(7,11,20,0.88) 34%, rgba(7,11,20,0.38) 64%, rgba(7,11,20,0.18) 100%)',
        }}
      />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(7,11,20,0.35) 0%, rgba(7,11,20,0) 35%, rgba(7,11,20,0.85) 100%)',
        }}
      />

      {/* Top-right Sound Toggle */}
      <button
        type="button"
        onClick={onToggleMute}
        aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
        className="fixed top-3 right-3 sm:top-5 sm:right-6 z-20 flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center border border-slate-700/80 bg-[#0b1220]/90 text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 cursor-pointer"
      >
        {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
      </button>

      {/* Left-third Title Lockup & Primary CTA */}
      <div
        className="relative z-10 flex min-h-full flex-col justify-between gap-4 px-5 py-4 sm:px-8 sm:py-6 md:px-16 md:py-12"
        style={{
          paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
          paddingRight: 'max(1.25rem, env(safe-area-inset-right))',
        }}
      >
        <div className="flex items-center gap-3 text-[11px] sm:text-xs tracking-wider text-teal-300/90">
          <span>Ionia</span>
          <span aria-hidden="true">·</span>
          <span>Noxus</span>
          <span aria-hidden="true">·</span>
          <span>Shurima</span>
        </div>

        <div className="max-w-lg">
          {/* Bespoke Inline SVG Title Lockup */}
          <svg
            viewBox="0 0 540 165"
            className="mb-2 sm:mb-4 w-full max-w-[260px] sm:max-w-[360px] md:max-w-[460px] overflow-visible"
            role="img"
            aria-label="Yasuo: Hành Trình Runeterra"
          >
            <defs>
              <linearGradient id="windBladeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#99f6e4" />
                <stop offset="55%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#fbbf24" />
              </linearGradient>
            </defs>
            {/* Ornamental Wind Katana Slash */}
            <path
              d="M 8 106 Q 160 88 370 100 L 430 96 L 368 105 Q 160 96 8 106 Z"
              fill="url(#windBladeGrad)"
              opacity="0.9"
            />
            <text
              x="6"
              y="76"
              fill="#f8fafc"
              fontFamily="'Cinzel', serif"
              fontSize="66"
              fontWeight="800"
              letterSpacing="6"
            >
              YASUO
            </text>
            <text
              x="8"
              y="142"
              fill="#5eead4"
              fontFamily="'Cinzel', serif"
              fontSize="24"
              fontWeight="600"
              letterSpacing="4"
            >
              HÀNH TRÌNH RUNETERRA
            </text>
          </svg>

          <p className="mb-3 sm:mb-5 max-w-md text-xs sm:text-sm md:text-base leading-relaxed text-slate-300">
            Nhập vai kiếm sĩ gió phiêu lưu qua các vùng đất Runeterra theo phong cách hành động 2D cổ điển. Tích Bão Kiếm, dựng Tường Gió và tung Trăn Trối.
          </p>

          {hasProgress && existingSave && (
            <div className="mb-3 sm:mb-5 flex items-center gap-3 text-xs sm:text-sm text-amber-300/95 font-mono-num">
              <span>Cấp {existingSave.level}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{regionName}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{existingSave.gold} Vàng</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-4">
            <button
              type="button"
              onClick={onStartContinue}
              className="h-10 sm:h-12 px-5 sm:px-7 bg-teal-500 text-slate-950 font-semibold text-xs sm:text-sm tracking-wide transition-colors duration-150 hover:bg-teal-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {hasProgress ? 'Tiếp Tục Hành Trình' : 'Bắt Đầu Hành Trình'}
            </button>

            {hasProgress && (
              <button
                type="button"
                onClick={onNewGame}
                className="h-10 sm:h-12 px-4 sm:px-6 border border-slate-600 bg-[#0b1220]/85 text-slate-200 font-medium text-xs sm:text-sm transition-colors duration-150 hover:border-slate-400 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Chơi Mới
              </button>
            )}

            <button
              type="button"
              onClick={onStartDevMode}
              className="h-10 sm:h-12 px-4 sm:px-5 border border-amber-400/50 bg-[#0b1220]/85 text-amber-300 font-medium text-xs sm:text-sm transition-colors duration-150 hover:border-amber-300 hover:bg-amber-950/40 hover:text-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Chế Độ Dev
            </button>
          </div>
        </div>

        {/* Single flat control-hint line */}
        <div className="text-[11px] sm:text-xs tracking-wide text-slate-400 font-mono-num">
          Mũi tên / Joystick Di chuyển · Space/↑ Nhảy · A Đánh thường · Q/W/E/R Kỹ năng · 1/2/3 Vật phẩm · F Tương tác
        </div>
      </div>
    </div>
  );
};
