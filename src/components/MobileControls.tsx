import { SkillResourceCost, type SkillResourceCostValue } from './SkillResourceCost';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Maximize2, Minimize2, Share, Swords, X } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

const TOUCH_MEDIA_QUERY = '(max-width: 767px), (pointer: coarse)';

export function useShowTouchControls(): boolean {
  const [showTouch, setShowTouch] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(TOUCH_MEDIA_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia(TOUCH_MEDIA_QUERY);
    const update = () => setShowTouch(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return showTouch;
}

export function useMobileFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
    };
    const nav = navigator as Navigator & { standalone?: boolean };
    const ua = nav.userAgent || '';
    const iosDetected =
      /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIos(iosDetected);

    const standaloneDetected =
      Boolean(window.matchMedia?.('(display-mode: fullscreen)').matches) ||
      Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
      Boolean(nav.standalone);
    setIsStandalone(standaloneDetected);

    const syncState = () => {
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncState();
    document.addEventListener('fullscreenchange', syncState);
    document.addEventListener('webkitfullscreenchange', syncState);
    return () => {
      document.removeEventListener('fullscreenchange', syncState);
      document.removeEventListener('webkitfullscreenchange', syncState);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const doc = document as Document & {
      fullscreenEnabled?: boolean;
      webkitFullscreenEnabled?: boolean;
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      const exit = doc.exitFullscreen?.bind(doc) ?? doc.webkitExitFullscreen?.bind(doc);
      Promise.resolve(exit?.()).catch(() => {});
      return;
    }

    const req = docEl.requestFullscreen?.bind(docEl) ?? docEl.webkitRequestFullscreen?.bind(docEl);
    if (!req || doc.fullscreenEnabled === false) {
      setShowHint(true);
      return;
    }

    Promise.resolve(req()).catch(() => {
      setShowHint(true);
    });
  }, []);

  return {
    isFullscreen,
    isStandalone,
    isIos,
    showHint,
    closeHint: () => setShowHint(false),
    toggleFullscreen,
  };
}

interface MobileFullscreenButtonProps {
  className?: string;
  iconClassName?: string;
}

export const MobileFullscreenButton: React.FC<MobileFullscreenButtonProps> = ({
  className = 'flex h-10 w-10 items-center justify-center border border-slate-700/80 bg-[#090f1c]/90 text-slate-200 transition-colors hover:border-teal-400/70 hover:text-teal-300 shrink-0 cursor-pointer sm:h-11 sm:w-11',
  iconClassName = 'h-4 w-4',
}) => {
  const { isFullscreen, isStandalone, isIos, showHint, closeHint, toggleFullscreen } = useMobileFullscreen();

  if (isStandalone) return null;

  return (
    <>
      <button
        type="button"
        onClick={toggleFullscreen}
        title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
        aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Bật toàn màn hình'}
        className={className}
      >
        {isFullscreen ? <Minimize2 className={iconClassName} /> : <Maximize2 className={iconClassName} />}
      </button>

      {showHint && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          onClick={closeHint}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Hướng dẫn bật toàn màn hình"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm border border-teal-500/50 bg-[#090f1c]/95 p-4 text-left text-slate-100 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-sm font-bold text-teal-300">
                {isIos ? 'Toàn màn hình trên iPhone' : 'Không thể bật toàn màn hình'}
              </h2>
              <button
                type="button"
                onClick={closeHint}
                aria-label="Đóng"
                className="flex h-7 w-7 shrink-0 items-center justify-center border border-slate-700 text-slate-300 hover:border-teal-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIos ? (
              <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-slate-200">
                <p>
                  Trình duyệt trên iPhone không cho phép ẩn thanh địa chỉ trực tiếp. Để chơi toàn màn hình 100%:
                </p>
                <p className="flex items-center gap-1.5 text-amber-200">
                  <span>1. Bấm nút</span>
                  <Share className="h-3.5 w-3.5 shrink-0" />
                  <strong>Chia sẻ</strong>
                  <span>ở góc trên/dưới trình duyệt.</span>
                </p>
                <p className="text-amber-200">
                  2. Chọn <strong>Thêm vào MH chính</strong> rồi mở game từ màn hình chính.
                </p>
              </div>
            ) : (
              <p className="mt-2.5 text-xs leading-relaxed text-slate-200">
                Trình duyệt hiện tại đang chặn chế độ toàn màn hình. Bạn có thể mở trang trực tiếp trong tab mới hoặc chọn <strong>Thêm vào MH chính</strong> để chơi toàn màn hình.
              </p>
            )}

            <button
              type="button"
              onClick={closeHint}
              className="mt-3.5 h-9 w-full bg-teal-500 text-xs font-semibold text-slate-950 hover:bg-teal-400 cursor-pointer"
            >
              Đã hiểu
            </button>
          </div>
        </div>
      )}
    </>
  );
};

interface MovePadProps {
  isYone: boolean;
  onTouchKey: (code: string, down: boolean) => void;
}

interface DirState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export const MobileMovePad: React.FC<MovePadProps> = ({ isYone, onTouchKey }) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const heldRef = useRef<DirState>({ left: false, right: false, up: false, down: false });
  const dropTimerRef = useRef<number | null>(null);

  const [dirs, setDirs] = useState<DirState>({ left: false, right: false, up: false, down: false });
  const [active, setActive] = useState(false);

  const setKnobTransform = useCallback((x: number, y: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  }, []);

  const clearDropTimer = useCallback(() => {
    if (dropTimerRef.current !== null) {
      window.clearTimeout(dropTimerRef.current);
      dropTimerRef.current = null;
    }
    onTouchKey('MobileDrop', false);
  }, [onTouchKey]);

  const syncDirs = useCallback(
    (next: DirState) => {
      const prev = heldRef.current;
      if (prev.left !== next.left) onTouchKey('ArrowLeft', next.left);
      if (prev.right !== next.right) onTouchKey('ArrowRight', next.right);
      if (prev.up !== next.up) onTouchKey('ArrowUp', next.up);
      if (prev.down !== next.down) {
        onTouchKey('ArrowDown', next.down);
        if (next.down) {
          onTouchKey('MobileDrop', true);
          if (dropTimerRef.current !== null) window.clearTimeout(dropTimerRef.current);
          dropTimerRef.current = window.setTimeout(() => {
            onTouchKey('MobileDrop', false);
            dropTimerRef.current = null;
          }, 60);
        } else {
          clearDropTimer();
        }
      }
      if (
        prev.left !== next.left ||
        prev.right !== next.right ||
        prev.up !== next.up ||
        prev.down !== next.down
      ) {
        heldRef.current = next;
        setDirs(next);
      }
    },
    [clearDropTimer, onTouchKey]
  );

  const releaseAll = useCallback(() => {
    pointerIdRef.current = null;
    setActive(false);
    setKnobTransform(0, 0);
    clearDropTimer();
    syncDirs({ left: false, right: false, up: false, down: false });
  }, [clearDropTimer, setKnobTransform, syncDirs]);

  const applyPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = Math.min(rect.width, rect.height) / 2;
      const maxTravel = radius * 0.52;

      const rawDx = clientX - cx;
      const rawDy = clientY - cy;
      const dist = Math.hypot(rawDx, rawDy);
      const scale = dist > maxTravel && dist > 0 ? maxTravel / dist : 1;

      // Update knob position directly on DOM node to avoid React re-renders during drag
      setKnobTransform(rawDx * scale, rawDy * scale);

      const hDeadzone = radius * 0.16;
      const upEnter = radius * 0.5;
      const upExit = radius * 0.36;
      const nextUp = heldRef.current.up ? rawDy < -upExit : rawDy < -upEnter;

      const downEnter = radius * 0.58;
      const downExit = radius * 0.42;
      const downCone = Math.abs(rawDx) < Math.abs(rawDy) * 1.15;
      const nextDown = !nextUp && (heldRef.current.down ? rawDy > downExit : rawDy > downEnter && downCone);

      syncDirs({
        left: rawDx < -hDeadzone,
        right: rawDx > hDeadzone,
        up: nextUp,
        down: nextDown,
      });
    },
    [setKnobTransform, syncDirs]
  );

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', onVisibility);
      releaseAll();
    };
  }, [releaseAll]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.preventDefault();
    e.stopPropagation();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setActive(true);
    applyPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    applyPointer(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    releaseAll();
  };

  const activeAccentText = isYone ? 'text-rose-300' : 'text-teal-300';
  const activeBorder = isYone ? 'border-rose-400/75' : 'border-teal-400/75';
  const activeKnobBorder = isYone ? 'border-rose-300 bg-rose-950/75' : 'border-teal-300 bg-teal-950/75';
  const activeGlow = isYone
    ? 'shadow-[0_0_20px_rgba(251,113,133,0.28)]'
    : 'shadow-[0_0_20px_rgba(45,212,191,0.28)]';

  return (
    <div
      className="pointer-events-auto -m-2 p-2 touch-none select-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={padRef}
        role="application"
        aria-label="Cần di chuyển: kéo trái hoặc phải để chạy, vuốt lên để nhảy, kéo xuống để tụt bậc"
        title="Trái/Phải: di chuyển · Vuốt lên: nhảy · Kéo xuống: xuống bục"
        className={`relative flex h-[112px] w-[112px] sm:h-[126px] sm:w-[126px] shrink-0 touch-none select-none items-center justify-center rounded-full border bg-[#090f1c]/72 transition-colors duration-100 ${
          active ? `${activeBorder} ${activeGlow}` : 'border-slate-500/60'
        }`}
      >
        {/* Subtle cross rail cue */}
        <div aria-hidden="true" className="pointer-events-none h-px w-[64%] bg-slate-600/45" />
        <div aria-hidden="true" className="pointer-events-none absolute h-[58%] w-px bg-slate-600/35" />

        {/* Directional chevrons */}
        <ChevronUp
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 h-4 w-4 sm:top-2 sm:h-5 sm:w-5 transition-transform duration-75 ${
            dirs.up ? `${activeAccentText} scale-125 opacity-100` : 'text-teal-200/55 opacity-75'
          }`}
        />
        <ChevronLeft
          aria-hidden="true"
          className={`pointer-events-none absolute left-1.5 h-5 w-5 sm:left-2 sm:h-6 sm:w-6 transition-transform duration-75 ${
            dirs.left ? `${activeAccentText} scale-115 opacity-100` : 'text-slate-300/65 opacity-80'
          }`}
        />
        <ChevronRight
          aria-hidden="true"
          className={`pointer-events-none absolute right-1.5 h-5 w-5 sm:right-2 sm:h-6 sm:w-6 transition-transform duration-75 ${
            dirs.right ? `${activeAccentText} scale-115 opacity-100` : 'text-slate-300/65 opacity-80'
          }`}
        />
        <ChevronDown
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-1.5 h-4 w-4 sm:bottom-2 sm:h-5 sm:w-5 transition-transform duration-75 ${
            dirs.down ? 'text-amber-300 scale-125 opacity-100' : 'text-slate-400/55 opacity-75'
          }`}
        />

        {/* Sliding thumb knob (moved directly via DOM ref for zero-lag drag) */}
        <div
          ref={knobRef}
          aria-hidden="true"
          className={`pointer-events-none absolute h-11 w-11 sm:h-12 sm:w-12 rounded-full border-2 shadow-lg flex items-center justify-center will-change-transform ${
            active
              ? `${activeKnobBorder} transition-none`
              : 'border-slate-400/70 bg-slate-900/90 transition-transform duration-150 ease-out'
          }`}
          style={{ transform: 'translate3d(0px, 0px, 0px)' }}
        >
          <div
            className={`h-3.5 w-3.5 rounded-full border transition-colors ${
              dirs.down
                ? 'border-amber-200 bg-amber-300/60'
                : active
                ? isYone
                  ? 'border-rose-200 bg-rose-300/60'
                  : 'border-teal-200 bg-teal-300/60'
                : 'border-slate-500/70 bg-slate-700/60'
            }`}
          />
        </div>
      </div>
    </div>
  );
};

interface HoldButtonProps {
  keyCode: string;
  label: string;
  ariaLabel: string;
  title: string;
  icon: React.ReactNode;
  className: string;
  idleClass: string;
  pressedClass: string;
  style?: React.CSSProperties;
  onTouchKey: (code: string, down: boolean) => void;
}

const HoldActionButton: React.FC<HoldButtonProps> = ({
  keyCode,
  label,
  ariaLabel,
  title,
  icon,
  className,
  idleClass,
  pressedClass,
  style,
  onTouchKey,
}) => {
  const pointerIdRef = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);

  const release = useCallback(() => {
    if (pointerIdRef.current !== null) {
      pointerIdRef.current = null;
      setPressed(false);
      onTouchKey(keyCode, false);
    }
  }, [keyCode, onTouchKey]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) release();
    };
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', onVisibility);
      release();
    };
  }, [release]);

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={pressed}
      title={title}
      style={style}
      onPointerDown={(e) => {
        if (pointerIdRef.current !== null) return;
        e.preventDefault();
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setPressed(true);
        onTouchKey(keyCode, true);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current === e.pointerId) release();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current === e.pointerId) release();
      }}
      onLostPointerCapture={(e) => {
        if (pointerIdRef.current === e.pointerId) release();
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`pointer-events-auto flex shrink-0 touch-none select-none flex-col items-center justify-center rounded-full border transition-transform duration-75 cursor-pointer ${className} ${
        pressed ? `scale-92 ${pressedClass}` : idleClass
      }`}
    >
      {icon}
      <span className="mt-0.5 text-[10px] font-semibold leading-none whitespace-nowrap">
        {label}
      </span>
    </button>
  );
};

export interface RadialSkillConfig {
  hotkey: string;
  label: string;
  cd: number;
  maxCd: number;
  highlight?: boolean;
  disabled?: boolean;
  lockReason?: string;
  stacks?: number;
  maxStacks?: number;
  quantity?: number;
  resourceCost?: SkillResourceCostValue;
  titleText?: string;
  iconSrc?: string;
  size: number;
  right: number;
  bottom: number;
  onClick: () => void;
  onHoldChange?: (down: boolean) => void;
}

const RadialSkillButton: React.FC<{ skill: RadialSkillConfig }> = ({ skill }) => {
  const pointerIdRef = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);

  const onCd = skill.cd > 0;
  const angle = onCd && skill.maxCd > 0 ? Math.min(1, skill.cd / skill.maxCd) * 360 : 0;

  const release = useCallback(() => {
    if (pointerIdRef.current !== null) skill.onHoldChange?.(false);
    pointerIdRef.current = null;
    setPressed(false);
  }, [skill.onHoldChange]);

  return (
    <div
      className="absolute"
      style={{ right: skill.right, bottom: skill.bottom, width: skill.size, height: skill.size }}
    >
      <button
        type="button"
        // Fire immediately on pointerdown so skills work reliably during multi-touch joystick drag on iOS/Android
        onPointerDown={(e) => {
          if (skill.disabled || pointerIdRef.current !== null) return;
          e.preventDefault();
          e.stopPropagation();
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          setPressed(true);
          if (skill.onHoldChange) skill.onHoldChange(true);
          else skill.onClick();
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current === e.pointerId) release();
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current === e.pointerId) release();
        }}
        onLostPointerCapture={(e) => {
          if (pointerIdRef.current === e.pointerId) release();
        }}
        onClick={(e) => {
          // Only handle keyboard activation (Enter/Space); touch/mouse already fired on pointerdown
          if (e.detail === 0 && !skill.disabled) {
            skill.onClick();
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        disabled={skill.disabled}
        title={skill.lockReason ?? skill.titleText ?? skill.label}
        aria-label={skill.lockReason ?? skill.titleText ?? `${skill.label} (${skill.hotkey})`}
        className={`pointer-events-auto relative flex h-full w-full touch-none select-none items-center justify-center overflow-hidden rounded-full border-2 bg-[#090f1c]/92 transition-transform duration-75 cursor-pointer disabled:cursor-default disabled:opacity-60 ${
          pressed ? 'scale-90 brightness-125' : ''
        } ${
          skill.highlight
            ? 'border-teal-300 shadow-[0_0_16px_rgba(94,234,212,0.5)]'
            : 'border-slate-500/80 shadow-[0_4px_12px_rgba(2,6,23,0.45)]'
        }`}
      >
        {skill.iconSrc ? (
          <img
            src={skill.iconSrc}
            alt=""
            draggable={false}
            referrerPolicy="no-referrer"
            className="pointer-events-none h-full w-full object-cover brightness-95"
          />
        ) : (
          <span className="pointer-events-none text-[10px] font-bold text-slate-400">{skill.hotkey}</span>
        )}

        <SkillResourceCost cost={skill.resourceCost} />
        {skill.lockReason && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-slate-950/80 text-xl font-black text-rose-300">×</span>
        )}
        {onCd && skill.maxCd > 0 && !skill.lockReason && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `conic-gradient(from 0deg, transparent 0deg ${360 - angle}deg, rgba(2,6,23,0.86) ${360 - angle}deg 360deg)`,
              }}
            />
            <span className="pointer-events-none relative z-10 text-xs font-bold text-white drop-shadow font-mono-num">
              {skill.cd >= 10 ? Math.ceil(skill.cd) : Math.max(0.1, skill.cd).toFixed(1)}
            </span>
          </>
        )}
      </button>

      {/* Tiny key tag */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -left-1 z-20 flex h-4 min-w-4 items-center justify-center rounded-full border border-slate-600/80 bg-[#070b14]/95 px-1 text-[9px] font-bold leading-none text-slate-100 font-mono-num"
      >
        {skill.hotkey}
      </span>

      {/* Q stacks or potion count badge */}
      {skill.stacks !== undefined && skill.stacks > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-1 -right-1 z-20 rounded-full border border-teal-500/70 bg-[#070b14]/95 px-1 text-[9px] font-bold leading-tight text-teal-300 font-mono-num"
        >
          {skill.maxStacks === undefined ? skill.stacks : `${skill.stacks}/${skill.maxStacks}`}
        </span>
      )}
      {skill.quantity !== undefined && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1 -right-1 z-20 flex h-4 min-w-4 items-center justify-center rounded-full border border-amber-500/70 bg-[#070b14]/95 px-1 text-[9px] font-bold leading-none text-amber-200 font-mono-num"
        >
          {skill.quantity}
        </span>
      )}
    </div>
  );
};

interface WildRiftCombatClusterProps {
  isYone: boolean;
  skills: [RadialSkillConfig, RadialSkillConfig, RadialSkillConfig, RadialSkillConfig, RadialSkillConfig];
  onTouchKey: (code: string, down: boolean) => void;
}

export const WildRiftCombatCluster: React.FC<WildRiftCombatClusterProps> = ({
  isYone,
  skills,
  onTouchKey,
}) => {
  return (
    <div className="relative h-[166px] w-[208px] shrink-0 select-none touch-none">
      {/* Radial skills (Q, W, E, R) + HP potion (1) positioned tightly around Attack like Wild Rift */}
      {skills.map((skill) => (
        <RadialSkillButton key={skill.hotkey} skill={skill} />
      ))}

      {/* Primary Basic Attack button anchored bottom-right */}
      <HoldActionButton
        keyCode="KeyA"
        label="Đánh"
        ariaLabel="Đánh thường (A)"
        title="Đánh thường · Chạm hoặc giữ để đánh liên tiếp"
        icon={<Swords className={`h-7 w-7 ${isYone ? 'text-rose-300' : 'text-amber-300'}`} />}
        className="absolute h-[70px] w-[70px]"
        style={{ right: 0, bottom: 0 }}
        idleClass={
          isYone
            ? 'border-2 border-rose-400/90 bg-[#090f1c]/88 text-rose-100 shadow-[0_4px_18px_rgba(244,63,94,0.28)]'
            : 'border-2 border-amber-400/90 bg-[#090f1c]/88 text-amber-100 shadow-[0_4px_18px_rgba(245,158,11,0.28)]'
        }
        pressedClass={
          isYone
            ? 'border-2 border-rose-200 bg-rose-900/90 text-white shadow-[0_0_22px_rgba(251,113,133,0.48)]'
            : 'border-2 border-amber-200 bg-amber-900/90 text-white shadow-[0_0_22px_rgba(251,191,36,0.45)]'
        }
        onTouchKey={onTouchKey}
      />
    </div>
  );
};
