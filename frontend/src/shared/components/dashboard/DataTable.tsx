import React, { useEffect, useMemo, useState } from 'react';
import {
  Pencil,
  Trash2,
  Eye,
  Sparkles,
  Plus,
  FileCheck,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
} from 'lucide-react';
import { EsgRecord, FieldDefinition, ModuleConfig } from '../../types/esg';
import { SUBMODULE_ICONS } from '../../constants/moduleIcons';
import { deriveRowSummary } from '../../utils/tableHelpers';
import { StatusBadge } from '../common/StatusBadge';
import { EmptyTableState } from '../common/EmptyTableState';
import {
  RowActionMenu,
  SelectFilterPopover,
  TablePaginationFooter,
  TextFilterPopover,
  ThFilterButton,
  filterIconForLabel,
  useCloseHeaderFilter,
} from './RecordsToolbar';

interface DataTableProps {
  config: ModuleConfig;
  records: EsgRecord[];
  latestAddedId: string | null;
  activeSubFilter: string | null;
  statusFilterValue?: string;
  scopeFilterValue?: string;
  onStatusFilterChange?: (status: string) => void;
  onViewRecord: (record: EsgRecord) => void;
  onEditRecord: (record: EsgRecord) => void;
  onDeleteRecord: (id: string) => void;
}

export const DataTable: React.FC<DataTableProps> = ({
  config,
  records,
  latestAddedId,
  activeSubFilter,
  statusFilterValue = 'ALL',
  scopeFilterValue = 'ALL',
  onStatusFilterChange,
  onViewRecord,
  onEditRecord,
  onDeleteRecord,
}) => {
  const isEmployeeModule = config.id === 'employeeWelfare';
  const isSafetyModule = config.id === 'safety';
  const isGhgModule = (config.id as string) === 'ghg';
  const isWaterModule = (config.id as string) === 'water';
  const isWasteModule = (config.id as string) === 'waste';
  const isEnergyModule = (config.id as string) === 'energy';

  
  const dynamicSubMeta = useMemo(() => {
    if (!activeSubFilter || isEmployeeModule || isSafetyModule) {
      return null;
    }
    return config.subModules.find((s) => s.code === activeSubFilter) || null;
  }, [activeSubFilter, config.subModules, isEmployeeModule, isSafetyModule]);

  const dynamicColumns = useMemo(() => {
    if (!dynamicSubMeta) return null;
    const sectionFields = config.fields.filter((f) => f.section === dynamicSubMeta.section);
    const isStatusKey = (f: FieldDefinition) =>
      /(status|result|level)$/i.test(f.key) ||
      f.key === 'complianceStatus' ||
      f.key === 'qualityStatus' ||
      f.key === 'airQualityStatus' ||
      f.key === 'noiseStatus' ||
      f.key === 'soilQualityStatus';

    const fileField = sectionFields.find((f) => f.type === 'file' || f.type === 'image') || null;
    const statusField = sectionFields.find((f) => isStatusKey(f)) || null;
    const primaryFields = sectionFields
      .filter(
        (f) =>
          f.type !== 'textarea' &&
          f.type !== 'file' &&
          f.type !== 'image' &&
          f.key !== statusField?.key
      )
      .slice(0, 6);

    const fallbackFields =
      primaryFields.length > 0
        ? primaryFields
        : sectionFields.filter((f) => f.type !== 'file' && f.type !== 'image').slice(0, 5);

    return {
      fields: fallbackFields,
      statusField,
      fileField,
    };
  }, [dynamicSubMeta, config.fields]);

  const statusFilter = statusFilterValue;
  const scopeFilter = scopeFilterValue;

  const filtered = records.filter((rec) => {
    // 1. Sub-module isolation
    if (activeSubFilter && rec.subModuleCode && rec.subModuleCode !== activeSubFilter) {
      return false;
    }

    // 2. Scope filter for GHG module
    if (isGhgModule && scopeFilter !== 'ALL') {
      const recScope = String(rec.scope ?? '').trim();
      if (scopeFilter === 'SCOPE_1' && !recScope.includes('Scope 1')) return false;
      if (scopeFilter === 'SCOPE_2' && !recScope.includes('Scope 2')) return false;
      if (scopeFilter === 'SCOPE_3' && !recScope.includes('Scope 3')) return false;
      if (scopeFilter === 'ALL_EMISSIONS' && !recScope.includes('Scope')) return false;
    }

    // 2b. Scope filter for Water module
    if (isWaterModule && scopeFilter !== 'ALL') {
      if (scopeFilter === 'ALL_RECORDS') {
        // Show all records - no additional filtering needed
      } else if (scopeFilter === 'CONSUMPTION') {
        if (!rec.totalConsumption || Number(rec.totalConsumption) <= 0) return false;
      } else if (scopeFilter === 'RECYCLED') {
        if (!rec.recycledQuantity || Number(rec.recycledQuantity) <= 0) return false;
      } else if (scopeFilter === 'WASTEWATER') {
        if (!rec.wastewaterQuantity || Number(rec.wastewaterQuantity) <= 0) return false;
      } else if (scopeFilter === 'TREATMENT') {
        if (!rec.treatmentMethod || (rec.treatmentMethod !== 'STP' && rec.treatmentMethod !== 'ETP')) return false;
      }
    }

    // 2c. Scope filter for Waste module
    if (isWasteModule && scopeFilter !== 'ALL') {
      if (scopeFilter === 'ALL_RECORDS') {
        // Show all records - no additional filtering needed
      } else if (scopeFilter === 'GENERATED') {
        if (!rec.wasteGenerated || Number(rec.wasteGenerated) <= 0) return false;
      } else if (scopeFilter === 'RECYCLED') {
        if (!rec.recycledQuantity || Number(rec.recycledQuantity) <= 0) return false;
      } else if (scopeFilter === 'DISPOSED') {
        if (rec.disposalMethod === 'Recycling' || rec.disposalMethod === 'Reuse') return false;
        if (!rec.wasteGenerated || Number(rec.wasteGenerated) <= 0) return false;
      } else if (scopeFilter === 'HAZARDOUS') {
        if (rec.wasteCategory !== 'Hazardous') return false;
      }
    }

    // 2d. Scope filter for Energy module
    if (isEnergyModule && scopeFilter !== 'ALL') {
      if (scopeFilter === 'ALL_RECORDS') {
        // Show all records - no additional filtering needed
      } else if (scopeFilter === 'CONSUMPTION') {
        if (!rec.energyConsumption || Number(rec.energyConsumption) <= 0) return false;
      } else if (scopeFilter === 'RENEWABLE') {
        if (!rec.renewableQuantity || Number(rec.renewableQuantity) <= 0) return false;
      } else if (scopeFilter === 'NON_RENEWABLE') {
        if (!rec.nonRenewableQuantity || Number(rec.nonRenewableQuantity) <= 0) return false;
      } else if (scopeFilter === 'COST') {
        if (!rec.energyCost || Number(rec.energyCost) <= 0) return false;
      }
    }

    // 3. Status quick-filter (from clickable KPI cards)
    if (statusFilter !== 'ALL') {
      const statusVals = Object.entries(rec)
        .filter(
          ([k, v]) =>
            v !== undefined &&
            v !== null &&
            String(v).trim() !== '' &&
            /(status|result|level|compliance|working|segregation|quorum)/i.test(k)
        )
        .map(([, v]) => String(v).trim().toLowerCase());

      if (statusFilter === '__OPEN__' || statusFilter === '__CLOSED__') {
        const joined = statusVals.join(' ');
        const isOpen =
          statusVals.length > 0 &&
          (joined.includes('open') ||
            joined.includes('pending') ||
            joined.includes('progress') ||
            joined.includes('review') ||
            joined.includes('investigation') ||
            joined.includes('assessment') ||
            joined.includes('fail') ||
            joined.includes('overdue') ||
            joined.includes('expired') ||
            joined.includes('not working') ||
            joined.includes('non-compliant') ||
            joined.includes('critical') ||
            joined.includes('high') ||
            joined.includes('reported'));
        if (statusFilter === '__OPEN__' && !isOpen) return false;
        if (statusFilter === '__CLOSED__' && isOpen) return false;
      } else {
        if (!statusVals.includes(statusFilter.toLowerCase())) return false;
      }
    }

    return true;
  });

  const orderedRows = [...filtered].sort((a, b) => {
    if (a.id === latestAddedId) return 1;
    if (b.id === latestAddedId) return -1;
    return 0;
  });

  // Inline column-header filters (popovers inside the header row, no filter bar).
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [openColFilter, setOpenColFilter] = useState<string | null>(null);
  useCloseHeaderFilter(Boolean(openColFilter), () => setOpenColFilter(null));
  const toggleColFilter = (key: string) =>
    setOpenColFilter((prev) => (prev === key ? null : key));
  const applyColFilter = (key: string, value: string) => {
    setColFilters((prev) => ({ ...prev, [key]: value }));
    setOpenColFilter(null);
  };
  const applyColFilterLive = (key: string, value: string) =>
    setColFilters((prev) => ({ ...prev, [key]: value }));
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [colFilters, config.id, activeSubFilter, statusFilterValue, scopeFilterValue]);
  const visibleRows = useMemo(() => {
    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const resolveValue = (rec: EsgRecord, label: string): string => {
      if (label.startsWith('field:')) return String(rec[label.slice(6)] ?? '');
      const nl = normalize(label);
      const field = config.fields.find(
        (f) => normalize(f.label) === nl || normalize(f.key) === nl
      );
      if (field) return String(rec[field.key] ?? '');
      const recKey = Object.keys(rec).find((k) => normalize(k) === nl);
      if (recKey) return String(rec[recKey] ?? '');
      return Object.values(rec)
        .map((v) => String(v ?? ''))
        .join(' ');
    };
    return orderedRows.filter((rec) =>
      Object.entries(colFilters).every(
        ([label, q]) =>
          !q.trim() || resolveValue(rec, label).toLowerCase().includes(q.trim().toLowerCase())
      )
    );
  }, [orderedRows, colFilters, config.fields]);
  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = visibleRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const optionsForLabel = (label: string): string[] => {
    const nl = label.toLowerCase().replace(/[^a-z0-9]/g, '');
    const field = config.fields.find(
      (f) =>
        f.label.toLowerCase().replace(/[^a-z0-9]/g, '') === nl ||
        f.key.toLowerCase().replace(/[^a-z0-9]/g, '') === nl
    );
    if (field?.options && field.options.length > 0) return field.options;
    const vals = new Set<string>();
    orderedRows.forEach((r) => {
      const key = field?.key;
      const v = String((key ? r[key] : undefined) ?? '').trim();
      if (v) vals.add(v);
    });
    return Array.from(vals).slice(0, 15).sort();
  };

  // Export handlers moved to SubModuleBar
  // Export handlers moved to SubModuleBar

  return (
    <div className="records-table w-full overflow-hidden">
       {/* Active KPI status-filter chip (only rendered while a filter is active) */}
      {statusFilter !== 'ALL' && onStatusFilterChange && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] bg-white px-[18px] py-3">
          <button
            type="button"
            onClick={() => onStatusFilterChange('ALL')}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#ECFDF5] px-2.5 text-xs font-semibold text-[#063626] transition hover:bg-emerald-100"
          >
            <span>
              {statusFilter === '__OPEN__'
                ? 'Open / Pending'
                : statusFilter === '__CLOSED__'
                  ? 'Closed / Compliant'
                  : statusFilter}
            </span>
            <span className="text-[14px] font-bold">×</span>
          </button>
        </div>
      )}

{/* Table Rendering */}
      <div className="overflow-x-auto">
        {isEmployeeModule ? (
          /* Employee Welfare Table Columns */
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                <th className="whitespace-nowrap px-3.5 py-2.5 text-center">S.No</th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Welfare Record ID<ThFilterButton label="Welfare Record ID" active={Boolean(colFilters["Welfare Record ID"])} open={openColFilter === "Welfare Record ID"} onToggle={() => toggleColFilter("Welfare Record ID")}><TextFilterPopover value={colFilters["Welfare Record ID"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Welfare Record ID", v)} onApply={(v) => applyColFilter("Welfare Record ID", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Employee ID<ThFilterButton label="Employee ID" active={Boolean(colFilters["Employee ID"])} open={openColFilter === "Employee ID"} onToggle={() => toggleColFilter("Employee ID")}><TextFilterPopover value={colFilters["Employee ID"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Employee ID", v)} onApply={(v) => applyColFilter("Employee ID", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Employee Name<ThFilterButton label="Employee Name" active={Boolean(colFilters["Employee Name"])} open={openColFilter === "Employee Name"} onToggle={() => toggleColFilter("Employee Name")}><TextFilterPopover value={colFilters["Employee Name"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Employee Name", v)} onApply={(v) => applyColFilter("Employee Name", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Welfare Category<ThFilterButton label="Welfare Category" active={Boolean(colFilters["Welfare Category"])} open={openColFilter === "Welfare Category"} onToggle={() => toggleColFilter("Welfare Category")}><SelectFilterPopover options={optionsForLabel("Welfare Category")} value={colFilters["Welfare Category"] || ""} onApply={(v) => applyColFilter("Welfare Category", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Benefit Type<ThFilterButton label="Benefit Type" active={Boolean(colFilters["Benefit Type"])} open={openColFilter === "Benefit Type"} onToggle={() => toggleColFilter("Benefit Type")}><SelectFilterPopover options={optionsForLabel("Benefit Type")} value={colFilters["Benefit Type"] || ""} onApply={(v) => applyColFilter("Benefit Type", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5 text-right">Amount<ThFilterButton label="Amount" active={Boolean(colFilters["Amount"])} open={openColFilter === "Amount"} onToggle={() => toggleColFilter("Amount")}><TextFilterPopover value={colFilters["Amount"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Amount", v)} onApply={(v) => applyColFilter("Amount", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Start Date<ThFilterButton label="Start Date" active={Boolean(colFilters["Start Date"])} open={openColFilter === "Start Date"} onToggle={() => toggleColFilter("Start Date")}><TextFilterPopover type="date" value={colFilters["Start Date"] || ""} onLiveChange={(v) => applyColFilterLive("Start Date", v)} onApply={(v) => applyColFilter("Start Date", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">End Date<ThFilterButton label="End Date" active={Boolean(colFilters["End Date"])} open={openColFilter === "End Date"} onToggle={() => toggleColFilter("End Date")}><TextFilterPopover type="date" value={colFilters["End Date"] || ""} onLiveChange={(v) => applyColFilterLive("End Date", v)} onApply={(v) => applyColFilter("End Date", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Status<ThFilterButton label="Status" active={Boolean(colFilters["Status"])} open={openColFilter === "Status"} onToggle={() => toggleColFilter("Status")}><SelectFilterPopover options={optionsForLabel("Status")} value={colFilters["Status"] || ""} onApply={(v) => applyColFilter("Status", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, index) => {
                  const welfareRecordId = String(rec.welfareRecordId || rec.id || '—');
                  const employeeId = String(rec.employeeId || '—');
                  const employeeName = String(rec.employeeName || rec.fullName || '—');
                  const category = String(rec.welfareCategory || '—');
                  const benefitType = String(rec.benefitType || '—');
                  const amount = Number(rec.amount || rec.coverageAmount || 0);
                  const startDate = String(rec.startDate || rec.enrollmentDate || '—');
                  const endDate = String(rec.endDate || rec.validTillDate || '—');
                  const status = String(rec.benefitStatus || rec.status || 'Active');
                  const isRecent =
                    rec.id === latestAddedId ||
                    (latestAddedId === null && index === visibleRows.length - 1);

                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onViewRecord(rec)}
                      className={`cursor-pointer transition-colors duration-150 ${
                        isRecent
                          ? 'animate-row-highlight border-t-2 border-emerald-400 bg-[#ECFDF5] hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-[#F2FBF7]'
                      }`}
                    >
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-center font-semibold text-slate-500">
                        {(safePage - 1) * PAGE_SIZE + index + 1}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-[#0A3C2D]">
                        {welfareRecordId}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-700">
                        {employeeId}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E8F8EF] text-[13px] font-bold text-[#0A3C2D]">
                            {employeeName.charAt(0).toUpperCase()}
                          </div>
                          <span>{employeeName}</span>
                          {isRecent && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-[#0A3C2D] px-1.5 py-0.5 text-[12px] font-bold uppercase text-white">
                              <Sparkles className="h-2 w-2" /> New
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className="inline-flex rounded-md  bg-[#ECFDF5] px-2 py-0.5 text-[14px] font-semibold text-[#0A3C2D]">
                          {category}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-700">{benefitType}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right font-bold text-slate-900">
                        {amount > 0 ? `₹${amount.toLocaleString()}` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center text-slate-600">
                        {startDate}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center text-slate-600">
                        {endDate}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <span
                          className={`inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold ${
                            status === 'Active'
                              ? 'bg-[#DCFCE7] text-[#15803D] '
                              : status === 'Inactive'
                              ? 'bg-slate-100 text-slate-800 '
                              : 'bg-[#EEF2FF] text-[#4F46E5] '
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionMenu
                          items={[
                            { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                            { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                            { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
) : isSafetyModule ? (
          /* Module 2: Health & Safety Dedicated Tables */
          activeSubFilter === 'SAF.B' ? (
            /* 2.1 BBO / Safety Observation Table:
               Observation ID | Date & Time | Site & Zone | Observer | Observation Type | Behavior Category | Immediate Action | Follow-up Status | Photos | Actions */
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">S.No</th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Observation ID<ThFilterButton label="Observation ID" active={Boolean(colFilters["Observation ID"])} open={openColFilter === "Observation ID"} onToggle={() => toggleColFilter("Observation ID")}><TextFilterPopover value={colFilters["Observation ID"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Observation ID", v)} onApply={(v) => applyColFilter("Observation ID", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5">Date & Time<ThFilterButton label="Date & Time" active={Boolean(colFilters["Date & Time"])} open={openColFilter === "Date & Time"} onToggle={() => toggleColFilter("Date & Time")}><TextFilterPopover type="date" value={colFilters["Date & Time"] || ""} onLiveChange={(v) => applyColFilterLive("Date & Time", v)} onApply={(v) => applyColFilter("Date & Time", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Site & Zone<ThFilterButton label="Site & Zone" active={Boolean(colFilters["Site & Zone"])} open={openColFilter === "Site & Zone"} onToggle={() => toggleColFilter("Site & Zone")}><SelectFilterPopover options={optionsForLabel("Site & Zone")} value={colFilters["Site & Zone"] || ""} onApply={(v) => applyColFilter("Site & Zone", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Observer<ThFilterButton label="Observer" active={Boolean(colFilters["Observer"])} open={openColFilter === "Observer"} onToggle={() => toggleColFilter("Observer")}><TextFilterPopover value={colFilters["Observer"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Observer", v)} onApply={(v) => applyColFilter("Observer", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Observation Type<ThFilterButton label="Observation Type" active={Boolean(colFilters["Observation Type"])} open={openColFilter === "Observation Type"} onToggle={() => toggleColFilter("Observation Type")}><SelectFilterPopover options={optionsForLabel("Observation Type")} value={colFilters["Observation Type"] || ""} onApply={(v) => applyColFilter("Observation Type", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Behavior Category<ThFilterButton label="Behavior Category" active={Boolean(colFilters["Behavior Category"])} open={openColFilter === "Behavior Category"} onToggle={() => toggleColFilter("Behavior Category")}><SelectFilterPopover options={optionsForLabel("Behavior Category")} value={colFilters["Behavior Category"] || ""} onApply={(v) => applyColFilter("Behavior Category", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Immediate Action<ThFilterButton label="Immediate Action" active={Boolean(colFilters["Immediate Action"])} open={openColFilter === "Immediate Action"} onToggle={() => toggleColFilter("Immediate Action")}><TextFilterPopover value={colFilters["Immediate Action"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Immediate Action", v)} onApply={(v) => applyColFilter("Immediate Action", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Follow-up<ThFilterButton label="Follow-up" active={Boolean(colFilters["Follow-up"])} open={openColFilter === "Follow-up"} onToggle={() => toggleColFilter("Follow-up")}><SelectFilterPopover options={optionsForLabel("Follow-up")} value={colFilters["Follow-up"] || ""} onApply={(v) => applyColFilter("Follow-up", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5">Photos<ThFilterButton label="Photos" active={Boolean(colFilters["Photos"])} open={openColFilter === "Photos"} onToggle={() => toggleColFilter("Photos")}><TextFilterPopover value={colFilters["Photos"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Photos", v)} onApply={(v) => applyColFilter("Photos", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="p-0">
                      <EmptyTableState />
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((rec, idx) => {
                    const isSafe = rec.observationType === 'Safe Act';
                    const hasFollowup = rec.followUpRequired === 'Yes';
                    return (
                      <tr key={rec.id} onClick={() => onViewRecord(rec)} className="cursor-pointer bg-white hover:bg-[#F2FBF7]">
                        <td className="whitespace-nowrap px-3 py-2.5 text-center font-semibold text-slate-500">{(safePage - 1) * PAGE_SIZE + idx + 1}</td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-[#0A3C2D]">{String(rec.observationId || rec.id)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{String(rec.observationDate || '')} {String(rec.observationTime || '')}</td>
                        <td className="whitespace-nowrap px-3.5 py-2.5"><span className="font-semibold text-slate-900">{String(rec.siteLocation || '—')}</span><div className="text-[14px] text-slate-500">{String(rec.workArea || '')}</div></td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-800">{String(rec.observerName || '—')}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[13px] font-bold ${isSafe ? 'bg-emerald-100 text-emerald-800 ' : 'bg-amber-100 text-amber-800 '}`}>
                            {isSafe ? <CheckCircle2 className="h-2.5 w-2.5 text-emerald-600" /> : <AlertTriangle className="h-2.5 w-2.5 text-amber-600" />}
                            {String(rec.observationType || 'Safe Act')}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-slate-800">{String(rec.behaviorCategory || '—')}</td>
                        <td className="max-w-[225px] truncate px-3.5 py-2.5 text-slate-600" title={String(rec.immediateAction || '')}>{String(rec.immediateAction || '—')}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center">
                          <span className={`inline-flex rounded px-1.5 py-0.5 text-[13px] font-bold ${hasFollowup ? 'bg-amber-50 text-amber-800 ' : 'bg-slate-100 text-slate-600'}`}>
                            {hasFollowup ? 'Required' : 'None'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {rec.photoUrl ? (
                            <div className="flex items-center gap-1.5">
                              <img
                                src={String(rec.photoUrl)}
                                alt="Observation Evidence"
                                className="h-6 w-6 rounded object-cover  shadow-xs"
                              />
                              <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0A3C2D] bg-[#ECFDF5] px-1.5 py-0.5 rounded ">
                                <FileCheck className="h-3 w-3" /> Photo
                              </span>
                            </div>
                          ) : rec.document ? (
                            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0A3C2D] bg-[#ECFDF5] px-1.5 py-0.5 rounded ">
                              <FileCheck className="h-3 w-3" /> Photo
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <RowActionMenu
                            items={[
                              { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                              { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                              { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : activeSubFilter === 'SAF.N' ? (
            /* 2.2 Near Miss Reporting Table:
               Near Miss ID | Date & Time | Site & Location | Hazard Category | Severity | Action Owner | Target Date | CAPA Status | Evidence | Actions */
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                  <th className="whitespace-nowrap px-3.5 py-2.5">Near Miss ID<ThFilterButton label="Near Miss ID" active={Boolean(colFilters["Near Miss ID"])} open={openColFilter === "Near Miss ID"} onToggle={() => toggleColFilter("Near Miss ID")}><TextFilterPopover value={colFilters["Near Miss ID"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Near Miss ID", v)} onApply={(v) => applyColFilter("Near Miss ID", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5">Date & Time<ThFilterButton label="Date & Time" active={Boolean(colFilters["Date & Time"])} open={openColFilter === "Date & Time"} onToggle={() => toggleColFilter("Date & Time")}><TextFilterPopover type="date" value={colFilters["Date & Time"] || ""} onLiveChange={(v) => applyColFilterLive("Date & Time", v)} onApply={(v) => applyColFilter("Date & Time", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Site & Location<ThFilterButton label="Site & Location" active={Boolean(colFilters["Site & Location"])} open={openColFilter === "Site & Location"} onToggle={() => toggleColFilter("Site & Location")}><SelectFilterPopover options={optionsForLabel("Site & Location")} value={colFilters["Site & Location"] || ""} onApply={(v) => applyColFilter("Site & Location", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Hazard Category<ThFilterButton label="Hazard Category" active={Boolean(colFilters["Hazard Category"])} open={openColFilter === "Hazard Category"} onToggle={() => toggleColFilter("Hazard Category")}><SelectFilterPopover options={optionsForLabel("Hazard Category")} value={colFilters["Hazard Category"] || ""} onApply={(v) => applyColFilter("Hazard Category", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Severity<ThFilterButton label="Severity" active={Boolean(colFilters["Severity"])} open={openColFilter === "Severity"} onToggle={() => toggleColFilter("Severity")}><SelectFilterPopover options={optionsForLabel("Severity")} value={colFilters["Severity"] || ""} onApply={(v) => applyColFilter("Severity", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Action Owner<ThFilterButton label="Action Owner" active={Boolean(colFilters["Action Owner"])} open={openColFilter === "Action Owner"} onToggle={() => toggleColFilter("Action Owner")}><TextFilterPopover value={colFilters["Action Owner"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Action Owner", v)} onApply={(v) => applyColFilter("Action Owner", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Target Date<ThFilterButton label="Target Date" active={Boolean(colFilters["Target Date"])} open={openColFilter === "Target Date"} onToggle={() => toggleColFilter("Target Date")}><TextFilterPopover type="date" value={colFilters["Target Date"] || ""} onLiveChange={(v) => applyColFilterLive("Target Date", v)} onApply={(v) => applyColFilter("Target Date", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">CAPA Status<ThFilterButton label="CAPA Status" active={Boolean(colFilters["CAPA Status"])} open={openColFilter === "CAPA Status"} onToggle={() => toggleColFilter("CAPA Status")}><SelectFilterPopover options={optionsForLabel("CAPA Status")} value={colFilters["CAPA Status"] || ""} onApply={(v) => applyColFilter("CAPA Status", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5">Evidence<ThFilterButton label="Evidence" active={Boolean(colFilters["Evidence"])} open={openColFilter === "Evidence"} onToggle={() => toggleColFilter("Evidence")}><TextFilterPopover value={colFilters["Evidence"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Evidence", v)} onApply={(v) => applyColFilter("Evidence", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-0">
                      <EmptyTableState />
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((rec) => {
                    const sev = String(rec.potentialSeverity || 'Medium');
                    const capa = String(rec.capaStatus || 'Open');
                    const isCritical = sev === 'Critical' || sev === 'High';
                    return (
                      <tr key={rec.id} onClick={() => onViewRecord(rec)} className="cursor-pointer bg-white hover:bg-[#F2FBF7]">
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-[#0A3C2D]">{String(rec.nearMissId || rec.id)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{String(rec.occurrenceDate || '')} {String(rec.occurrenceTime || '')}</td>
                        <td className="whitespace-nowrap px-3.5 py-2.5"><span className="font-semibold text-slate-900">{String(rec.siteLocation || '—')}</span><div className="text-[14px] text-slate-500">{String(rec.exactLocation || '')}</div></td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-slate-800">{String(rec.hazardCategory || '—')}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center">
                          <span className={`inline-flex text-[12px] font-extrabold uppercase tracking-[0.03em] ${isCritical ? 'text-[#DC2626] ' : sev === 'Medium' ? 'text-[#2563EB] ' : 'text-[#10B981]'}`}>{sev}</span>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-800">{String(rec.actionOwner || '—')}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center text-slate-600">{String(rec.targetClosureDate || '—')}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center">
                          <span className={`inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold ${capa === 'Closed' ? 'bg-[#DCFCE7] text-[#15803D] ' : 'bg-[#EEF2FF] text-[#4F46E5] '}`}>{capa}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {rec.photoUrl ? (
                            <div className="flex items-center gap-1.5">
                              <img
                                src={String(rec.photoUrl)}
                                alt="Hazard Evidence"
                                className="h-6 w-6 rounded object-cover  shadow-xs"
                              />
                              <span className="inline-flex items-center gap-1 text-[13px] font-medium text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded ">
                                <FileCheck className="h-3 w-3" /> Photo
                              </span>
                            </div>
                          ) : rec.document ? (
                            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0A3C2D] bg-[#ECFDF5] px-1.5 py-0.5 rounded ">
                              <FileCheck className="h-3 w-3" /> File
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <RowActionMenu
                            items={[
                              { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                              { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                              { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            /* 2.3 Accident / Incident Reporting Table:
               Incident ID | Date & Time | Site & Zone | Classification | Affected Person | Injury & Body Part | Lost Days | Investigation Status | Reports | Actions */
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                  <th className="whitespace-nowrap px-3.5 py-2.5">Incident ID<ThFilterButton label="Incident ID" active={Boolean(colFilters["Incident ID"])} open={openColFilter === "Incident ID"} onToggle={() => toggleColFilter("Incident ID")}><TextFilterPopover value={colFilters["Incident ID"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Incident ID", v)} onApply={(v) => applyColFilter("Incident ID", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5">Date & Time<ThFilterButton label="Date & Time" active={Boolean(colFilters["Date & Time"])} open={openColFilter === "Date & Time"} onToggle={() => toggleColFilter("Date & Time")}><TextFilterPopover type="date" value={colFilters["Date & Time"] || ""} onLiveChange={(v) => applyColFilterLive("Date & Time", v)} onApply={(v) => applyColFilter("Date & Time", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Site & Zone<ThFilterButton label="Site & Zone" active={Boolean(colFilters["Site & Zone"])} open={openColFilter === "Site & Zone"} onToggle={() => toggleColFilter("Site & Zone")}><SelectFilterPopover options={optionsForLabel("Site & Zone")} value={colFilters["Site & Zone"] || ""} onApply={(v) => applyColFilter("Site & Zone", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Classification<ThFilterButton label="Classification" active={Boolean(colFilters["Classification"])} open={openColFilter === "Classification"} onToggle={() => toggleColFilter("Classification")}><SelectFilterPopover options={optionsForLabel("Classification")} value={colFilters["Classification"] || ""} onApply={(v) => applyColFilter("Classification", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Affected Person<ThFilterButton label="Affected Person" active={Boolean(colFilters["Affected Person"])} open={openColFilter === "Affected Person"} onToggle={() => toggleColFilter("Affected Person")}><TextFilterPopover value={colFilters["Affected Person"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Affected Person", v)} onApply={(v) => applyColFilter("Affected Person", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3.5 py-2.5">Injury & Body Part<ThFilterButton label="Injury & Body Part" active={Boolean(colFilters["Injury & Body Part"])} open={openColFilter === "Injury & Body Part"} onToggle={() => toggleColFilter("Injury & Body Part")}><TextFilterPopover value={colFilters["Injury & Body Part"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Injury & Body Part", v)} onApply={(v) => applyColFilter("Injury & Body Part", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-right">Lost Days<ThFilterButton label="Lost Days" active={Boolean(colFilters["Lost Days"])} open={openColFilter === "Lost Days"} onToggle={() => toggleColFilter("Lost Days")}><TextFilterPopover value={colFilters["Lost Days"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Lost Days", v)} onApply={(v) => applyColFilter("Lost Days", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Investigation<ThFilterButton label="Investigation" active={Boolean(colFilters["Investigation"])} open={openColFilter === "Investigation"} onToggle={() => toggleColFilter("Investigation")}><SelectFilterPopover options={optionsForLabel("Investigation")} value={colFilters["Investigation"] || ""} onApply={(v) => applyColFilter("Investigation", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5">Reports<ThFilterButton label="Reports" active={Boolean(colFilters["Reports"])} open={openColFilter === "Reports"} onToggle={() => toggleColFilter("Reports")}><TextFilterPopover value={colFilters["Reports"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Reports", v)} onApply={(v) => applyColFilter("Reports", v)} /></ThFilterButton></th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-0">
                      <EmptyTableState />
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((rec) => {
                    const cls = String(rec.incidentClassification || 'FAC');
                    const lost = Number(rec.lostDays || 0);
                    const inv = String(rec.investigationStatus || 'Reported');
                    return (
                      <tr key={rec.id} onClick={() => onViewRecord(rec)} className="cursor-pointer bg-white hover:bg-[#F2FBF7]">
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-rose-900">{String(rec.incidentId || rec.id)}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">{String(rec.incidentDate || '')} {String(rec.incidentTime || '')}</td>
                        <td className="whitespace-nowrap px-3.5 py-2.5"><span className="font-semibold text-slate-900">{String(rec.siteLocation || '—')}</span><div className="text-[14px] text-slate-500">{String(rec.zone || '')}</div></td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[13px] font-bold ${cls.includes('LTI') || cls.includes('Fatality') ? 'bg-rose-600 text-white' : cls.includes('MTC') ? 'bg-amber-100 text-amber-900 ' : 'bg-[#E8F8EF] text-[#0A3C2D]'}`}>{cls}</span>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-slate-900">{String(rec.affectedPersonName || '—')}</td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-700">{String(rec.natureOfInjury || '—')} <span className="text-[14px] text-slate-400">({String(rec.bodyPartAffected || '')})</span></td>
                        <td className={`whitespace-nowrap px-3 py-2.5 text-right font-bold ${lost > 0 ? 'text-rose-600' : 'text-slate-500'}`}>{lost} days</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center">
                          <span className={`inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold ${inv === 'Closed' ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#EEF2FF] text-[#4F46E5]'}`}>{inv}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {rec.photoUrl ? (
                            <div className="flex items-center gap-1.5">
                              {String(rec.document || '').toLowerCase().endsWith('.pdf') ? (
                                <span className="inline-flex items-center gap-1 text-[13px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded ">
                                  <FileCheck className="h-3 w-3" /> PDF Doc
                                </span>
) : isGhgModule ? (
          /* GHG & Carbon Emissions Management Table */
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                <th className="whitespace-nowrap px-3 py-2.5 text-center">S.No</th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Emission ID<ThFilterButton label="Emission ID" active={Boolean(colFilters["Emission ID"])} open={openColFilter === "Emission ID"} onToggle={() => toggleColFilter("Emission ID")}><TextFilterPopover value={colFilters["Emission ID"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Emission ID", v)} onApply={(v) => applyColFilter("Emission ID", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Reporting Date<ThFilterButton label="Reporting Date" active={Boolean(colFilters["Reporting Date"])} open={openColFilter === "Reporting Date"} onToggle={() => toggleColFilter("Reporting Date")}><TextFilterPopover type="date" value={colFilters["Reporting Date"] || ""} onLiveChange={(v) => applyColFilterLive("Reporting Date", v)} onApply={(v) => applyColFilter("Reporting Date", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Department<ThFilterButton label="Department" active={Boolean(colFilters["Department"])} open={openColFilter === "Department"} onToggle={() => toggleColFilter("Department")}><SelectFilterPopover options={optionsForLabel("Department")} value={colFilters["Department"] || ""} onApply={(v) => applyColFilter("Department", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Emission Source<ThFilterButton label="Emission Source" active={Boolean(colFilters["Emission Source"])} open={openColFilter === "Emission Source"} onToggle={() => toggleColFilter("Emission Source")}><SelectFilterPopover options={optionsForLabel("Emission Source")} value={colFilters["Emission Source"] || ""} onApply={(v) => applyColFilter("Emission Source", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Scope<ThFilterButton label="Scope" active={Boolean(colFilters["Scope"])} open={openColFilter === "Scope"} onToggle={() => toggleColFilter("Scope")}><SelectFilterPopover options={optionsForLabel("Scope")} value={colFilters["Scope"] || ""} onApply={(v) => applyColFilter("Scope", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Fuel Type<ThFilterButton label="Fuel Type" active={Boolean(colFilters["Fuel Type"])} open={openColFilter === "Fuel Type"} onToggle={() => toggleColFilter("Fuel Type")}><SelectFilterPopover options={optionsForLabel("Fuel Type")} value={colFilters["Fuel Type"] || ""} onApply={(v) => applyColFilter("Fuel Type", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">Fuel Consumption<ThFilterButton label="Fuel Consumption" active={Boolean(colFilters["Fuel Consumption"])} open={openColFilter === "Fuel Consumption"} onToggle={() => toggleColFilter("Fuel Consumption")}><TextFilterPopover value={colFilters["Fuel Consumption"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Fuel Consumption", v)} onApply={(v) => applyColFilter("Fuel Consumption", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">CO₂ Emission<ThFilterButton label="CO₂ Emission" active={Boolean(colFilters["CO₂ Emission"])} open={openColFilter === "CO₂ Emission"} onToggle={() => toggleColFilter("CO₂ Emission")}><TextFilterPopover value={colFilters["CO₂ Emission"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("CO₂ Emission", v)} onApply={(v) => applyColFilter("CO₂ Emission", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Status<ThFilterButton label="Status" active={Boolean(colFilters["Status"])} open={openColFilter === "Status"} onToggle={() => toggleColFilter("Status")}><SelectFilterPopover options={optionsForLabel("Status")} value={colFilters["Status"] || ""} onApply={(v) => applyColFilter("Status", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, index) => {
                  const emissionId = String(rec.emissionId ?? rec.id);
                  const reportDate = String(rec.reportDateTime ?? rec.reportingPeriodStart ?? rec.createdAt ?? '—').split('T')[0];
                  const department = String(rec.department ?? '—');
                  const sourceType = String(rec.sourceType ?? rec.fuelType ?? rec.sourceId ?? '—');
                  const scope = String(rec.scope ?? '—');
                  const fuelType = String(rec.fuelType ?? '—');
                  const fuelConsumption = rec.fuelConsumption !== undefined && rec.fuelConsumption !== null
                    ? `${Number(rec.fuelConsumption).toLocaleString()} ${rec.unit ?? ''}`.trim()
                    : '—';
                  const co2Emission = rec.co2Emission !== undefined && rec.co2Emission !== null
                    ? `${Number(rec.co2Emission).toFixed(2)} tCO₂e`
                    : '—';
                  const status = String(rec.status ?? rec.verificationStatus ?? 'Active');
                  const isRecent =
                    rec.id === latestAddedId ||
                    (latestAddedId === null && index === visibleRows.length - 1);

                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onViewRecord(rec)}
                      className={`cursor-pointer transition-colors duration-150 ${
                        isRecent
                          ? 'animate-row-highlight border-t-2 border-emerald-400 bg-[#ECFDF5] hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-[#F2FBF7]'
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-center font-semibold text-slate-500">
                        {(safePage - 1) * PAGE_SIZE + index + 1}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-[#0A3C2D]">
                        {emissionId}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-700">
                        {reportDate}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className="inline-flex rounded bg-[#ECFDF5]  px-2 py-0.5 text-[14px] font-semibold text-[#0A3C2D]">
                          {department}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-slate-900">
                        {sourceType}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <span className="inline-flex rounded-full bg-emerald-50  px-2 py-0.5 text-[13px] font-bold text-emerald-800">
                          {scope}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className="inline-flex rounded bg-slate-50  px-2 py-0.5 text-[14px] font-medium text-slate-700">
                          {fuelType}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-slate-900">
                        {fuelConsumption}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold text-emerald-700">
                        {co2Emission}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <StatusBadge value={status} />
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionMenu
                          items={[
                            { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                            { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                            { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : isWaterModule ? (
          /* Water Management Table */
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                <th className="whitespace-nowrap px-3 py-2.5 text-center">S.No</th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Water Record ID<ThFilterButton label="Water Record ID" active={Boolean(colFilters["Water Record ID"])} open={openColFilter === "Water Record ID"} onToggle={() => toggleColFilter("Water Record ID")}><TextFilterPopover value={colFilters["Water Record ID"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Water Record ID", v)} onApply={(v) => applyColFilter("Water Record ID", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Reporting Date<ThFilterButton label="Reporting Date" active={Boolean(colFilters["Reporting Date"])} open={openColFilter === "Reporting Date"} onToggle={() => toggleColFilter("Reporting Date")}><TextFilterPopover type="date" value={colFilters["Reporting Date"] || ""} onLiveChange={(v) => applyColFilterLive("Reporting Date", v)} onApply={(v) => applyColFilter("Reporting Date", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Department<ThFilterButton label="Department" active={Boolean(colFilters["Department"])} open={openColFilter === "Department"} onToggle={() => toggleColFilter("Department")}><SelectFilterPopover options={optionsForLabel("Department")} value={colFilters["Department"] || ""} onApply={(v) => applyColFilter("Department", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Water Source<ThFilterButton label="Water Source" active={Boolean(colFilters["Water Source"])} open={openColFilter === "Water Source"} onToggle={() => toggleColFilter("Water Source")}><SelectFilterPopover options={optionsForLabel("Water Source")} value={colFilters["Water Source"] || ""} onApply={(v) => applyColFilter("Water Source", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">Total Water Consumption<ThFilterButton label="Total Water Consumption" active={Boolean(colFilters["Total Water Consumption"])} open={openColFilter === "Total Water Consumption"} onToggle={() => toggleColFilter("Total Water Consumption")}><TextFilterPopover value={colFilters["Total Water Consumption"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Total Water Consumption", v)} onApply={(v) => applyColFilter("Total Water Consumption", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Unit<ThFilterButton label="Unit" active={Boolean(colFilters["Unit"])} open={openColFilter === "Unit"} onToggle={() => toggleColFilter("Unit")}><SelectFilterPopover options={optionsForLabel("Unit")} value={colFilters["Unit"] || ""} onApply={(v) => applyColFilter("Unit", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">Recycled Water Qty<ThFilterButton label="Recycled Water Qty" active={Boolean(colFilters["Recycled Water Qty"])} open={openColFilter === "Recycled Water Qty"} onToggle={() => toggleColFilter("Recycled Water Qty")}><TextFilterPopover value={colFilters["Recycled Water Qty"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Recycled Water Qty", v)} onApply={(v) => applyColFilter("Recycled Water Qty", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">Drainage / Wastewater Qty<ThFilterButton label="Drainage / Wastewater Qty" active={Boolean(colFilters["Drainage / Wastewater Qty"])} open={openColFilter === "Drainage / Wastewater Qty"} onToggle={() => toggleColFilter("Drainage / Wastewater Qty")}><TextFilterPopover value={colFilters["Drainage / Wastewater Qty"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Drainage / Wastewater Qty", v)} onApply={(v) => applyColFilter("Drainage / Wastewater Qty", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Treatment Method<ThFilterButton label="Treatment Method" active={Boolean(colFilters["Treatment Method"])} open={openColFilter === "Treatment Method"} onToggle={() => toggleColFilter("Treatment Method")}><SelectFilterPopover options={optionsForLabel("Treatment Method")} value={colFilters["Treatment Method"] || ""} onApply={(v) => applyColFilter("Treatment Method", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Status<ThFilterButton label="Status" active={Boolean(colFilters["Status"])} open={openColFilter === "Status"} onToggle={() => toggleColFilter("Status")}><SelectFilterPopover options={optionsForLabel("Status")} value={colFilters["Status"] || ""} onApply={(v) => applyColFilter("Status", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, index) => {
                  const waterRecordId = String(rec.waterRecordId ?? rec.id);
                  const reportDate = String(rec.reportingDate ?? rec.createdAt ?? '—').split('T')[0];
                  const department = String(rec.department ?? '—');
                  const sourceType = String(rec.sourceType ?? '—');
                  const totalConsumption = rec.totalConsumption !== undefined && rec.totalConsumption !== null
                    ? Number(rec.totalConsumption).toLocaleString()
                    : '—';
                  const unit = String(rec.unit ?? '—');
                  const recycledQty = rec.recycledQuantity !== undefined && rec.recycledQuantity !== null
                    ? Number(rec.recycledQuantity).toLocaleString()
                    : '—';
                  const wastewaterQty = rec.wastewaterQuantity !== undefined && rec.wastewaterQuantity !== null
                    ? Number(rec.wastewaterQuantity).toLocaleString()
                    : '—';
                  const treatmentMethod = String(rec.treatmentMethod ?? '—');
                  const status = String(rec.status ?? 'Active');
                  const isRecent =
                    rec.id === latestAddedId ||
                    (latestAddedId === null && index === visibleRows.length - 1);

                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onViewRecord(rec)}
                      className={`cursor-pointer transition-colors duration-150 ${
                        isRecent
                          ? 'animate-row-highlight border-t-2 border-emerald-400 bg-[#ECFDF5] hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-[#F2FBF7]'
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-center font-semibold text-slate-500">
                        {(safePage - 1) * PAGE_SIZE + index + 1}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-[#0A3C2D]">
                        {waterRecordId}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-700">
                        {reportDate}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className="inline-flex rounded bg-[#ECFDF5]  px-2 py-0.5 text-[14px] font-semibold text-[#0A3C2D]">
                          {department}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-slate-900">
                        {sourceType}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-slate-900">
                        {totalConsumption}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <span className="inline-flex rounded bg-slate-50  px-2 py-0.5 text-[14px] font-medium text-slate-700">
                          {unit}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-emerald-700">
                        {recycledQty}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-rose-700">
                        {wastewaterQty}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <span className="inline-flex rounded-full bg-emerald-50  px-2 py-0.5 text-[13px] font-bold text-emerald-800">
                          {treatmentMethod}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <StatusBadge value={status} />
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionMenu
                          items={[
                            { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                            { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                            { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
                                <>
                                  <img
                                    src={String(rec.photoUrl)}
                                    alt="Incident Evidence"
                                    className="h-6 w-6 rounded object-cover  shadow-xs"
                                  />
                                  <span className="inline-flex items-center gap-1 text-[13px] font-medium text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded ">
                                    <FileCheck className="h-3 w-3" /> Photo
                                  </span>
                                </>
                              )}
                            </div>
                          ) : rec.document ? (
                            <span className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0A3C2D] bg-[#ECFDF5] px-1.5 py-0.5 rounded ">
                              <FileCheck className="h-3 w-3" /> Report
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                          <RowActionMenu
                            items={[
                              { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                              { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                              { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )
        ) : dynamicSubMeta && dynamicColumns ? (
          /* Dynamic Sub-Module Field Columns matching the selected sub-module */
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                <th className="whitespace-nowrap px-3 py-2.5 text-center">S.No</th>
                {dynamicColumns.fields.map((f) => (
                  <th
                    key={f.key}
                    className={`whitespace-nowrap px-3.5 py-2.5 ${
                      f.type === 'number' ? 'text-right' : ''
                    }`}
                  >
                    {f.label.replace(/\s*\(Auto\)/gi, '')}
                    <ThFilterButton label={f.label} active={Boolean(colFilters[`field:${f.key}`])} open={openColFilter === `field:${f.key}`} onToggle={() => toggleColFilter(`field:${f.key}`)}>{f.type === 'date' ? (<TextFilterPopover type="date" value={colFilters[`field:${f.key}`] || ""} onLiveChange={(v) => applyColFilterLive(`field:${f.key}`, v)} onApply={(v) => applyColFilter(`field:${f.key}`, v)} />) : f.type === 'number' ? (<TextFilterPopover value={colFilters[`field:${f.key}`] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive(`field:${f.key}`, v)} onApply={(v) => applyColFilter(`field:${f.key}`, v)} />) : ((f.options && f.options.length > 0) || filterIconForLabel(f.label) === ChevronDown ? (<SelectFilterPopover options={f.options && f.options.length > 0 ? f.options : optionsForLabel(f.label)} value={colFilters[`field:${f.key}`] || ""} onApply={(v) => applyColFilter(`field:${f.key}`, v)} />) : (<TextFilterPopover value={colFilters[`field:${f.key}`] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive(`field:${f.key}`, v)} onApply={(v) => applyColFilter(`field:${f.key}`, v)} />))}</ThFilterButton>
                  </th>
                ))}
                {dynamicColumns.statusField && (
                  <th className="whitespace-nowrap px-3.5 py-2.5 text-center">Status<ThFilterButton label="Status" active={Boolean(colFilters["Status"])} open={openColFilter === "Status"} onToggle={() => toggleColFilter("Status")}><SelectFilterPopover options={optionsForLabel("Status")} value={colFilters["Status"] || ""} onApply={(v) => applyColFilter("Status", v)} /></ThFilterButton></th>
                )}
                {dynamicColumns.fileField && (
                  <th className="whitespace-nowrap px-3.5 py-2.5">Document<ThFilterButton label="Document" active={Boolean(colFilters["Document"])} open={openColFilter === "Document"} onToggle={() => toggleColFilter("Document")}><TextFilterPopover value={colFilters["Document"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Document", v)} onApply={(v) => applyColFilter("Document", v)} /></ThFilterButton></th>
                )}
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      dynamicColumns.fields.length +
                      2 +
                      (dynamicColumns.statusField ? 1 : 0) +
                      (dynamicColumns.fileField ? 1 : 0)
                    }
                    className="p-0"
                  >
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, index) => {
                  const isRecent =
                    rec.id === latestAddedId ||
                    (latestAddedId === null && index === visibleRows.length - 1);
                  const statusVal = dynamicColumns.statusField
                    ? String(rec[dynamicColumns.statusField.key] ?? '')
                    : '';
                  const docVal = dynamicColumns.fileField
                    ? rec[dynamicColumns.fileField.key]
                    : undefined;

                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onViewRecord(rec)}
                      className={`cursor-pointer transition-colors duration-150 ${
                        isRecent
                          ? 'animate-row-highlight border-t-2 border-emerald-400 bg-[#ECFDF5] hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-[#F2FBF7]'
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-center font-semibold text-slate-500">
                        {(safePage - 1) * PAGE_SIZE + index + 1}
                      </td>
                      {dynamicColumns.fields.map((f, fIdx) => {
                        const rawVal = rec[f.key];
                        const hasVal = rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '';
                        const formatted = !hasVal
                          ? '—'
                          : f.type === 'number' && Number.isFinite(Number(rawVal))
                            ? `${Number(rawVal).toLocaleString()}${f.unit ? ` ${f.unit}` : ''}`
                            : f.unit && !String(rawVal).includes(f.unit)
                              ? `${rawVal} ${f.unit}`
                              : String(rawVal);

                        return (
                          <td
                            key={f.key}
                            className={`whitespace-nowrap px-3.5 py-2.5 ${
                              f.type === 'number'
                                ? 'text-right font-semibold text-slate-900'
                                : fIdx === 0
                                  ? 'font-semibold text-[#0A3C2D]'
                                  : f.type === 'date'
                                    ? 'text-slate-600'
                                    : 'max-w-[250px] truncate text-slate-800'
                            }`}
                            title={formatted}
                          >
                            <div className={`flex items-center gap-1.5 ${f.type === 'number' ? 'justify-end' : ''}`}>
                              <span className="truncate">{formatted}</span>
                              {fIdx === 0 && isRecent && (
                                <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-[#0A3C2D] px-1.5 py-0.5 text-[12px] font-bold uppercase text-white">
                                  <Sparkles className="h-2 w-2" /> New
                                </span>
                              )}
                            </div>
                          </td>
                        );
                      })}
                      {dynamicColumns.statusField && (
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-center">
                          <StatusBadge value={statusVal || '—'} />
                        </td>
                      )}
                      {dynamicColumns.fileField && (
                        <td className="whitespace-nowrap px-3.5 py-2.5">
                          {docVal ? (
                            <span
                              className="inline-flex max-w-[163px] items-center gap-1 truncate rounded  bg-[#ECFDF5] px-2 py-0.5 text-[13px] font-medium text-[#0A3C2D]"
                              title={String(docVal)}
                            >
                              <FileCheck className="h-3 w-3 shrink-0 text-[#0A3C2D]" />
                              <span className="truncate">{String(docVal)}</span>
                            </span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      )}
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionMenu
                          items={[
                            { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                            { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                            { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : isWasteModule ? (
          /* Waste Management Table */
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                <th className="whitespace-nowrap px-3 py-2.5 text-center">S.No</th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Waste Record ID<ThFilterButton label="Waste Record ID" active={Boolean(colFilters["Waste Record ID"])} open={openColFilter === "Waste Record ID"} onToggle={() => toggleColFilter("Waste Record ID")}><TextFilterPopover value={colFilters["Waste Record ID"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Waste Record ID", v)} onApply={(v) => applyColFilter("Waste Record ID", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Reporting Date<ThFilterButton label="Reporting Date" active={Boolean(colFilters["Reporting Date"])} open={openColFilter === "Reporting Date"} onToggle={() => toggleColFilter("Reporting Date")}><TextFilterPopover type="date" value={colFilters["Reporting Date"] || ""} onLiveChange={(v) => applyColFilterLive("Reporting Date", v)} onApply={(v) => applyColFilter("Reporting Date", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Department<ThFilterButton label="Department" active={Boolean(colFilters["Department"])} open={openColFilter === "Department"} onToggle={() => toggleColFilter("Department")}><SelectFilterPopover options={optionsForLabel("Department")} value={colFilters["Department"] || ""} onApply={(v) => applyColFilter("Department", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Waste Category<ThFilterButton label="Waste Category" active={Boolean(colFilters["Waste Category"])} open={openColFilter === "Waste Category"} onToggle={() => toggleColFilter("Waste Category")}><SelectFilterPopover options={optionsForLabel("Waste Category")} value={colFilters["Waste Category"] || ""} onApply={(v) => applyColFilter("Waste Category", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Waste Type<ThFilterButton label="Waste Type" active={Boolean(colFilters["Waste Type"])} open={openColFilter === "Waste Type"} onToggle={() => toggleColFilter("Waste Type")}><SelectFilterPopover options={optionsForLabel("Waste Type")} value={colFilters["Waste Type"] || ""} onApply={(v) => applyColFilter("Waste Type", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">Waste Generated<ThFilterButton label="Waste Generated" active={Boolean(colFilters["Waste Generated"])} open={openColFilter === "Waste Generated"} onToggle={() => toggleColFilter("Waste Generated")}><TextFilterPopover value={colFilters["Waste Generated"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Waste Generated", v)} onApply={(v) => applyColFilter("Waste Generated", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Unit<ThFilterButton label="Unit" active={Boolean(colFilters["Unit"])} open={openColFilter === "Unit"} onToggle={() => toggleColFilter("Unit")}><SelectFilterPopover options={optionsForLabel("Unit")} value={colFilters["Unit"] || ""} onApply={(v) => applyColFilter("Unit", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Disposal Method<ThFilterButton label="Disposal Method" active={Boolean(colFilters["Disposal Method"])} open={openColFilter === "Disposal Method"} onToggle={() => toggleColFilter("Disposal Method")}><SelectFilterPopover options={optionsForLabel("Disposal Method")} value={colFilters["Disposal Method"] || ""} onApply={(v) => applyColFilter("Disposal Method", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">Recycled Qty<ThFilterButton label="Recycled Qty" active={Boolean(colFilters["Recycled Qty"])} open={openColFilter === "Recycled Qty"} onToggle={() => toggleColFilter("Recycled Qty")}><TextFilterPopover value={colFilters["Recycled Qty"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Recycled Qty", v)} onApply={(v) => applyColFilter("Recycled Qty", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Disposal Agency<ThFilterButton label="Disposal Agency" active={Boolean(colFilters["Disposal Agency"])} open={openColFilter === "Disposal Agency"} onToggle={() => toggleColFilter("Disposal Agency")}><TextFilterPopover value={colFilters["Disposal Agency"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Disposal Agency", v)} onApply={(v) => applyColFilter("Disposal Agency", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Status<ThFilterButton label="Status" active={Boolean(colFilters["Status"])} open={openColFilter === "Status"} onToggle={() => toggleColFilter("Status")}><SelectFilterPopover options={optionsForLabel("Status")} value={colFilters["Status"] || ""} onApply={(v) => applyColFilter("Status", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, index) => {
                  const wasteRecordId = String(rec.wasteRecordId ?? rec.id);
                  const reportDate = String(rec.reportingDate ?? rec.createdAt ?? '—').split('T')[0];
                  const department = String(rec.department ?? '—');
                  const wasteCategory = String(rec.wasteCategory ?? '—');
                  const wasteType = String(rec.wasteType ?? '—');
                  const wasteGenerated = rec.wasteGenerated !== undefined && rec.wasteGenerated !== null
                    ? Number(rec.wasteGenerated).toLocaleString()
                    : '—';
                  const unit = String(rec.unit ?? '—');
                  const disposalMethod = String(rec.disposalMethod ?? '—');
                  const recycledQty = rec.recycledQuantity !== undefined && rec.recycledQuantity !== null
                    ? Number(rec.recycledQuantity).toLocaleString()
                    : '—';
                  const disposalAgency = String(rec.disposalAgency ?? '—');
                  const status = String(rec.status ?? 'Active');
                  const isRecent =
                    rec.id === latestAddedId ||
                    (latestAddedId === null && index === visibleRows.length - 1);

                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onViewRecord(rec)}
                      className={`cursor-pointer transition-colors duration-150 ${
                        isRecent
                          ? 'animate-row-highlight border-t-2 border-emerald-400 bg-[#ECFDF5] hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-[#F2FBF7]'
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-center font-semibold text-slate-500">
                        {(safePage - 1) * PAGE_SIZE + index + 1}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-[#0A3C2D]">
                        {wasteRecordId}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-700">
                        {reportDate}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className="inline-flex rounded bg-[#ECFDF5]  px-2 py-0.5 text-[14px] font-semibold text-[#0A3C2D]">
                          {department}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[13px] font-bold ${
                          wasteCategory === 'Hazardous' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {wasteCategory}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-slate-900">
                        {wasteType}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-slate-900">
                        {wasteGenerated}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <span className="inline-flex rounded bg-slate-50  px-2 py-0.5 text-[14px] font-medium text-slate-700">
                          {unit}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className="inline-flex rounded-full bg-emerald-50  px-2 py-0.5 text-[13px] font-bold text-emerald-800">
                          {disposalMethod}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-emerald-700">
                        {recycledQty}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-700">
                        {disposalAgency}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <StatusBadge value={status} />
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionMenu
                          items={[
                            { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                            { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                            { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : isEnergyModule ? (
          /* Energy Management Table */
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                <th className="whitespace-nowrap px-3 py-2.5 text-center">S.No</th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Energy Record ID<ThFilterButton label="Energy Record ID" active={Boolean(colFilters["Energy Record ID"])} open={openColFilter === "Energy Record ID"} onToggle={() => toggleColFilter("Energy Record ID")}><TextFilterPopover value={colFilters["Energy Record ID"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Energy Record ID", v)} onApply={(v) => applyColFilter("Energy Record ID", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Reporting Date<ThFilterButton label="Reporting Date" active={Boolean(colFilters["Reporting Date"])} open={openColFilter === "Reporting Date"} onToggle={() => toggleColFilter("Reporting Date")}><TextFilterPopover type="date" value={colFilters["Reporting Date"] || ""} onLiveChange={(v) => applyColFilterLive("Reporting Date", v)} onApply={(v) => applyColFilter("Reporting Date", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Department<ThFilterButton label="Department" active={Boolean(colFilters["Department"])} open={openColFilter === "Department"} onToggle={() => toggleColFilter("Department")}><SelectFilterPopover options={optionsForLabel("Department")} value={colFilters["Department"] || ""} onApply={(v) => applyColFilter("Department", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Energy Source<ThFilterButton label="Energy Source" active={Boolean(colFilters["Energy Source"])} open={openColFilter === "Energy Source"} onToggle={() => toggleColFilter("Energy Source")}><SelectFilterPopover options={optionsForLabel("Energy Source")} value={colFilters["Energy Source"] || ""} onApply={(v) => applyColFilter("Energy Source", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3.5 py-2.5">Energy Type<ThFilterButton label="Energy Type" active={Boolean(colFilters["Energy Type"])} open={openColFilter === "Energy Type"} onToggle={() => toggleColFilter("Energy Type")}><SelectFilterPopover options={optionsForLabel("Energy Type")} value={colFilters["Energy Type"] || ""} onApply={(v) => applyColFilter("Energy Type", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">Energy Consumption<ThFilterButton label="Energy Consumption" active={Boolean(colFilters["Energy Consumption"])} open={openColFilter === "Energy Consumption"} onToggle={() => toggleColFilter("Energy Consumption")}><TextFilterPopover value={colFilters["Energy Consumption"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Energy Consumption", v)} onApply={(v) => applyColFilter("Energy Consumption", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Unit<ThFilterButton label="Unit" active={Boolean(colFilters["Unit"])} open={openColFilter === "Unit"} onToggle={() => toggleColFilter("Unit")}><SelectFilterPopover options={optionsForLabel("Unit")} value={colFilters["Unit"] || ""} onApply={(v) => applyColFilter("Unit", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-right">Energy Cost (₹)<ThFilterButton label="Energy Cost (₹)" active={Boolean(colFilters["Energy Cost (₹)"])} open={openColFilter === "Energy Cost (₹)"} onToggle={() => toggleColFilter("Energy Cost (₹)")}><TextFilterPopover value={colFilters["Energy Cost (₹)"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Energy Cost (₹)", v)} onApply={(v) => applyColFilter("Energy Cost (₹)", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Renewable Status<ThFilterButton label="Renewable Status" active={Boolean(colFilters["Renewable Status"])} open={openColFilter === "Renewable Status"} onToggle={() => toggleColFilter("Renewable Status")}><SelectFilterPopover options={optionsForLabel("Renewable Status")} value={colFilters["Renewable Status"] || ""} onApply={(v) => applyColFilter("Renewable Status", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Status<ThFilterButton label="Status" active={Boolean(colFilters["Status"])} open={openColFilter === "Status"} onToggle={() => toggleColFilter("Status")}><SelectFilterPopover options={optionsForLabel("Status")} value={colFilters["Status"] || ""} onApply={(v) => applyColFilter("Status", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-3 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={12} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, index) => {
                  const energyRecordId = String(rec.energyRecordId ?? rec.id);
                  const reportDate = String(rec.reportingDate ?? rec.createdAt ?? '—').split('T')[0];
                  const department = String(rec.department ?? '—');
                  const energySource = String(rec.energySource ?? '—');
                  const energyType = String(rec.energyType ?? '—');
                  const energyConsumption = rec.energyConsumption !== undefined && rec.energyConsumption !== null
                    ? Number(rec.energyConsumption).toLocaleString()
                    : '—';
                  const unit = String(rec.unit ?? '—');
                  const energyCost = rec.energyCost !== undefined && rec.energyCost !== null
                    ? `₹${Number(rec.energyCost).toLocaleString()}`
                    : '—';
                  const renewableStatus = energyType === 'Renewable' ? 'Renewable' : 'Non-Renewable';
                  const status = String(rec.status ?? 'Active');
                  const isRecent =
                    rec.id === latestAddedId ||
                    (latestAddedId === null && index === visibleRows.length - 1);

                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onViewRecord(rec)}
                      className={`cursor-pointer transition-colors duration-150 ${
                        isRecent
                          ? 'animate-row-highlight border-t-2 border-emerald-400 bg-[#ECFDF5] hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-[#F2FBF7]'
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-center font-semibold text-slate-500">
                        {(safePage - 1) * PAGE_SIZE + index + 1}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-[#0A3C2D]">
                        {energyRecordId}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-slate-700">
                        {reportDate}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className="inline-flex rounded bg-[#ECFDF5]  px-2 py-0.5 text-[14px] font-semibold text-[#0A3C2D]">
                          {department}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-slate-900">
                        {energySource}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[13px] font-bold ${
                          energyType === 'Renewable' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {energyType}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-slate-900">
                        {energyConsumption}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <span className="inline-flex rounded bg-slate-50  px-2 py-0.5 text-[14px] font-medium text-slate-700">
                          {unit}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-emerald-700">
                        {energyCost}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[13px] font-bold ${
                          renewableStatus === 'Renewable' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {renewableStatus}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-center">
                        <StatusBadge value={status} />
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2.5 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <RowActionMenu
                          items={[
                            { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                            { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                            { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        ) : (
          /* Standard Social Data Table */
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F4F6FA] sticky top-0 z-10 text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#0F172A]">
                <th className="whitespace-nowrap px-4 py-2.5">Module<ThFilterButton label="Module" active={Boolean(colFilters["Module"])} open={openColFilter === "Module"} onToggle={() => toggleColFilter("Module")}><TextFilterPopover value={colFilters["Module"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Module", v)} onApply={(v) => applyColFilter("Module", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-4 py-2.5">Date<ThFilterButton label="Date" active={Boolean(colFilters["Date"])} open={openColFilter === "Date"} onToggle={() => toggleColFilter("Date")}><TextFilterPopover type="date" value={colFilters["Date"] || ""} onLiveChange={(v) => applyColFilterLive("Date", v)} onApply={(v) => applyColFilter("Date", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-4 py-2.5">Time<ThFilterButton label="Time" active={Boolean(colFilters["Time"])} open={openColFilter === "Time"} onToggle={() => toggleColFilter("Time")}><TextFilterPopover value={colFilters["Time"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Time", v)} onApply={(v) => applyColFilter("Time", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-4 py-2.5">Value<ThFilterButton label="Value" active={Boolean(colFilters["Value"])} open={openColFilter === "Value"} onToggle={() => toggleColFilter("Value")}><TextFilterPopover value={colFilters["Value"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Value", v)} onApply={(v) => applyColFilter("Value", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-4 py-2.5">Remarks<ThFilterButton label="Remarks" active={Boolean(colFilters["Remarks"])} open={openColFilter === "Remarks"} onToggle={() => toggleColFilter("Remarks")}><TextFilterPopover value={colFilters["Remarks"] || ""} placeholder="Filter..." onLiveChange={(v) => applyColFilterLive("Remarks", v)} onApply={(v) => applyColFilter("Remarks", v)} /></ThFilterButton></th>
                <th className="whitespace-nowrap px-2.5 py-2.5 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, index) => {
                  const summary = deriveRowSummary(config, rec);
                  const subMeta = config.subModules.find((s) => s.code === summary.subCode);
                  const SubIcon = SUBMODULE_ICONS[subMeta?.iconKey || ''] || Plus;
                  const isRecent =
                    rec.id === latestAddedId ||
                    (latestAddedId === null && index === visibleRows.length - 1);

                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onViewRecord(rec)}
                      className={`cursor-pointer transition-colors duration-150 ${
                        isRecent
                          ? 'animate-row-highlight border-t-2 border-emerald-400 bg-[#ECFDF5] hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-[#F2FBF7]'
                      }`}
                    >
                      <td className="whitespace-nowrap px-4 py-2.5 font-semibold text-[#0A3C2D]">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-md  bg-[#ECFDF5] px-2 py-0.5 text-[14px] text-[#0A3C2D]">
                            <SubIcon className="h-3 w-3 text-[#0A3C2D]" />
                            <span>{summary.subLabel}</span>
                          </span>
                          {isRecent && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#0A3C2D] px-1.5 py-0.5 text-[12px] font-bold uppercase tracking-wider text-white">
                              <Sparkles className="h-2.5 w-2.5" /> Recent Data
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">{summary.date}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-500">{summary.time}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">{summary.value}</span>
                          {summary.status && <StatusBadge value={summary.status} />}
                        </div>
                      </td>
                      <td className="max-w-xs truncate px-4 py-2.5 text-slate-600" title={summary.remarks}>{summary.remarks}</td>
                      <td className="whitespace-nowrap px-2.5 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                        <RowActionMenu
                          items={[
                            { label: 'View', icon: Eye, onClick: () => onViewRecord(rec) },
                            { label: 'Edit', icon: Pencil, onClick: () => onEditRecord(rec) },
                            { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDeleteRecord(rec.id) },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        )}
      </div>
      {visibleRows.length > 0 && (
        <TablePaginationFooter page={safePage} pageCount={pageCount} onPageChange={setPage} />
      )}
    </div>
  );
};
