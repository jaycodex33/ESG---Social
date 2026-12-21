import React, { useState, useRef, useEffect } from 'react';
import { Plus, ChevronDown, Layers, FileSpreadsheet } from 'lucide-react';
import { ModuleConfig, SubModuleTag, EsgRecord } from '../../types/esg';
import { MODULE_ICONS, SUBMODULE_ICONS } from '../../constants/moduleIcons';
import { buildModuleCsvColumns } from '../../utils/csvExport';
import { exportToSustain360Excel } from '../../utils/styledExcelExport';

/** BBO home-page report naming: `SUSTAIN_360_<Name>_Report` (banner/sheet/file). */
const stripSubNumbering = (label: string): string => label.replace(/^\d+\.\d+\s*/, '');

interface SubModuleBarProps {
  config: ModuleConfig;
  activeSubFilter: string | null;
  onToggleFilter: (code: string) => void;
  onOpenAddPopup: (sub: SubModuleTag) => void;
  records?: EsgRecord[];
}

export const SubModuleBar: React.FC<SubModuleBarProps> = ({
  config,
  activeSubFilter,
  onToggleFilter,
  onOpenAddPopup,
  records = [],
}) => {
  const [isAddMenuOpen, setIsAddMenuOpen] = useState(false);
  const addMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setIsAddMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeSub = activeSubFilter
    ? config.subModules.find((s) => s.code === activeSubFilter) || null
    : null;
  const activeSubLabel = activeSub ? activeSub.label.replace(/^\d+\.\d+\s*/, '') : null;
  const BannerIcon = activeSub
    ? SUBMODULE_ICONS[activeSub.iconKey] || MODULE_ICONS[config.id]
    : MODULE_ICONS[config.id];

  const orderedRows = activeSubFilter
    ? records.filter((r) => r.subModuleCode === activeSubFilter)
    : records;

  const handleExportExcel = async () => {
    const activeSubMeta = activeSubFilter
      ? config.subModules.find((s) => s.code === activeSubFilter) || null
      : null;
    const cols = activeSubMeta
      ? config.fields
          .filter((f) => f.section === activeSubMeta.section)
          .filter((f) => f.type !== 'textarea' && f.type !== 'file' && f.type !== 'image')
          .slice(0, 6)
          .map((f) => ({
            header: f.label.replace(/\s*\(Auto\)/gi, ''),
            accessor: (r: EsgRecord) => {
              const val = r[f.key];
              if (val === undefined || val === null || val === '') return '—';
              return f.unit && !String(val).includes(f.unit) ? `${val} ${f.unit}` : String(val);
            },
          }))
      : buildModuleCsvColumns(config);
    const reportName = activeSubMeta ? stripSubNumbering(activeSubMeta.label) : config.name;
    await exportToSustain360Excel(
      reportName,
      reportName,
      cols,
      orderedRows.map((r) => cols.map((c) => String(c.accessor(r) ?? '')))
    );
  };

const supportsAllToggle =
    config.id !== 'employeeWelfare' &&
    config.id !== 'safety' &&
    config.id !== 'sustainability';

  // Employee Welfare specific Add button (no submodules)
  const showWelfareAddButton = config.id === 'employeeWelfare';

  // Safety module (BBO, Near Miss, Incident Report) hides the Export CSV / Export PDF actions
  const hideExportActions = config.id === 'safety';

  return (
    <section
      className="flex w-full flex-wrap items-center justify-between gap-3 text-white"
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
          <BannerIcon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="truncate text-[16.5px] font-bold tracking-tight text-white">
            {activeSubLabel || config.name}
          </h3>
          <p className="truncate text-[12.5px]" style={{ color: '#CBD5E1' }}>
            {config.subtitle}
          </p>
        </div>
      </div>

      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
        {activeSub && supportsAllToggle && (
          <button
            type="button"
            onClick={() => onToggleFilter(activeSub.code)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-[14px] text-[13px] font-semibold text-white transition hover:bg-white/20 active:scale-[0.98] transition-transform duration-150"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>All {config.shortName}</span>
          </button>
        )}

        {!hideExportActions && (
          <button
            type="button"
            onClick={() => void handleExportExcel().catch(() => undefined)}
            title="Download styled Excel report"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-[14px] text-[13px] font-semibold text-[#063626] transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
        )}

        {activeSub ? (
          <button
            type="button"
            id="add-active-submodule-btn"
            onClick={() => onOpenAddPopup(activeSub)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-white px-[14px] text-[13px] font-semibold text-[#063626] transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
            style={{ borderColor: '#E2E8F0' }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New {activeSubLabel}</span>
          </button>
        ) : showWelfareAddButton ? (
          <button
            type="button"
            id="add-welfare-btn"
            onClick={() => onOpenAddPopup({ code: 'WEL', label: 'Employee Welfare', section: 'Employee Welfare', iconKey: 'heart' } as SubModuleTag)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-white px-[14px] text-[13px] font-semibold text-[#063626] transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
            style={{ borderColor: '#E2E8F0' }}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Create Welfare Record</span>
          </button>
        ) : (
          <div className="relative" ref={addMenuRef}>
            <button
              type="button"
              id="add-data-btn"
              onClick={() => setIsAddMenuOpen((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-white px-[14px] text-[13px] font-semibold text-[#063626] transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
              style={{ borderColor: '#E2E8F0' }}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  isAddMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {isAddMenuOpen && (
              <div className="animate-dropdown-open absolute right-0 top-full z-40 mt-1.5 w-56 origin-top-right overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 text-slate-900 shadow-card-md">
                <div className="space-y-0.5">
                  {config.subModules.map((sub) => {
                    const SubIcon = SUBMODULE_ICONS[sub.iconKey] || Plus;
                    const displayLabel = sub.label.replace(/^\d+\.\d+\s*/, '');
                    return (
                      <button
                        key={sub.code}
                        type="button"
                        onClick={() => {
                          setIsAddMenuOpen(false);
                          onOpenAddPopup(sub);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-slate-800 transition hover:bg-[#ECFDF5] hover:text-[#0A3C2D]"
                      >
                        <span className="flex items-center gap-2">
                          <SubIcon className="h-3.5 w-3.5 shrink-0 text-[#0A3C2D]" />
                          <span>{displayLabel}</span>
                        </span>
                        <Plus className="h-3 w-3 shrink-0 text-[#0A3C2D]" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
