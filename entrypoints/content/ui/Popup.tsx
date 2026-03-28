import { useEffect, useRef, useState, useCallback } from 'react';
import type { CSSProperties } from 'react';

interface PopupProps {
  original: string;
  translation: string;
  grammarTip: string;
  position: { x: number; y: number };
  onSave: () => void;
  onClose: () => void;
  isLoading: boolean;
  error: string | null;
  onRetry?: () => void;
}

const POPUP_WIDTH = 380;
const POPUP_MIN_HEIGHT = 160;
const VIEWPORT_PADDING = 12;

function computePosition(x: number, y: number): CSSProperties {
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // Prefer below selection
  let left = x;
  let top = y + 8;

  if (left + POPUP_WIDTH + VIEWPORT_PADDING > vw) {
    left = vw - POPUP_WIDTH - VIEWPORT_PADDING;
  }
  if (left < VIEWPORT_PADDING) {
    left = VIEWPORT_PADDING;
  }

  if (top + POPUP_MIN_HEIGHT + VIEWPORT_PADDING > vh) {
    top = y - POPUP_MIN_HEIGHT - 8;
  }
  if (top < VIEWPORT_PADDING) {
    top = VIEWPORT_PADDING;
  }

  return { position: 'fixed', left, top, width: POPUP_WIDTH, zIndex: 2147483647 };
}

export default function Popup({
  original,
  translation,
  grammarTip,
  position,
  onSave,
  onClose,
  isLoading,
  error,
  onRetry,
}: PopupProps) {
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
      aria-label="Sentence translation"
      className="bg-white border border-gray-200 rounded-xl shadow-2xl overflow-hidden font-sans text-sm"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between bg-gray-50">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
          번역
        </span>
        <button
          ref={closeButtonRef}
          onClick={onClose}
          aria-label="닫기"
          className="text-gray-400 hover:text-gray-700 transition-colors text-lg leading-none"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>

      {/* Body */}
      <div className="px-4 py-4">
        {isLoading && (
          <div
            className="flex items-center justify-center py-6"
            aria-live="polite"
            aria-label="Loading translation"
          >
            <div
              className="w-5 h-5 border-2 border-gray-200 border-t-blue-500 rounded-full animate-spin"
              role="status"
            />
            <span className="sr-only">Loading...</span>
          </div>
        )}

        {error && !isLoading && (
          <div className="py-3" role="alert" aria-live="assertive">
            <p className="text-red-500 text-xs mb-2">{error}</p>
            {onRetry && (
              <button
                onClick={onRetry}
                className="text-xs text-blue-600 hover:text-blue-800 underline transition-colors"
              >
                다시 시도
              </button>
            )}
          </div>
        )}

        {!isLoading && !error && (
          <>
            {/* Original sentence */}
            {original && (
              <div className="mb-4">
                <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">
                  원문
                </p>
                <p className="text-gray-700 leading-relaxed italic text-sm">
                  &ldquo;{original}&rdquo;
                </p>
              </div>
            )}

            {/* Translation */}
            {translation && (
              <div className="mb-4">
                <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">
                  번역
                </p>
                <p className="text-gray-900 leading-relaxed font-medium">{translation}</p>
              </div>
            )}

            {/* Grammar tip */}
            {grammarTip && (
              <div className="mb-4 p-3 bg-blue-50 rounded-lg border border-blue-100">
                <p className="text-blue-600 text-xs uppercase tracking-wide mb-1 font-semibold">
                  문법 팁
                </p>
                <p className="text-blue-800 text-xs leading-relaxed">{grammarTip}</p>
              </div>
            )}

            <div className="pt-2 border-t border-gray-100 flex justify-end">
              <button
                onClick={handleSave}
                disabled={saved}
                aria-label={saved ? '단어장에 저장됨' : '단어장에 저장'}
                className={
                  saved
                    ? 'text-xs px-3 py-1.5 rounded bg-green-600 text-white cursor-default transition-colors'
                    : 'text-xs px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors'
                }
              >
                {saved ? '저장됨' : '단어 저장'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
