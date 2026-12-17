import React, { useCallback, useEffect, useRef, useState } from 'react';

interface TouchJoystickProps {
  onTouchKey: (code: string, down: boolean) => void;
  size?: number;
}

export const TouchJoystick: React.FC<TouchJoystickProps> = ({ onTouchKey, size = 114 }) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const jumpResetTimerRef = useRef<number | null>(null);

  const dirStateRef = useRef({
    left: false,
    right: false,
    down: false,
    upArmed: true,
  });

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState<{
    active: boolean;
    left: boolean;
    right: boolean;
    up: boolean;
    down: boolean;
  }>({ active: false, left: false, right: false, up: false, down: false });

  const maxRadius = Math.round(size * 0.36);
  const knobSize = Math.round(size * 0.42);

  const releaseAll = useCallback(() => {
    pointerIdRef.current = null;
    if (jumpResetTimerRef.current !== null) {
      window.clearTimeout(jumpResetTimerRef.current);
      jumpResetTimerRef.current = null;
    }
    const prev = dirStateRef.current;
    if (prev.left) onTouchKey('ArrowLeft', false);
    if (prev.right) onTouchKey('ArrowRight', false);
    if (prev.down) onTouchKey('ArrowDown', false);
    onTouchKey('Space', false);
    dirStateRef.current = { left: false, right: false, down: false, upArmed: true };
    setKnobOffset({ x: 0, y: 0 });
    setActiveDir({ active: false, left: false, right: false, up: false, down: false });
  }, [onTouchKey]);

  useEffect(() => {
    window.addEventListener('blur', releaseAll);
    return () => {
      window.removeEventListener('blur', releaseAll);
      releaseAll();
    };
  }, [releaseAll]);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      const rawDx = clientX - cx;
      const rawDy = clientY - cy;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(dist, maxRadius);
      const scale = dist > 0 ? clampedDist / dist : 0;

      const kx = rawDx * scale;
      const ky = rawDy * scale;
      setKnobOffset({ x: kx, y: ky });

      const nx = kx / Math.max(1, maxRadius);
      const ny = ky / Math.max(1, maxRadius);

      const nextLeft = nx <= -0.18;
      const nextRight = nx >= 0.18;
      const nextDown = ny >= 0.54;
      const nextUp = ny <= -0.68;

      const prev = dirStateRef.current;
      if (nextLeft !== prev.left) {
        onTouchKey('ArrowLeft', nextLeft);
        prev.left = nextLeft;
      }
      if (nextRight !== prev.right) {
        onTouchKey('ArrowRight', nextRight);
        prev.right = nextRight;
      }
      if (nextDown !== prev.down) {
        onTouchKey('ArrowDown', nextDown);
        prev.down = nextDown;
      }

      if (nextUp && prev.upArmed) {
        prev.upArmed = false;
        onTouchKey('Space', true);
        if (jumpResetTimerRef.current !== null) {
          window.clearTimeout(jumpResetTimerRef.current);
        }
        jumpResetTimerRef.current = window.setTimeout(() => {
          onTouchKey('Space', false);
          jumpResetTimerRef.current = null;
        }, 45);
      } else if (ny > -0.45) {
        prev.upArmed = true;
      }

      setActiveDir({
        active: true,
        left: nextLeft,
        right: nextRight,
        up: nextUp,
        down: nextDown,
      });
    },
    [maxRadius, onTouchKey]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null) return;
    e.preventDefault();
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable in synthetic tests
    }
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    releaseAll();
  };

  return (
    <div
      ref={baseRef}
      role="group"
      aria-label="Joystick di chuyển"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{ width: size, height: size, touchAction: 'none' }}
      className={`pointer-events-auto relative flex items-center justify-center rounded-full border transition-colors select-none ${
        activeDir.active
          ? 'border-teal-400/75 bg-[#090f1c]/75 shadow-[0_0_24px_rgba(45,212,191,0.18)]'
          : 'border-slate-600/70 bg-[#090f1c]/60'
      }`}
    >
      {/* Inner deadzone guide ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[24%] rounded-full border border-slate-700/60"
      />

      {/* Cardinal direction ticks */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1.5 text-[9px] font-bold leading-none transition-colors ${
          activeDir.up ? 'text-teal-300' : 'text-slate-500'
        }`}
      >
        ▲
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-1.5 text-[9px] font-bold leading-none transition-colors ${
          activeDir.down ? 'text-amber-300' : 'text-slate-500'
        }`}
      >
        ▼
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-2 text-[10px] font-bold leading-none transition-colors ${
          activeDir.left ? 'text-teal-300' : 'text-slate-400/80'
        }`}
      >
        ◀
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-2 text-[10px] font-bold leading-none transition-colors ${
          activeDir.right ? 'text-teal-300' : 'text-slate-400/80'
        }`}
      >
        ▶
      </span>

      {/* Thumb Knob */}
      <div
        aria-hidden="true"
        style={{
          width: knobSize,
          height: knobSize,
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className={`pointer-events-none rounded-full border-2 transition-[border-color,box-shadow] duration-75 ${
          activeDir.active
            ? 'border-teal-300 bg-slate-900/95 shadow-[0_0_16px_rgba(94,234,212,0.45)]'
            : 'border-slate-400/75 bg-slate-900/90'
        }`}
      />
    </div>
  );
};
