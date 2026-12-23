import React, { useEffect, useRef, useState } from 'react';
import { LogOut } from 'lucide-react';

interface UserAvatarMenuProps {
  fullName?: string;
  email?: string;
  onSignOut: () => void;
}

/** Circular user initial avatar button that reveals a Sign Out menu on click. */
export const UserAvatarMenu: React.FC<UserAvatarMenuProps> = ({
  fullName,
  email,
  onSignOut,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const displayName = (fullName || email || 'User').trim();
  const initial = displayName.charAt(0).toUpperCase() || 'U';

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        title={displayName}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#063626] text-[14px] font-bold text-white shadow-sm ring-2 ring-transparent transition hover:bg-[#094833] hover:ring-emerald-200 active:scale-95"
      >
        {initial}
      </button>

      {open && (
        <div
          role="menu"
          className="animate-dropdown-open absolute right-0 top-[calc(100%+8px)] z-50 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.14)]"
        >
          <div className="border-b border-slate-100 px-3 py-2">
            <p className="truncate text-[13px] font-bold text-[#0F172A]">{displayName}</p>
            {email && email !== displayName && (
              <p className="truncate text-[11.5px] font-medium text-[#64748B]">{email}</p>
            )}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-semibold text-rose-700 transition hover:bg-rose-50"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      )}
    </div>
  );
};
