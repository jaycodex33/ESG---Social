import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Plus, X, Sparkles, Search, Loader2 } from 'lucide-react';

export interface AutocompleteOption {
  value: string;
  meta?: string;
}

interface SmartAutocompleteProps {
  value: string;
  suggestions: Array<string | AutocompleteOption>;
  placeholder?: string;
  minChars?: number;
  isLoading?: boolean;
  emptyMessage?: string;
  onChange: (val: string) => void;
}

function renderHighlightedMatch(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span className="rounded bg-emerald-100 px-0.5 font-bold text-[#0A3C2D]">
        {text.slice(idx, idx + q.length)}
      </span>
      {text.slice(idx + q.length)}
    </>
  );
}

export const SmartAutocomplete: React.FC<SmartAutocompleteProps> = ({
  value,
  suggestions,
  placeholder,
  minChars = 0,
  isLoading = false,
  emptyMessage,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const isSearchMode = minChars > 0;
  const trimmed = value.trim();
  const meetsMinChars = trimmed.length >= minChars;

  const normalized = useMemo<AutocompleteOption[]>(() => {
    const seen = new Set<string>();
    const out: AutocompleteOption[] = [];
    for (const item of suggestions) {
      const opt: AutocompleteOption =
        typeof item === 'string' ? { value: item } : item;
      const key = opt.value.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(opt);
    }
    return out;
  }, [suggestions]);

  const filtered = useMemo(() => {
    if (!meetsMinChars) return [];
    const q = trimmed.toLowerCase();
    return normalized.filter(
      (item) => !q || item.value.toLowerCase().includes(q)
    );
  }, [normalized, trimmed, meetsMinChars]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [trimmed, open]);

  const selectOption = (selectedValue: string) => {
    onChange(selectedValue);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open || filtered.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && filtered[activeIndex]) {
      e.preventDefault();
      selectOption(filtered[activeIndex].value);
    }
  };

  const showDropdown =
    open && (isSearchMode || filtered.length > 0);

  return (
    <div className="relative" ref={wrapperRef}>
      <div className="relative">
        {isSearchMode && (
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#0A3C2D]" />
        )}
        <input
          type="text"
          value={value}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder || 'Type or choose suggestion...'}
          className={`h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 pr-8 text-[13px] text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] ${
            isSearchMode ? 'pl-8' : '!pl-3'
          }`}
        />
        {isSearchMode ? (
          isLoading ? (
            <Loader2 className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[#0A3C2D]" />
          ) : value ? (
            <button
              type="button"
              tabIndex={-1}
              onClick={() => {
                onChange('');
                setOpen(true);
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-[#ECFDF5] px-1.5 py-0.5 text-[12px] font-semibold text-[#0A3C2D]">
              {minChars}+ chars
            </span>
          )
        ) : (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setOpen((p) => !p)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#0A3C2D] hover:text-[#083024]"
            aria-label="Toggle suggestions"
          >
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {showDropdown && (
        <div className="animate-dropdown-open absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-[10px] border border-[#CBD5E1] bg-white p-1 shadow-[0_12px_28px_rgba(15,23,42,0.16)]">
          {!meetsMinChars ? (
            <div className="flex items-center gap-2 px-2.5 py-2 text-[14px] text-slate-500">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#0A3C2D]" />
              <span>
                {trimmed.length === 0
                  ? `Type at least ${minChars} letters to search employees...`
                  : `Type ${minChars - trimmed.length} more character${
                      minChars - trimmed.length === 1 ? '' : 's'
                    } to show matching values...`}
              </span>
            </div>
          ) : filtered.length > 0 ? (
            <>
              <div className="flex items-center justify-between px-2 py-1 text-[12px] font-semibold uppercase tracking-wider text-[#0A3C2D]">
                <span className="inline-flex items-center gap-1">
                  {isSearchMode ? (
                    <Search className="h-2.5 w-2.5" />
                  ) : (
                    <Sparkles className="h-2.5 w-2.5" />
                  )}
                  {isSearchMode ? `Matching Employees (${filtered.length})` : 'Suggestions'}
                </span>
              </div>
              {filtered.map((item, idx) => {
                const isSelected = value === item.value;
                const isHighlighted = idx === activeIndex;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => selectOption(item.value)}
                    className={`block w-full rounded-md px-2.5 py-1.5 text-left text-xs transition ${
                      isSelected
                        ? 'bg-[#0A3C2D] font-semibold text-white'
                        : isHighlighted
                          ? 'bg-[#ECFDF5] text-[#0A3C2D]'
                          : 'text-slate-700 hover:bg-[#ECFDF5] hover:text-[#0A3C2D]'
                    }`}
                  >
                    <div>
                      {isSearchMode && !isSelected
                        ? renderHighlightedMatch(item.value, trimmed)
                        : item.value}
                    </div>
                    {item.meta && (
                      <div
                        className={`mt-0.5 text-[10px] ${
                          isSelected ? 'text-emerald-100' : 'text-slate-400'
                        }`}
                      >
                        {item.meta}
                      </div>
                    )}
                  </button>
                );
              })}
            </>
          ) : (
            <div className="px-2.5 py-2 text-[14px] text-slate-500">
              {isLoading
                ? 'Searching employee directory...'
                : emptyMessage || `No matching results for "${trimmed}".`}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface MultiAutocompleteProps {
  value: string;
  suggestions: string[];
  placeholder?: string;
  onChange: (val: string) => void;
}

export const MultiAutocomplete: React.FC<MultiAutocompleteProps> = ({
  value,
  suggestions,
  placeholder,
  onChange,
}) => {
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const selected = value
    ? value
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const addItem = (item: string) => {
    const clean = item.trim();
    if (!clean || selected.includes(clean)) return;
    onChange([...selected, clean].join(', '));
    setDraft('');
  };

  const removeItem = (item: string) => {
    onChange(selected.filter((s) => s !== item).join(', '));
  };

  const remaining = suggestions.filter(
    (s) => !selected.includes(s) && (!draft.trim() || s.toLowerCase().includes(draft.toLowerCase()))
  );

  return (
    <div className="relative sm:col-span-2" ref={wrapperRef}>
      <div className="rounded-lg border border-[#CBD5E1] bg-white p-2 transition focus-within:border-[#063626] focus-within:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]">
        {selected.length > 0 && (
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            {selected.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-[#ECFDF5] px-2 py-0.5 text-[14px] font-semibold text-[#0A3C2D]"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => removeItem(tag)}
                  className="text-emerald-600 hover:text-[#0A3C2D]"
                  aria-label={`Remove ${tag}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={draft}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setDraft(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && draft.trim()) {
                e.preventDefault();
                addItem(draft);
              }
            }}
            placeholder={placeholder || 'Type or pick multiple employees...'}
            className="h-7 flex-1 text-xs text-slate-900 placeholder-slate-400 outline-none"
          />
          {draft.trim() && (
            <button
              type="button"
              onClick={() => addItem(draft)}
              className="inline-flex h-6 items-center gap-1 rounded bg-[#0A3C2D] px-2 text-[10px] font-bold text-white"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          )}
        </div>
      </div>

      {open && remaining.length > 0 && (
        <div className="animate-dropdown-open absolute left-0 right-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-[10px] border border-[#CBD5E1] bg-white p-1 shadow-[0_12px_28px_rgba(15,23,42,0.16)]">
          {remaining.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => addItem(item)}
              className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs text-slate-700 transition hover:bg-[#ECFDF5] hover:text-[#0A3C2D]"
            >
              <span>{item}</span>
              <Plus className="h-3 w-3 text-[#0A3C2D]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
