import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

interface DateTimePickerFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

interface Sel {
  y: number;
  m: number; // 0-11
  d: number;
  hh: number;
  mm: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

const toSel = (value: string): Sel | null => {
  if (!value) return null;
  const norm = value.replace(' ', 'T');
  const dt = new Date(norm);
  if (Number.isNaN(dt.getTime())) return null;
  return { y: dt.getFullYear(), m: dt.getMonth(), d: dt.getDate(), hh: dt.getHours(), mm: dt.getMinutes() };
};

const fromSel = (s: Sel): string => `${s.y}-${pad(s.m + 1)}-${pad(s.d)}T${pad(s.hh)}:${pad(s.mm)}`;
const display = (s: Sel): string => `${s.y}-${pad(s.m + 1)}-${pad(s.d)} ${pad(s.hh)}:${pad(s.mm)}`;

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const DateTimePickerField: React.FC<DateTimePickerFieldProps> = ({ value, onChange, placeholder }) => {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Sel>(() => toSel(value) || (() => { const n = new Date(); return { y: n.getFullYear(), m: n.getMonth(), d: n.getDate(), hh: n.getHours(), mm: n.getMinutes() }; })());
  const [view, setView] = useState<{ y: number; m: number }>(() => { const s = toSel(value) || sel; return { y: s.y, m: s.m }; });
  const wrapRef = useRef<HTMLDivElement>(null);
  const hourColRef = useRef<HTMLDivElement>(null);
  const minColRef = useRef<HTMLDivElement>(null);

  const parsed = useMemo(() => toSel(value), [value]);
  const shown = parsed ? display(parsed) : '';

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    if (open) {
      const s = toSel(value) || sel;
      setSel(s);
      setView({ y: s.y, m: s.m });
      requestAnimationFrame(() => {
        if (hourColRef.current) hourColRef.current.scrollTop = Math.max(0, s.hh * 34 - 68);
        if (minColRef.current) minColRef.current.scrollTop = Math.max(0, s.mm * 34 - 68);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const openPicker = () => setOpen(true);
  const clear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setOpen(false);
  };

  const setNow = () => {
    const n = new Date();
    const s: Sel = { y: n.getFullYear(), m: n.getMonth(), d: n.getDate(), hh: n.getHours(), mm: n.getMinutes() };
    setSel(s);
    setView({ y: s.y, m: s.m });
  };

  const confirm = () => {
    onChange(fromSel(sel));
    setOpen(false);
  };

  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const daysInMonth = new Date(view.y, view.m + 1, 0).getDate();
  const firstWeekday = new Date(view.y, view.m, 1).getDay();
  const cells: Array<number | null> = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const changeMonth = (delta: number) => {
    const nm = view.m + delta;
    const ny = view.y + Math.floor(nm / 12);
    const normM = ((nm % 12) + 12) % 12;
    setView({ y: ny, m: normM });
  };
  const changeYear = (delta: number) => setView((v) => ({ ...v, y: v.y + delta }));

  const selectDay = (d: number) => {
    const cellDate = new Date(view.y, view.m, d);
    if (cellDate > todayStart) return;
    setSel((s) => ({ ...s, y: view.y, m: view.m, d }));
  };

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = Array.from({ length: 60 }, (_, i) => i);

  const popStyle: React.CSSProperties = {
    position: 'absolute',
    top: 'calc(100% + 6px)',
    left: 0,
    zIndex: 60,
    background: '#FFFFFF',
    border: '1px solid #E2E8F0',
    borderRadius: 10,
    boxShadow: '0 10px 25px rgba(0,0,0,0.12)',
    width: 360,
    overflow: 'hidden',
    transformOrigin: 'top left',
    animation: 'dtpPop 360ms cubic-bezier(0.22, 1, 0.36, 1)',
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <style>{`@keyframes dtpPop{from{opacity:0;transform:translateY(-6px) scale(0.98)}to{opacity:1;transform:translateY(0) scale(1)}}.dtp-scroll{scrollbar-width:thin;scrollbar-color:#CBD5E1 transparent}.dtp-scroll::-webkit-scrollbar{width:6px}.dtp-scroll::-webkit-scrollbar-thumb{background:#CBD5E1;border-radius:3px}.dtp-scroll::-webkit-scrollbar-track{background:transparent}`}</style>
      <div
        onClick={openPicker}
        className="flex h-[42px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13px] outline-none transition"
        style={{ borderColor: open ? '#063626' : '#CBD5E1', boxShadow: open ? '0 0 0 3px rgba(6, 54, 38, 0.12)' : 'none', color: '#1E293B' }}
      >
        <span className={shown ? 'text-slate-800' : 'text-slate-400'}>{shown || placeholder || 'Select date & time...'}</span>
        <span className="flex items-center gap-1.5">
          {value && (
            <button type="button" onClick={clear} aria-label="Clear" className="text-slate-400 hover:text-slate-600">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <Calendar className="h-4 w-4 text-slate-500" />
        </span>
      </div>

      {open && (
        <div style={popStyle}>
          <div style={{ display: 'flex' }}>
            {/* Calendar panel */}
            <div style={{ width: 220, height: 256, boxSizing: 'border-box', overflowY: 'auto', padding: 10, borderRight: '1px solid #E2E8F0' }}>
              <div className="mb-2 flex items-center justify-between">
                <button type="button" onClick={() => changeYear(-1)} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Prev year"><ChevronsLeft className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => changeMonth(-1)} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Prev month"><ChevronLeft className="h-3.5 w-3.5" /></button>
                <span className="text-xs font-bold text-slate-800">{MONTHS[view.m]} {view.y}</span>
                <button type="button" onClick={() => changeMonth(1)} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Next month"><ChevronRight className="h-3.5 w-3.5" /></button>
                <button type="button" onClick={() => changeYear(1)} className="rounded p-1 text-slate-500 hover:bg-slate-100" aria-label="Next year"><ChevronsRight className="h-3.5 w-3.5" /></button>
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-1 text-center text-[10px] font-semibold text-slate-400">{w}</div>
                ))}
                {cells.map((d, i) => {
                  if (d === null) return <div key={`e${i}`} />;
                  const cellDate = new Date(view.y, view.m, d);
                  const isFuture = cellDate > todayStart;
                  const isSel = sel.y === view.y && sel.m === view.m && sel.d === d;
                  return (
                    <button
                      type="button"
                      key={d}
                      onClick={() => selectDay(d)}
                      disabled={isFuture}
                      className="flex h-7 items-center justify-center rounded-md text-[14px] transition"
                      style={{
                        backgroundColor: isSel ? '#063626' : (isFuture ? '#F1F5F9' : 'transparent'),
                        color: isSel ? '#FFFFFF' : (isFuture ? '#94A3B8' : '#1E293B'),
                        fontWeight: isSel ? 700 : 500,
                        cursor: isFuture ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time panel */}
            <div style={{ width: 140, height: 256, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
              <div className="border-b px-3 py-2 text-center text-xs font-bold text-slate-800" style={{ borderColor: '#E2E8F0' }}>
                {pad(sel.hh)}:{pad(sel.mm)}
              </div>
              <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
                <div ref={hourColRef} className="dtp-scroll" style={{ width: '50%', overflowY: 'auto', padding: '4px 0' }}>
                  {hours.map((h) => (
                    <button
                      type="button"
                      key={h}
                      onClick={() => setSel((s) => ({ ...s, hh: h }))}
                      className="mx-auto mb-0.5 flex h-8 w-10 items-center justify-center rounded-md text-[14px]"
                      style={{ backgroundColor: sel.hh === h ? '#64748B' : 'transparent', color: sel.hh === h ? '#FFFFFF' : '#1E293B', fontWeight: sel.hh === h ? 700 : 500 }}
                    >
                      {pad(h)}
                    </button>
                  ))}
                </div>
                <div ref={minColRef} className="dtp-scroll" style={{ width: '50%', overflowY: 'auto', padding: '4px 0' }}>
                  {minutes.map((m) => (
                    <button
                      type="button"
                      key={m}
                      onClick={() => setSel((s) => ({ ...s, mm: m }))}
                      className="mx-auto mb-0.5 flex h-8 w-10 items-center justify-center rounded-md text-[14px]"
                      style={{ backgroundColor: sel.mm === m ? '#6B7B75' : 'transparent', color: sel.mm === m ? '#FFFFFF' : '#1E293B', fontWeight: sel.mm === m ? 700 : 500 }}
                    >
                      {pad(m)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t px-3 py-2" style={{ borderColor: '#E2E8F0' }}>
            <button type="button" onClick={setNow} className="text-xs font-semibold" style={{ color: '#2563EB' }}>Now</button>
            <button type="button" onClick={confirm} className="rounded-md px-3.5 py-1 text-xs font-bold text-white" style={{ backgroundColor: '#063626' }}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DateTimePickerField;