import { GameVersionLabel } from './GameVersionLabel';
import { Settings } from 'lucide-react';
import React, { useEffect, useId, useState } from 'react';
import type { PlayerSaveData } from '../game/types';
import { REGIONS } from '../game/worldData';

const TITLE_ART = '/assets/title/kham-pha-runetera.webp';
const TITLE_PORTRAIT_ART = '/assets/title/kham-pha-runetera-mobile.webp';
const TITLE_PORTRAIT_MEDIA = '(orientation: portrait) and (max-width: 900px)';
const TITLE_LOOP_MP4 = '/assets/title/kham-pha-runetera.mp4';
const TITLE_LOOP_WEBM = '/assets/title/kham-pha-runetera.webm';
const ACTION = 'runetera-menu-action flex min-h-11 min-w-0 items-center justify-center gap-2 border px-2 py-2 text-center text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 sm:min-h-12 sm:px-3 sm:text-sm cursor-pointer';
const SECONDARY = 'border-amber-300/35 bg-[#0b162b]/95 text-amber-50 hover:border-amber-200/80 hover:bg-[#182749]';

const TITLE_GLINT_CSS = `
@keyframes runetera-button-sweep {
  from { transform: translateX(-110%) skewX(-18deg); }
  to { transform: translateX(290%) skewX(-18deg); }
}
.runetera-menu-action { position: relative; isolation: isolate; overflow: hidden; }
.runetera-menu-action::after {
  content: '';
  position: absolute;
  pointer-events: none;
  z-index: 1;
  inset-block: 0;
  left: 0;
  width: 48%;
  background: linear-gradient(90deg, transparent, rgba(255, 232, 164, .65) 52%, transparent);
  transform: translateX(-110%) skewX(-18deg);
}
.runetera-menu-action:hover::after,
.runetera-menu-action:focus-visible::after {
  animation: runetera-button-sweep .64s ease-out both;
}
@media (prefers-reduced-motion: reduce) {
  .runetera-menu-action::after { display: none; }
}
@keyframes runetera-title-sweep {
  0% { transform: translateX(485px); }
  44%, 100% { transform: translateX(1215px); }
}
.runetera-title-beam { animation: runetera-title-sweep 3.2s linear infinite; }
@media (prefers-reduced-motion: reduce) {
  .runetera-title-glint { display: none !important; }
}
`;

function TitleLogoGlint({ cover }: { cover: boolean }) {
  const id = useId();
  const bloom = `${id}-bloom`;
  const gold = `${id}-gold`, words = `${id}-words`, glyphs = `${id}-glyphs`, beam = `${id}-beam`;
  return (
    <svg aria-hidden="true" focusable="false" data-title-glint={cover ? 'cover' : 'contain'}
      viewBox="0 0 1672 941" preserveAspectRatio={cover ? 'xMidYMid slice' : 'xMidYMid meet'}
      className={`runetera-title-glint pointer-events-none absolute inset-0 h-full w-full ${cover ? 'hidden landscape:block' : 'block landscape:hidden'}`}>
      <defs>
        {/* Isolate the two lines of metallic lettering from the dark plaque and its border. */}
        <clipPath id={words}>
          <path d="M 640 376 L 689 354 H 1039 L 1050 379 L 1045 450 H 644 Z" />
          <path d="M 556 430 H 1052 L 1097 441 L 1101 543 L 1091 557 H 563 Z" />
        </clipPath>
        <filter id={gold} x="550" y="347" width="560" height="219" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  1.02 .3 -.84 0 -.27" />
          <feComponentTransfer><feFuncA type="linear" slope="3.0" intercept="-.06" /></feComponentTransfer>
        </filter>
        <mask id={glyphs} x="550" y="347" width="560" height="219" maskUnits="userSpaceOnUse" style={{ maskType: 'alpha' }}>
          <g clipPath={`url(#${words})`}>
            <image href={TITLE_ART} x="0" y="0" width="1672" height="941" filter={`url(#${gold})`} />
          </g>
        </mask>
        <filter id={bloom} x="545" y="340" width="574" height="235" filterUnits="userSpaceOnUse">
          <feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="glow" />
          <feMerge><feMergeNode in="glow" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <linearGradient id={beam}>
          <stop offset="0" stopColor="#ffd77e" stopOpacity="0" />
          <stop offset=".30" stopColor="#ffdc90" stopOpacity=".38" />
          <stop offset=".50" stopColor="#fffbee" stopOpacity="1" />
          <stop offset=".70" stopColor="#ffe9a9" stopOpacity=".4" />
          <stop offset="1" stopColor="#ffd77e" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g filter={`url(#${bloom})`}><g mask={`url(#${glyphs})`}>
        <g className="runetera-title-beam">
          <rect x="-84" y="340" width="168" height="225" fill={`url(#${beam})`}
            transform="translate(0 450) skewX(-17) translate(0 -450)" />
        </g>
      </g></g>
    </svg>
  );
}

interface TitleScreenProps {
  existingSave: PlayerSaveData | null;
  muted: boolean;
  onOpenAudio: () => void;
  onStartContinue: () => void;
  onNewGame: () => void;
  onStartDevMode: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  existingSave, muted, onOpenAudio, onStartContinue, onNewGame, onStartDevMode,
}) => {
  const hasProgress = Boolean(existingSave && (existingSave.level > 1 || existingSave.totalKills > 0 || existingSave.questIndex > 0));
  const regionName = existingSave ? (REGIONS[existingSave.currentRegion]?.name || 'Đèo Gió Hoang Vắng') : 'Đèo Gió Hoang Vắng';
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  const [portrait, setPortrait] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.(TITLE_PORTRAIT_MEDIA).matches));
  useEffect(() => {
    const media = window.matchMedia?.(TITLE_PORTRAIT_MEDIA);
    if (!media) return;
    const sync = () => { setPortrait(media.matches); if (media.matches) setTitleMotionPlaying(false); };
    sync();
    media.addEventListener?.('change', sync);
    return () => media.removeEventListener?.('change', sync);
  }, []);
  const [titleMotionPlaying, setTitleMotionPlaying] = useState(false);
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!media) return;
    const sync = () => {
      setReducedMotion(media.matches);
      if (media.matches) setTitleMotionPlaying(false);
    };
    sync();
    media.addEventListener?.('change', sync);
    return () => media.removeEventListener?.('change', sync);
  }, []);


  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#070b14] text-slate-100">
      <h1 className="sr-only">Khám phá Runeterra</h1>
      <picture>
        <source media={TITLE_PORTRAIT_MEDIA} srcSet={TITLE_PORTRAIT_ART} />
        <img src={TITLE_ART} alt="" fetchPriority="high" decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center" />
      </picture>
      <style>{TITLE_GLINT_CSS}</style>
      {!portrait && !reducedMotion && (
        <video
          data-title-loop
          aria-hidden="true"
          autoPlay
          muted
          playsInline
          loop
          preload="auto"
          poster={TITLE_ART}
          onPlaying={() => setTitleMotionPlaying(true)}
          onError={() => setTitleMotionPlaying(false)}
          onPause={() => setTitleMotionPlaying(false)}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center ${titleMotionPlaying ? 'opacity-100' : 'opacity-0'}`}
        >
          <source src={TITLE_LOOP_MP4} type="video/mp4" />
          <source src={TITLE_LOOP_WEBM} type="video/webm" />
        </video>
      )}
      {/* Keep the moving gold highlight on the corrected lettering over the video. */}
      {!portrait && <TitleLogoGlint cover />}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4"
        style={{ background: 'linear-gradient(transparent, rgba(7,11,20,.93))' }} />

      <GameVersionLabel location="title" className="absolute right-[max(.65rem,env(safe-area-inset-right))] bottom-[max(.4rem,env(safe-area-inset-bottom))] z-20" />
      <div className="absolute inset-x-0 bottom-0 z-10 mx-auto w-full max-w-[52rem] pb-[calc(max(.75rem,env(safe-area-inset-bottom))+14px)] pl-[max(.75rem,env(safe-area-inset-left))] pr-[max(.75rem,env(safe-area-inset-right))]">
        {hasProgress && existingSave && (
          <p className="mb-2 text-center text-xs text-amber-100 font-mono-num" data-title-save>
            Cấp {existingSave.level} · {regionName} · {existingSave.gold} vàng
          </p>
        )}
        <nav aria-label="Menu chính" data-title-actions
          className={`mx-auto grid w-full max-w-[36rem] grid-cols-2 gap-2 ${hasProgress ? 'sm:max-w-[50rem] sm:grid-cols-4' : 'sm:grid-cols-3'}`}>
          <button type="button" onClick={onStartContinue}
            className={`${ACTION} ${hasProgress ? '' : 'col-span-2 sm:col-span-1'} border-amber-200 bg-amber-200 font-bold text-[#162339] hover:bg-amber-100`}>
            {hasProgress ? 'Tiếp Tục Hành Trình' : 'Bắt Đầu Hành Trình'}
          </button>
          {hasProgress && (
            <button type="button" onClick={onNewGame} className={`${ACTION} ${SECONDARY}`}>Chơi Mới</button>
          )}
          <button type="button" onClick={onStartDevMode} className={`${ACTION} ${SECONDARY}`}>Chế Độ Dev</button>
          <button type="button" onClick={onOpenAudio} aria-haspopup="dialog"
            title={muted ? 'Cài Đặt (đang tắt tiếng)' : 'Cài Đặt'} className={`${ACTION} ${SECONDARY}`}>
            <Settings aria-hidden="true" className="h-4 w-4 shrink-0" />
            Cài Đặt
          </button>
        </nav>
        <p className="mt-2 hidden text-center text-[11px] text-slate-300 font-mono-num lg:block [@media(max-height:480px)]:hidden">
          Mũi tên Di chuyển · Space/↑ Nhảy · A Đánh thường · ` Đổi mục tiêu · Q/W/E/R Kỹ năng · 1 Bình máu Poro · F Tương tác · Esc Tạm dừng
        </p>
      </div>
    </div>
  );
};
