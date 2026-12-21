import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

export interface AnimatedSelectOption {
  value: string;
  label: string;
}

interface AnimatedSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: Array<string | AnimatedSelectOption>;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  textStyle?: React.CSSProperties;
  menuWidth?: number | string;
}

const normalize = (o: string | AnimatedSelectOption): AnimatedSelectOption =>
  typeof o === 'string' ? { value: o, label: o } : o;

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
}

export const AnimatedSelect: React.FC<AnimatedSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select...',
  className,
  style,
  textStyle,
  menuWidth,
}) => {
  const [open, setOpen] = useState(false);
  const [dropUp, setDropUp] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition>({ left: 0, width: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const normalized = options.map(normalize);
  const current = normalized.find((o) => o.value === value);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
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

  const handleToggle = () => {
    if (!open) updatePosition();
    setOpen((p) => !p);
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%', height: '100%' }}>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        className={className}
        style={style}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span style={{ flex: 1, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', ...textStyle }}>
          {current ? current.label : placeholder}
        </span>
        <ChevronDown
          className="shrink-0 transition-transform"
          style={{
            transform: open ? 'rotate(180deg)' : 'rotate(0deg)',
            transitionDuration: '340ms',
            transitionTimingFunction: 'ease',
          }}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            className={`animate-dropdown-open z-[99999] max-h-60 overflow-y-auto rounded-[10px] bg-white p-1 ${
              dropUp ? 'bottom-full mb-1.5 origin-bottom' : 'top-full mt-1.5 origin-top'
            }`}
            style={{
              position: 'fixed',
              top: menuPos.top,
              bottom: menuPos.bottom,
              left: menuPos.left,
              width: menuPos.width,
              minWidth: menuWidth,
              zIndex: 99999,
              border: '1px solid #CBD5E1',
              boxShadow: '0 12px 28px rgba(15, 23, 42, 0.16)',
              transformOrigin: dropUp ? 'bottom center' : 'top center',
            }}
          >
            {normalized.map((o) => {
              const isSel = o.value === value;
              return (
                <button
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  key={o.value}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors"
                  style={{
                    backgroundColor: isSel ? '#ECFDF5' : 'transparent',
                    color: isSel ? '#0A3C2D' : '#1E293B',
                    fontWeight: isSel ? 700 : 500,
                  }}
                  onMouseEnter={(e) => {
                    if (!isSel) e.currentTarget.style.backgroundColor = '#F8FAFC';
                  }}
                  onMouseLeave={(e) => {
                    if (!isSel) e.currentTarget.style.backgroundColor = 'transparent';
                  }}
                >
                  <span className="truncate">{o.label}</span>
                  {isSel && <Check className="h-3.5 w-3.5 shrink-0 text-[#0A3C2D]" />}
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
};

export default AnimatedSelect;
