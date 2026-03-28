import { useEffect, useRef, useState, useCallback } from 'react';
import type { CSSProperties } from 'react';

interface TooltipProps {
  word: string;
  contextMeaning: string;
  dictMeaning: string;
  position: { x: number; y: number };
  onSave: () => void;
  onClose: () => void;
  isLoading: boolean;
  error: string | null;
  onRetry?: () => void;
}

const TOOLTIP_WIDTH = 320;
const TOOLTIP_MIN_HEIGHT = 120;
const VIEWPORT_PADDING = 12;

function computePosition(
  x: number,
  y: number,
): CSSProperties {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = x + 12;
  let top = y + 12;

  // Clamp horizontally
  if (left + TOOLTIP_WIDTH + VIEWPORT_PADDING > vw) {
    left = x - TOOLTIP_WIDTH - 12;
  }
  if (left < VIEWPORT_PADDING) {
    left = VIEWPORT_PADDING;
  }

  // Clamp vertically
  if (top + TOOLTIP_MIN_HEIGHT + VIEWPORT_PADDING > vh) {
    top = y - TOOLTIP_MIN_HEIGHT - 12;
  }
  if (top < VIEWPORT_PADDING) {
    top = VIEWPORT_PADDING;
  }

  return { position: 'fixed', left, top, width: TOOLTIP_WIDTH, zIndex: 2147483647 };
}

export default function Tooltip({
  word,
  contextMeaning,
  dictMeaning,
  position,
  onSave,
  onClose,
  isLoading,
  error,
  onRetry,
}: TooltipProps) {
  const ref = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSave = useCallback(() => {
    onSave();
    setSaved(true);
    savedTimerRef.current = setTimeout(() => setSaved(false), 2000);
  }, [onSave]);

  useEffect(() => {
    closeButtonRef.current?.focus();
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const style = computePosition(position.x, position.y);

  return (
    <div
      ref={ref}
      style={style}
      role="dialog"
      aria-modal="false"
      aria-label={`"${word}" 단어 번역`}
      className="rounded-lg shadow-xl overflow-hidden font-sans text-sm select-none"
    >
      {/* Header */}
      <div className="bg-gray-900 px-4 py-3 flex items-center justify-between">
        <span
          className="font-bold text-base"
          style={{ color: '#D4AF37' }}
          aria-label="Word"
        >
          {word}
        </span>
        <button
          ref={closeButtonRef}
          onClick={onClose}
          aria-label="닫기"
          className="text-gray-400 hover:text-white transition-colors ml-2 leading-none text-lg"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>

      {/* Body */}
      <div className="bg-gray-900 px-4 pb-4">
        {isLoading && (
          <div className="flex items-center justify-center py-4" aria-live="polite" aria-label="Loading translation">
            <div
              className="w-5 h-5 border-2 border-gray-600 border-t-yellow-400 rounded-full animate-spin"
              role="status"
            />
            <span className="sr-only">Loading...</span>
          </div>
        )}

        {error && !isLoading && (
          <div className="py-3" role="alert" aria-live="assertive">
            <p className="text-red-400 text-xs mb-2">{error}</p>
            {onRetry && (
              <button
                onClick={onRetry}
                className="text-xs text-yellow-400 hover:text-yellow-300 underline transition-colors"
              >
                다시 시도
              </button>
            )}
          </div>
        )}

        {!isLoading && !error && (
          <>
            {contextMeaning && (
              <div className="mt-3">
                <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">
                  문맥 의미
                </p>
                <p className="text-gray-100 leading-relaxed">{contextMeaning}</p>
              </div>
            )}

            {dictMeaning && (
              <div className="mt-3">
                <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">
                  사전 뜻
                </p>
                <p className="text-gray-300 leading-relaxed">{dictMeaning}</p>
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-gray-700 flex justify-end">
              <button
                onClick={handleSave}
                disabled={saved}
                aria-label={saved ? '단어장에 저장됨' : '단어장에 저장'}
                className={
                  saved
                    ? 'text-xs px-3 py-1.5 rounded bg-green-700 text-white cursor-default transition-colors'
                    : 'text-xs px-3 py-1.5 rounded bg-yellow-500 hover:bg-yellow-400 text-gray-900 font-semibold transition-colors'
                }
              >
                {saved ? '저장됨' : '단어장 저장'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
