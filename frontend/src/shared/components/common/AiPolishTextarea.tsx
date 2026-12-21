import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Sparkles, Undo2 } from 'lucide-react';
import { aiPolishRemarks } from '../../utils/aiPolish';

interface AiPolishTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  className?: string;
  ariaLabel?: string;
}

/**
 * Textarea with an inline frontend-only "AI Polish" helper.
 * Clicking the button converts Thanglish/typos into clean corporate English
 * (see aiPolishRemarks) after a brief shimmer, and offers Undo to revert.
 * Reusable across every module's remarks/description fields.
 */
export const AiPolishTextarea: React.FC<AiPolishTextareaProps> = ({
  value,
  onChange,
  placeholder,
  rows = 3,
  className = '',
  ariaLabel,
}) => {
  const [polishing, setPolishing] = useState(false);
  const [previous, setPrevious] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const hasText = Boolean(value.trim());

  const handlePolish = () => {
    if (!hasText || polishing) return;
    setPolishing(true);
    timerRef.current = window.setTimeout(() => {
      setPrevious(value);
      onChange(aiPolishRemarks(value));
      setPolishing(false);
    }, 400);
  };

  const handleUndo = () => {
    if (previous === null) return;
    onChange(previous);
    setPrevious(null);
  };

  return (
    <div className="relative w-full">
      <textarea
        rows={rows}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => {
          setPrevious(null);
          onChange(e.target.value);
        }}
        placeholder={placeholder}
        className={`${className} pb-10`}
      />
      <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
        {previous !== null && (
          <button
            type="button"
            onClick={handleUndo}
            title="Revert to your original text"
            className="inline-flex h-7 items-center gap-1 rounded-full border border-[#CBD5E1] bg-white/95 px-2.5 text-[11px] font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50"
          >
            <Undo2 className="h-3 w-3" />
            Undo
          </button>
        )}
        <button
          type="button"
          onClick={handlePolish}
          disabled={!hasText || polishing}
          title={
            hasText
              ? 'Convert Thanglish/typos into clean professional English'
              : 'Type some text in the box first'
          }
          className={`inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold shadow-sm transition ${
            polishing
              ? 'animate-pulse bg-gradient-to-r from-[#063626] to-[#0D9488] text-white'
              : hasText
                ? 'border border-[#063626]/30 bg-[#063626] text-white hover:bg-[#0D9488]'
                : 'cursor-not-allowed border border-slate-200 bg-white/90 text-slate-400'
          }`}
        >
          {polishing ? (
            <>
              <Loader2 className="h-3 w-3 animate-spin" />
              Polishing...
            </>
          ) : (
            <>
              <Sparkles className="h-3 w-3" />
              AI Polish
            </>
          )}
        </button>
      </div>
    </div>
  );
};
