import React, { ReactNode } from 'react';
import { AlertCircle, Loader2, Save, Sparkles, X } from 'lucide-react';
import { FieldDefinition } from '../../types/esg';
import { AnimatedSelect } from '../common/AnimatedSelect';

/** 420ms smooth spring-in modal animation used by every Employee Details / Welfare form. */
const MODAL_ANIMATION = 'fadeSlideUp 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards';

interface SpaciousFormModalProps {
  isOpen: boolean;
  moduleName: string;
  sectionTitle: string;
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  isEditing: boolean;
  isViewMode: boolean;
  errorMsg?: string | null;
  isSubmitting?: boolean;
  accentColor?: string;
  wide?: boolean;
  widthClass?: string;
  children: ReactNode;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

/**
 * Standardized form modal shell (shared by every Add/Edit form):
 * Deep Forest Green `#063626` header bar, soft sage `#F3F8F5` section card,
 * crisp white bordered inputs, and a sticky footer with a smooth save loader.
 */
export const SpaciousFormModal: React.FC<SpaciousFormModalProps> = ({
  isOpen,
  sectionTitle,
  title,
  subtitle,
  icon: Icon,
  isEditing,
  isViewMode,
  errorMsg,
  isSubmitting,
  children,
  onSubmit,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(3px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="spacious-modal-title"
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden bg-white"
        style={{
          border: '1px solid #CBD5E1',
          borderRadius: 16,
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.18), 0 4px 16px rgba(15, 23, 42, 0.08)',
          animation: MODAL_ANIMATION,
        }}
      >
        {/* Deep Forest Green header bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 bg-[#063626] px-6 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center text-white"
              style={{
                background: 'rgba(255, 255, 255, 0.14)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: 10,
              }}
            >
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2
                id="spacious-modal-title"
                className="truncate text-[16.5px] font-bold leading-tight text-white"
              >
                {title}
              </h2>
              {subtitle && (
                <p className="truncate text-[12px] text-[#CBD5E1]">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[rgba(255,255,255,0.12)] text-white transition hover:bg-[rgba(255,255,255,0.22)]"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto bg-white px-6 py-5">
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-4 py-3 text-[13px] font-medium text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {isViewMode && (
              <div className="flex items-center gap-2 rounded-xl bg-sky-50 px-4 py-3 text-[13px] font-medium text-sky-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Read-only view — use Edit from the table to make changes.</span>
              </div>
            )}

            <div className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <div className="mb-4 flex items-center gap-2">
                <span
                  className="inline-block shrink-0 bg-[#063626]"
                  style={{ width: 3, height: 14, borderRadius: 2 }}
                />
                <Icon className="h-3.5 w-3.5 shrink-0 text-[#063626]" />
                <span
                  className="text-[11px] font-bold uppercase text-[#063626]"
                  style={{ letterSpacing: '0.05em' }}
                >
                  {sectionTitle}
                </span>
              </div>
              {children}
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#E2E8F0] bg-white px-6 py-[14px]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#CBD5E1] bg-white px-[18px] py-[9px] text-[13px] font-semibold text-[#334155] transition hover:bg-slate-50"
            >
              {isViewMode ? 'Close' : 'Cancel'}
            </button>
            {!isViewMode && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#063626] px-5 py-[9px] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0A3C2D] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {isSubmitting ? 'Saving...' : isEditing ? 'Update' : 'Save'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------------- */
/* Form field primitives (spacious modal)                                     */
/* ------------------------------------------------------------------------- */

const inputCls =
  'h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] disabled:bg-white disabled:text-slate-500';

export interface FormFieldShellProps {
  field: FieldDefinition;
  isAutoId?: boolean;
  children: ReactNode;
  wide?: boolean;
}

export const FormFieldShell: React.FC<FormFieldShellProps> = ({
  field,
  isAutoId,
  children,
  wide,
}) => (
  <div className={wide ? 'sm:col-span-2' : undefined}>
    <div className="mb-2 flex items-center justify-between gap-2">
      <label className="text-[13px] font-semibold text-[#334155]">
        {field.label}
        {field.required && <span className="ml-0.5 text-[#EF4444]">*</span>}
      </label>
      {isAutoId && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide text-[#1D4ED8]">
          <Sparkles className="h-2.5 w-2.5" /> Auto-ID
        </span>
      )}
    </div>
    {children}
    {field.hint && !isAutoId ? (
      <p className="mt-1.5 text-[12px] text-slate-500">{field.hint}</p>
    ) : null}
  </div>
);

interface FieldControlProps {
  field: FieldDefinition;
  value: string;
  displayValue?: string;
  disabled: boolean;
  onChange: (next: string) => void;
}

export const FieldControl: React.FC<FieldControlProps> = ({
  field,
  value,
  displayValue,
  disabled,
  onChange,
}) => {
  const shown = displayValue !== undefined ? displayValue : value;

  if (field.type === 'select') {
    return (
      <AnimatedSelect
        value={value}
        onChange={disabled ? () => undefined : onChange}
        options={field.options || []}
        placeholder="Select..."
        className={`flex h-[42px] w-full items-center gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] outline-none transition ${disabled ? 'pointer-events-none bg-white text-slate-500' : 'text-slate-900 focus-within:border-[#063626] focus-within:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]'
          }`}
      />
    );
  }

  const inputType =
    field.type === 'email'
      ? 'email'
      : field.type === 'date'
        ? 'date'
        : field.type === 'number'
          ? 'number'
          : field.type === 'time'
            ? 'time'
            : 'text';

  return (
    <input
      type={inputType}
      step={field.step || 'any'}
      value={shown}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.placeholder || ''}
      className={inputCls}
    />
  );
};
