import { useCallback, useEffect, useRef, useState } from 'react';
import { PORO_POTION_ICON_SRC } from '../game/worldData';

export type NpcDialogueMode = 'intro' | 'merchant' | 'elder';

const LINES = [
  'Ngươi vừa vượt qua Đèo Gió à? Nghỉ một lát đi. Rừng Linh Hồn phía trước không yên đâu.',
  'Giữ lấy hai bình Poro này. Nếu bị thương trong rừng, chúng sẽ giúp ngươi hồi lại sức.',
];

export function NpcDialogue({ anchor, mode, speaker, line, onClaim, onClose, onMenu }: {
  anchor: { x: number; y: number };
  mode: NpcDialogueMode;
  speaker: string;
  line: string;
  onClaim: () => boolean;
  onClose: () => void;
  onMenu: () => void;
}) {
  const stepRef = useRef(0);
  const [step, setStep] = useState(0);
  const received = mode === 'intro' && step === LINES.length;
  const actionLabel = mode === 'elder' ? 'Xem nhiệm vụ'
    : mode === 'merchant' ? 'Xong' : received ? 'Mở cửa hàng'
    : step === LINES.length - 1 ? 'Nhận bình Poro' : 'Tiếp tục';
  const advance = useCallback(() => {
    const current = stepRef.current;
    if (mode !== 'intro' || current === LINES.length) {
      onMenu();
    } else if (current < LINES.length - 1 || onClaim()) {
      stepRef.current += 1;
      setStep(stepRef.current);
    }
  }, [mode, onClaim, onMenu]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!['KeyF', 'Enter', 'Escape'].includes(event.code)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      if (event.code === 'Escape') onClose();
      else advance();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [advance, onClose]);

  return (
    <div className="absolute inset-0 z-40 touch-none" role="dialog" aria-modal="true" aria-label={`Nói chuyện với ${speaker}`}>
      <div
        className="absolute w-[min(20rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-full rounded-xl border-2 border-amber-800 bg-[#fff2d0] px-4 py-3 text-[#342117] shadow-xl"
        style={{
          left: `clamp(min(11rem, 50vw), ${anchor.x}px, max(calc(100% - 11rem), 50vw))`,
          top: `clamp(min(13rem, 55dvh), ${anchor.y}px, calc(100% - 3rem))`,
        }}
      >
        <span aria-hidden className="absolute -bottom-2 left-1/2 size-3 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-amber-800 bg-[#fff2d0]" />
        <div className="mb-1 font-display text-sm font-bold text-amber-900">{speaker}</div>
        <div aria-live="polite" className="min-h-10 text-sm leading-snug">
          {received ? (
            <div className="flex items-center gap-2 font-bold text-emerald-800">
              <img src={PORO_POTION_ICON_SRC} alt="" className="size-6 object-contain" />
              Đã nhận 2 Bình máu Poro
            </div>
          ) : mode === 'intro' ? LINES[step] : line}
        </div>
        <div className="mt-2 flex items-center justify-between gap-2">
          <button type="button" onClick={onClose} className="min-h-9 text-xs text-amber-900 underline">Đóng</button>
          <button type="button" onClick={advance} className="min-h-9 rounded border border-amber-800 bg-amber-900 px-3 py-1 text-xs font-bold text-amber-50">
            {actionLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
