import React, { useState } from 'react';
import { ArrowLeft, Download, FileDown, FileSpreadsheet, Plus, QrCode, RefreshCw } from 'lucide-react';

interface ModuleBannerProps {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  addLabel?: string;
  onAdd?: () => void;
  onRefresh?: () => void;
  onExportCsv?: () => void;
  onExportExcel?: () => void;
  onExportPdf?: () => void;
  onGenerateQr?: () => void;
  generateQrLabel?: string;
  backLabel?: string;
  onBack?: () => void;
}

const bannerBtnCls =
  'inline-flex h-9 items-center gap-1.5 rounded-lg px-[14px] text-[13px] font-semibold shadow-sm transition active:scale-[0.98] transition-transform duration-150';

/** Deep Forest Green page banner — identical on every sidebar module page. */
export const ModuleBanner: React.FC<ModuleBannerProps> = ({
  title,
  subtitle,
  icon: Icon,
  addLabel,
  onAdd,
  onRefresh,
  onExportCsv,
  onExportExcel,
  onExportPdf,
  onGenerateQr,
  generateQrLabel = 'Generate QR',
  backLabel,
  onBack,
}) => (
  <section
    className="flex w-full flex-wrap items-center justify-between gap-4 text-white"
    style={{
      backgroundColor: '#063626',
      borderRadius: 12,
      padding: '16px 20px',
      boxShadow: '0 4px 12px rgba(6, 54, 38, 0.14)',
    }}
  >
    <div className="flex min-w-0 items-center gap-3.5">
      <div
        className="flex h-10 w-10 shrink-0 items-center justify-center text-white"
        style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 8 }}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <h2 className="truncate text-[16.5px] font-bold tracking-tight text-white">{title}</h2>
        <p className="mt-0.5 truncate text-[12.5px]" style={{ color: '#CBD5E1' }}>
          {subtitle}
        </p>
      </div>
    </div>

    {(onRefresh || onExportCsv || onExportExcel || onExportPdf || onGenerateQr || onBack || onAdd) && (
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            title="Refresh list"
            aria-label="Refresh list"
            className="flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:bg-white/20 active:scale-[0.98] transition-transform duration-150"
            style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}
        {onExportCsv && (
          <button
            type="button"
            onClick={onExportCsv}
            title="Export records to CSV spreadsheet"
            className={`${bannerBtnCls} border border-[#E2E8F0] bg-white text-[#063626] hover:bg-emerald-50`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        )}
        {onExportExcel && (
          <button
            type="button"
            onClick={onExportExcel}
            title="Download styled Excel report"
            className={`${bannerBtnCls} border border-[#E2E8F0] bg-white text-[#063626] hover:bg-emerald-50`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
        )}
        {onExportPdf && (
          <button
            type="button"
            onClick={onExportPdf}
            title="Download visible records as PDF file"
            className={`${bannerBtnCls} border border-[#E2E8F0] bg-white text-[#063626] hover:bg-emerald-50`}
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
        )}
        {onGenerateQr && (
          <button
            type="button"
            onClick={onGenerateQr}
            title="Generate mobile submission QR code"
            className={`${bannerBtnCls} border border-white/25 bg-white/10 text-white hover:bg-white/20`}
          >
            <QrCode className="h-4 w-4" />
            <span>{generateQrLabel}</span>
          </button>
        )}
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className={`${bannerBtnCls} border border-white/25 bg-white/10 text-white hover:bg-white/20`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel || 'Back'}</span>
          </button>
        )}
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className={`${bannerBtnCls} border border-[#E2E8F0] bg-white text-[#063626] hover:bg-emerald-50`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{addLabel}</span>
          </button>
        )}
      </div>
    )}
  </section>
);

export interface KpiCardConfig {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  bg: string;
  color: string;
}

/** Single row of left-icon KPI cards — first card highlighted, no right icons / progress dots. */
export const KpiCardRow: React.FC<{
  cards: KpiCardConfig[];
  activeIndex?: number;
  onSelect?: (index: number) => void;
}> = ({ cards, activeIndex, onSelect }) => {
  const [internalActive, setInternalActive] = useState(0);
  const active = activeIndex ?? internalActive;
  return (
    <section
      aria-label="Summary KPIs"
      className="grid w-full"
      style={{
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 12,
        margin: '0 0 12px',
      }}
    >
      {cards.map((card, idx) => {
        const Icon = card.icon;
        const isPrimary = idx === active;
        return (
          <button
            key={card.label}
            type="button"
            aria-pressed={isPrimary}
            title={`Click to filter by ${card.label}`}
            onClick={() => {
              setInternalActive(idx);
              onSelect?.(idx);
            }}
            className={`flex cursor-pointer items-center text-left transition-all duration-200 active:scale-[0.98] ${
              isPrimary
                ? 'border-[1.5px] border-[#063626] bg-[#EDF7F1]'
                : 'border border-[#E2E8F0] bg-white hover:border-[#063626]/40 hover:bg-[#F8FAFC]'
            }`}
            style={{
              minHeight: 74,
              padding: '14px 18px',
              borderRadius: 12,
              boxShadow: isPrimary ? '0 2px 8px rgba(6, 54, 38, 0.08)' : undefined,
              gap: 14,
            }}
          >
            <span
              className="flex shrink-0 items-center justify-center"
              style={
                isPrimary
                  ? {
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: '#063626',
                      color: '#FFFFFF',
                    }
                  : {
                      width: 38,
                      height: 38,
                      borderRadius: 10,
                      backgroundColor: '#F1F5F9',
                      color: '#063626',
                    }
              }
            >
              <Icon className="h-[18px] w-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[20px] font-extrabold leading-tight text-[#0F172A]">
                {card.value}
              </p>
              <p
                className="truncate text-[10.5px] font-bold uppercase text-[#475569]"
                style={{ letterSpacing: '0.05em' }}
              >
                {card.label}
              </p>
            </div>
          </button>
        );
      })}
    </section>
  );
};
