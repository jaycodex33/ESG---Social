import React from 'react';

interface EmptyTableStateProps {
  label?: string;
}

/**
 * Clean, centered "No data" empty-state (Ant Design style) rendered inside a
 * full-width table cell whenever a module/submodule table has 0 rows.
 */
export const EmptyTableState: React.FC<EmptyTableStateProps> = ({ label = 'No data' }) => {
  return (
    <div
      className="empty-table-state flex w-full flex-col items-center justify-center"
      style={{ background: '#FFFFFF' }}
    >
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        {/* Inbox tray */}
        <path
          d="M12 26 L20 40 H44 L52 26"
          stroke="#E2E8F0"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10 40 C10 38.9 10.9 38 12 38 H22 L24 42 H40 L42 38 H52 C53.1 38 54 38.9 54 40 V50 C54 51.1 53.1 52 52 52 H12 C10.9 52 10 51.1 10 50 Z"
          fill="#F1F5F9"
          stroke="#CBD5E1"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Document sheet */}
        <rect x="22" y="12" width="20" height="26" rx="3" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2.5" />
        <line x1="26.5" y1="20" x2="37.5" y2="20" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="26.5" y1="26" x2="37.5" y2="26" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="26.5" y1="32" x2="33" y2="32" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />
        {/* Three-dot speech bubble */}
        <circle cx="48" cy="14" r="8" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
        <circle cx="45" cy="14" r="1.1" fill="#CBD5E1" />
        <circle cx="48" cy="14" r="1.1" fill="#CBD5E1" />
        <circle cx="51" cy="14" r="1.1" fill="#CBD5E1" />
      </svg>
      <span style={{ marginTop: 10, color: '#94A3B8', fontSize: 13, fontWeight: 400 }}>{label}</span>
    </div>
  );
};

export default EmptyTableState;