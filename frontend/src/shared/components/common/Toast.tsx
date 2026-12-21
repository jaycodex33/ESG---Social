import React from 'react';
import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export const Toast: React.FC<ToastProps> = ({ message }) => {
  if (!message) return null;
  return (
    <div className="animate-fade-slide-up fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-semibold text-[#0A3C2D] shadow-card-md">
      <CheckCircle2 className="h-4 w-4 text-[#0A3C2D]" />
      <span>{message}</span>
    </div>
  );
};
