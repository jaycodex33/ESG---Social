import React from 'react';
import { getStatusBadgeClass } from '../../utils/tableHelpers';

interface StatusBadgeProps {
  value: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ value }) => {
  if (!value || value === '—') return <span className="text-slate-400">—</span>;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClass(
        value
      )}`}
    >
      {value}
    </span>
  );
};
