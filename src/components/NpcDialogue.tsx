import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { PORO_POTION_ICON_SRC } from '../game/worldData';

export type NpcDialogueMode = 'intro' | 'merchant';

const LINES = [
  'Ngươi vừa vượt qua Đèo Gió à? Nghỉ một lát đi. Rừng Linh Hồn phía trước không yên đâu.',
  'Giữ lấy hai bình Poro này. Nếu bị thương trong rừng, chúng sẽ giúp ngươi hồi lại sức.',
];

export function NpcDialogue({ anchor, mode, speaker, line, advanceRef, onClaim, onClose, onMenu, canOpenShop }: {
  anchor: { x: number; y: number };
  mode: NpcDialogueMode;
  speaker: string;
  line: string;
  advanceRef: RefObject<(() => void) | null>;
  onClaim: () => boolean;
  onClose: () => void;
  onMenu: () => void;
  canOpenShop?: boolean;
}) {
  const stepRef = useRef(0);
  const [step, setStep] = useState(0);
  const received = mode === 'intro' && step === LINES.length;
  const actionLabel = mode !== 'intro' || received ? 'Xong'
    : step === LINES.length - 1 ? 'Nhận bình Poro' : 'Tiếp tục';
  const advance = useCallback(() => {
    const current = stepRef.current;
    if (mode !== 'intro' || current === LINES.length) {
      onClose();
    } else if (current < LINES.length - 1 || onClaim()) {
      stepRef.current += 1;
      setStep(stepRef.current);
    }
  }, [mode, onClaim, onClose]);

  useEffect(() => {
    advanceRef.current = advance;
    const onKey = (event: KeyboardEvent) => {
      if (!['KeyF', 'Escape'].includes(event.code)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      if (event.code === 'Escape') onClose();
      else advance();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      advanceRef.current = null;
      window.removeEventListener('keydown', onKey, true);
    };
  }, [advance, advanceRef, onClose]);

  return (
    <div className="pointer-events-none absolute inset-0 z-40 font-sans" role="region" data-npc-bubble aria-label={`Nói chuyện với ${speaker}`}>
      <div
        className="absolute w-max max-w-[min(19rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-full rounded-2xl border border-[#cda66c] bg-[#fff3d8] px-3.5 py-2.5 text-[#342117] shadow-[0_4px_16px_#1a0d0660]"
        style={{
          left: `clamp(min(10.5rem, 50vw), ${anchor.x}px, max(calc(100% - 10.5rem), 50vw))`,
          top: `clamp(min(12rem, 48dvh), ${anchor.y}px, calc(100% - 3rem))`,
        }}
      >
        <span aria-hidden className="absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-b border-r border-[#cda66c] bg-[#fff3d8]" />
        <div className="mb-1 font-display text-sm font-bold text-amber-900">{speaker}</div>
        <div aria-live="polite" className="text-sm leading-snug">
          {received ? (
            <div>
              <div className="flex items-center gap-2 font-bold text-emerald-800">
                <img src={PORO_POTION_ICON_SRC} alt="" className="size-6 object-contain" />
                Đã nhận 2 Bình máu Poro
              </div>
              <p className="mt-1">{line}</p>
            </div>
          ) : mode === 'intro' ? LINES[step] : line}
        </div>
        <div className="mt-1.5 flex items-center justify-end gap-3">
          {(received || (mode === 'merchant' && canOpenShop)) && <button type="button" onClick={onMenu} className="pointer-events-auto min-h-10 rounded px-1 text-xs font-bold text-amber-900 underline">
            Mở cửa hàng
          </button>}
          <button type="button" onClick={advance} className="pointer-events-auto min-h-10 rounded-lg border border-amber-900/30 bg-amber-100 px-2.5 text-xs font-bold text-amber-950 hover:bg-amber-200">
            {actionLabel} <span className="ml-0.5 opacity-60 max-md:hidden">[F]</span>
          </button>
        </div>
      </div>
    </div>
  );
}
