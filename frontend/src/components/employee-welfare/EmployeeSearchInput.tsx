import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { EsgRecord } from '../../shared/types/esg';

interface EmployeeSearchInputProps {
  value: string;
  employees: EsgRecord[];
  placeholder?: string;
  disabled?: boolean;
  onTextChange: (text: string) => void;
  onSelectEmployee: (employee: EsgRecord) => void;
}

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
}

const employeeNameOf = (emp: EsgRecord): string =>
  String(emp.fullName || emp.employeeName || '').trim();

export const EmployeeSearchInput: React.FC<EmployeeSearchInputProps> = ({
  value,
  employees,
  placeholder,
  disabled,
  onTextChange,
  onSelectEmployee,
}) => {
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition>({ left: 0, width: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const directory = useMemo(() => {
    const seen = new Set<string>();
    const out: EsgRecord[] = [];
    employees.forEach((emp) => {
      if (emp.welfareRecordId || emp.welfareCategory) return;
      const name = employeeNameOf(emp);
      const id = String(emp.employeeId || '').trim();
      if (!name && !id) return;
      const key = `${name.toLowerCase()}|${id.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(emp);
    });
    return out;
  }, [employees]);

  const matches = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (!query) return directory;
    return directory.filter((emp) => {
      const name = employeeNameOf(emp).toLowerCase();
      const id = String(emp.employeeId || '').trim().toLowerCase();
      return name.includes(query) || id.includes(query);
    });
  }, [directory, value]);

  const updatePosition = useCallback(() => {
    const input = inputRef.current;
    if (!input) return;
    const rect = input.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const shouldDropUp = spaceBelow < 220;
    setDropUp(shouldDropUp);
    setMenuPos(
      shouldDropUp
        ? { bottom: window.innerHeight - rect.top + 6, left: rect.left, width: rect.width }
        : { top: rect.bottom + 6, left: rect.left, width: rect.width }
    );
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      const inWrap = wrapRef.current ? wrapRef.current.contains(target) : false;
      const inMenu = menuRef.current ? menuRef.current.contains(target) : false;
      if (!inWrap && !inMenu) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, updatePosition]);

  const handleSelect = (emp: EsgRecord) => {
    onTextChange(employeeNameOf(emp));
    onSelectEmployee(emp);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative" style={{ width: '100%' }}>
      <input
        ref={inputRef}
        type="text"
        value={value}
        disabled={disabled}
        placeholder={placeholder || 'Search by employee name or ID...'}
        aria-label="Select Employee"
        autoComplete="off"
        onFocus={() => {
          updatePosition();
          setOpen(true);
        }}
        onChange={(e) => {
          onTextChange(e.target.value);
          updatePosition();
          setOpen(true);
        }}
        className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] disabled:bg-white disabled:text-slate-500"
      />
      {open &&
        !disabled &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label="Employee suggestions"
            className={`animate-dropdown-open z-[99999] max-h-60 overflow-y-auto rounded-[10px] p-1 ${
              dropUp ? 'bottom-full mb-1.5 origin-bottom' : 'top-full mt-1.5 origin-top'
            }`}
            style={{
              position: 'fixed',
              top: menuPos.top,
              bottom: menuPos.bottom,
              left: menuPos.left,
              width: menuPos.width,
              minWidth: menuPos.width,
              zIndex: 99999,
              border: '1px solid #CBD5E1',
              borderRadius: 10,
              background: '#FFFFFF',
              boxShadow: '0 12px 28px rgba(15, 23, 42, 0.16)',
              transformOrigin: dropUp ? 'bottom center' : 'top center',
            }}
          >
            {matches.length === 0 ? (
              <div className="px-3 py-2.5 text-[12.5px] text-slate-500">
                No matching employee found in Employee Details
              </div>
            ) : (
              matches.map((emp) => {
                const name = employeeNameOf(emp) || '—';
                const id = String(emp.employeeId || '').trim();
                return (
                  <button
                    key={`${emp.id}-${id}-${name}`}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onClick={() => handleSelect(emp)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-[#ECFDF5]"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8F8EF] text-[12px] font-bold text-[#0A3C2D]">
                      {name.charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 truncate text-[13px]">
                      <span className="font-bold text-slate-900">{name}</span>
                      {id ? <span className="text-slate-500"> — {id}</span> : null}
                    </span>
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>
  );
};

export default EmployeeSearchInput;
