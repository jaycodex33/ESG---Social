import React, { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, ChevronDown, ChevronLeft, ChevronRight, MoreVertical, Search } from 'lucide-react';

/** Table header cells styling shared by every records table. */
export const thCls =
  'whitespace-nowrap px-4 py-[14px] text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]';

export const filterIconForLabel = (label: string) => {
  const l = label.toLowerCase();
  if (/date/.test(l)) return Calendar;
  if (
    /(status|category|type|classification|severity|priority|department|site|location|source|scope|unit|method|treatment|follow|outcome|result|level|gender|designation|benefit|welfare|role|grade|division|zone|phase|stage|compliance|renewable|frequency|channel)/.test(
      l
    )
  )
    return ChevronDown;
  return Search;
};

/**
 * Subtle inline filter icon rendered directly inside a table header cell:
 * calendar for date/time columns, dropdown for select-like columns,
 * search for text/identifier columns.
 */
export const headerFilterIcon = (label: string): React.ReactNode => {
  const Icon = filterIconForLabel(label);
  return (
    <span
      aria-hidden="true"
      title="Filter"
      className="ml-1.5 inline-flex align-middle text-[#94A3B8]"
    >
      <Icon className="h-3 w-3" />
    </span>
  );
};

/** Close an open header-filter popover on any outside mousedown or Escape. */
export function useCloseHeaderFilter(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('[data-thfilter]') && !t.closest('[data-filter-popover]')) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);
}

const popoverBtnCls =
  'inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold transition';

/** Anchor element (the header filter icon span) shared with the portal popover. */
const FilterAnchorContext = React.createContext<React.RefObject<HTMLSpanElement | null> | null>(null);

/** Fixed position under an anchor element, kept in sync on scroll/resize. */
function useFixedAnchorPosition(
  anchorRef: React.RefObject<HTMLElement | null> | null,
  width: number,
  align: 'left' | 'right' = 'left'
): { top: number; left: number } | null {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  useEffect(() => {
    const update = () => {
      const el = anchorRef?.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const rawLeft = align === 'right' ? rect.right - width : rect.left;
      const left = Math.max(8, Math.min(rawLeft, window.innerWidth - width - 8));
      setPos({ top: rect.bottom + 6, left });
    };
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [anchorRef, width, align]);
  return pos;
}

const FIXED_POPOVER_STYLE: React.CSSProperties = {
  position: 'fixed',
  zIndex: 99999,
  background: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: '10px',
  boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.12)',
  textTransform: 'none',
  letterSpacing: 'normal',
  fontWeight: 400,
};

/**
 * Clickable inline header filter icon. When `open`, renders `children`
 * (a compact popover) anchored directly under the header cell.
 */
export const ThFilterButton: React.FC<{
  label: string;
  active?: boolean;
  open?: boolean;
  onToggle?: () => void;
  children?: React.ReactNode;
}> = ({ label, active, open, onToggle, children }) => {
  const Icon = filterIconForLabel(label);
  const anchorRef = useRef<HTMLSpanElement>(null);
  return (
    <span className="relative ml-1.5 inline-flex align-middle" data-thfilter ref={anchorRef}>
      <button
        type="button"
        title={`Filter by ${label}`}
        aria-label={`Filter by ${label}`}
        aria-expanded={Boolean(open)}
        onClick={(e) => {
          e.stopPropagation();
          onToggle?.();
        }}
        className={`relative inline-flex items-center justify-center rounded-full p-0.5 transition hover:bg-emerald-50 ${
          active ? 'text-[#063626]' : 'text-[#94A3B8] hover:text-[#063626]'
        }`}
      >
        <Icon className="h-3 w-3" />
        {active && (
          <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-[#063626]" />
        )}
      </button>
      {open && (
        <FilterAnchorContext.Provider value={anchorRef}>{children}</FilterAnchorContext.Provider>
      )}
    </span>
  );
};

/** Compact popover panel rendered in a portal (position: fixed, z-index 99999)
 *  anchored under the clicked header filter icon — never clipped by the table card. */
export const FilterPopoverWrap: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const anchorRef = useContext(FilterAnchorContext);
  const pos = useFixedAnchorPosition(anchorRef, 224, 'left');
  if (!pos) return null;
  return createPortal(
    <span
      data-filter-popover
      className="block w-56 p-3 text-left"
      style={{ ...FIXED_POPOVER_STYLE, top: pos.top, left: pos.left, minWidth: '170px' }}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {children}
    </span>,
    document.body
  );
};

/** Text/date input popover. Typing filters live via `onLiveChange` when
 *  provided (popover stays open); Apply/Enter confirms via `onApply`. */
export const TextFilterPopover: React.FC<{
  value: string;
  onApply: (value: string) => void;
  onLiveChange?: (value: string) => void;
  placeholder?: string;
  type?: 'text' | 'date';
}> = ({ value, onApply, onLiveChange, placeholder = 'Filter...', type = 'text' }) => {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const handleChange = (next: string) => {
    setDraft(next);
    onLiveChange?.(next);
  };
  const handleClearDraft = () => {
    setDraft('');
    if (onLiveChange) onLiveChange('');
    else onApply('');
  };
  return (
    <FilterPopoverWrap>
      <span className="block">
        <span className="relative block">
          <input
            type={type}
            autoFocus
            value={draft}
            placeholder={placeholder}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onApply(draft.trim());
            }}
            className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-[13px] text-slate-800 outline-none focus:border-[#063626]"
          />
          {type === 'text' && draft && (
            <button
              type="button"
              aria-label="Clear filter"
              title="Clear"
              onClick={handleClearDraft}
              className="absolute right-1.5 top-1/2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[15px] font-bold leading-none text-slate-400 transition hover:bg-slate-100 hover:text-[#063626]"
            >
              ×
            </button>
          )}
        </span>
        <span className="mt-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onApply('')}
            className={`${popoverBtnCls} text-slate-500 hover:bg-slate-50`}
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => onApply(draft.trim())}
            className={`${popoverBtnCls} bg-[#063626] text-white hover:bg-[#0A3C2D]`}
          >
            Apply
          </button>
        </span>
      </span>
    </FilterPopoverWrap>
  );
};

/** Single-select list popover. Empty string means "All". */
export const SelectFilterPopover: React.FC<{
  options: string[];
  value: string;
  onApply: (value: string) => void;
}> = ({ options, value, onApply }) => (
  <FilterPopoverWrap>
    <span className="block">
      <span className="block max-h-48 space-y-0.5 overflow-y-auto">
        <button
          type="button"
          onClick={() => onApply('')}
          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition hover:bg-emerald-50 ${
            !value ? 'font-bold text-[#063626]' : 'font-medium text-slate-700'
          }`}
        >
          <span>All</span>
          {!value && <Check className="h-3.5 w-3.5 shrink-0 text-[#063626]" />}
        </button>
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => onApply(opt)}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] transition hover:bg-emerald-50 ${
              value === opt ? 'font-bold text-[#063626]' : 'font-medium text-slate-700'
            }`}
          >
            <span className="truncate">{opt}</span>
            {value === opt && <Check className="h-3.5 w-3.5 shrink-0 text-[#063626]" />}
          </button>
        ))}
      </span>
      <span className="mt-2 flex items-center justify-end border-t border-slate-100 pt-2">
        <button
          type="button"
          onClick={() => onApply('')}
          className={`${popoverBtnCls} text-slate-500 hover:bg-slate-50`}
        >
          Clear
        </button>
      </span>
    </span>
  </FilterPopoverWrap>
);

export interface RowActionMenuItem {
  label: string;
  onClick: () => void;
  danger?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
}

/** Vertical ⋮ row-action menu (View / Edit / Delete …) — same compact white
 *  popover styling as the header filters; closes on outside mousedown/Escape. */
export const RowActionMenu: React.FC<{ items: RowActionMenuItem[] }> = ({ items }) => {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const pos = useFixedAnchorPosition(open ? anchorRef : null, 170, 'right');
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-rowmenu]')) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span className="relative inline-flex align-middle" data-rowmenu ref={anchorRef}>
      <button
        type="button"
        title="Actions"
        aria-label="Actions"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((p) => !p);
        }}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#F1F5F9] text-[#475569] transition hover:bg-[#E2E8F0]"
      >
        <MoreVertical className="h-[18px] w-[18px]" />
      </button>
      {open &&
        pos &&
        createPortal(
          <span
            data-rowmenu
            className="block min-w-[150px] p-1.5 text-left"
            style={{ ...FIXED_POPOVER_STYLE, top: pos.top, left: pos.left }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
          {items.map((item) => {
            const ItemIcon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  item.onClick();
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12.5px] font-semibold transition ${
                  item.danger
                    ? 'text-rose-600 hover:bg-rose-50'
                    : 'text-slate-700 hover:bg-emerald-50 hover:text-[#063626]'
                }`}
              >
                {ItemIcon && <ItemIcon className="h-3.5 w-3.5 shrink-0" />}
                <span>{item.label}</span>
              </button>
            );
          })}
          </span>,
          document.body
        )}
    </span>
  );
};

/** Compact pagination bar pinned to the bottom of a table card (right-aligned). */
export const TablePaginationFooter: React.FC<{
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}> = ({ page, pageCount, onPageChange }) => {
  const navBtnCls =
    'inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div
      className="flex items-center justify-end gap-1"
      style={{ borderTop: '1px solid #E2E8F0', padding: '12px 18px', marginTop: 'auto' }}
    >
      <button
        type="button"
        title="Previous page"
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onPageChange(Math.max(1, page - 1))}
        className={navBtnCls}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNumber) => (
        <button
          key={pageNumber}
          type="button"
          onClick={() => onPageChange(pageNumber)}
          aria-current={pageNumber === page ? 'page' : undefined}
          className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[13px] font-semibold transition"
          style={
            pageNumber === page
              ? { border: '1px solid #063626', color: '#063626', background: '#FFFFFF' }
              : { border: '1px solid transparent', color: '#64748B' }
          }
        >
          {pageNumber}
        </button>
      ))}
      <button
        type="button"
        title="Next page"
        aria-label="Next page"
        disabled={page >= pageCount}
        onClick={() => onPageChange(Math.min(pageCount, page + 1))}
        className={navBtnCls}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
};

export const ActionButtons: React.FC<{
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
}> = ({ onView, onEdit, onDelete }) => (
  <div className="inline-flex items-center gap-1.5">
    <button
      type="button"
      onClick={onView}
      title="View"
      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-sky-50 text-[#2563EB] transition hover:bg-[#2563EB] hover:text-white"
    >
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    </button>
    <button
      type="button"
      onClick={onEdit}
      title="Edit"
      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-amber-50 text-[#D97706] transition hover:bg-[#D97706] hover:text-white"
    >
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    </button>
    <button
      type="button"
      onClick={onDelete}
      title="Delete"
      className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-rose-50 text-[#DC2626] transition hover:bg-[#DC2626] hover:text-white"
    >
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 6h18" />
        <path d="M8 6V4h8v2" />
        <path d="M19 6l-1 14H6L5 6" />
        <path d="M10 11v6M14 11v6" />
      </svg>
    </button>
  </div>
);
