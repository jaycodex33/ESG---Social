import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  MoreVertical,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Undo2,
} from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import { EmptyTableState } from '../../shared/components/common/EmptyTableState';
import {
  SelectFilterPopover,
  TextFilterPopover,
  ThFilterButton,
  thCls,
  useCloseHeaderFilter,
} from '../../shared/components/dashboard/RecordsToolbar';
import { exportToSustain360Excel } from '../../shared/utils/styledExcelExport';
import { IMMEDIATE_CAUSE_OPTIONS } from './IncidentReportFormModal';
import { SEVERITY_OPTIONS } from './NearMissFormModal';

interface IncidentReportPageProps {
  records: EsgRecord[];
  latestAddedId: string | null;
  onAdd: () => void;
  onView: (record: EsgRecord) => void;
  onEdit: (record: EsgRecord) => void;
  onDelete: (id: string) => void;
  onMarkClosed: (record: EsgRecord) => void;
}

const PAGE_SIZE = 10;

type IncidentStatus = 'Open' | 'Pending Verification' | 'Returned' | 'Closed';
type StatusFilter = 'ALL' | IncidentStatus;

const isIncidentRecord = (rec: EsgRecord): boolean =>
  rec.subModuleCode === 'SAF.A' || Boolean(rec.incidentId);

const statusOf = (rec: EsgRecord): IncidentStatus => {
  const raw = String(rec.investigationStatus || rec.capaStatus || rec.status || rec.actionStatus || '').trim();
  if (/closed|completed/i.test(raw)) return 'Closed';
  if (/returned/i.test(raw)) return 'Returned';
  if (/pending|verification|review|investigation/i.test(raw)) return 'Pending Verification';
  return 'Open';
};

const reportIdOf = (rec: EsgRecord): string =>
  String(rec.incidentId || rec.reportId || rec.id || '—');

const causeOf = (rec: EsgRecord): string =>
  String(rec.immediateCause || rec.incidentCause || '');

const severityOf = (rec: EsgRecord): string =>
  String(rec.severityLevel || rec.potentialSeverity || rec.severity || '');

const formatDate = (value: unknown): string => {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const severityTextColor = (severity: string): string => {
  if (/critical|high/i.test(severity)) return '#DC2626';
  if (/medium/i.test(severity)) return '#2563EB';
  return '#10B981';
};

const statusBadgeStyle = (status: IncidentStatus): React.CSSProperties => {
  if (status === 'Closed') return { background: '#DCFCE7', color: '#15803D' };
  if (status === 'Pending Verification') return { background: '#EEF2FF', color: '#4F46E5' };
  if (status === 'Returned') return { background: '#FCE7F3', color: '#BE185D' };
  return { background: '#EEF2FF', color: '#4F46E5' };
};

const str = (value: unknown): string => String(value || '');

export const IncidentReportPage: React.FC<IncidentReportPageProps> = ({
  records,
  latestAddedId,
  onAdd,
  onView,
  onEdit,
  onDelete,
  onMarkClosed,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [openColFilter, setOpenColFilter] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useCloseHeaderFilter(Boolean(openColFilter), () => setOpenColFilter(null));

  const toggleColFilter = (key: string) =>
    setOpenColFilter((prev) => (prev === key ? null : key));
  const applyColFilter = (key: string, value: string) => {
    setColFilters((prev) => ({ ...prev, [key]: value }));
    setOpenColFilter(null);
  };
  const applyColFilterLive = (key: string, value: string) =>
    setColFilters((prev) => ({ ...prev, [key]: value }));

  const incidentRecords = useMemo(() => records.filter(isIncidentRecord), [records]);

  const totalCount = incidentRecords.length;
  const openCount = useMemo(
    () => incidentRecords.filter((r) => statusOf(r) === 'Open').length,
    [incidentRecords]
  );
  const pendingCount = useMemo(
    () => incidentRecords.filter((r) => statusOf(r) === 'Pending Verification').length,
    [incidentRecords]
  );
  const returnedCount = useMemo(
    () => incidentRecords.filter((r) => statusOf(r) === 'Returned').length,
    [incidentRecords]
  );
  const closedCount = useMemo(
    () => incidentRecords.filter((r) => statusOf(r) === 'Closed').length,
    [incidentRecords]
  );

  const siteOptions = useMemo(
    () =>
      Array.from(
        new Set(incidentRecords.map((r) => String(r.siteLocation || '').trim()).filter(Boolean))
      ).sort(),
    [incidentRecords]
  );

  const causeOptions = useMemo(() => {
    const present = new Set(incidentRecords.map((r) => causeOf(r)).filter(Boolean));
    IMMEDIATE_CAUSE_OPTIONS.forEach((c) => present.add(c));
    return Array.from(present).sort();
  }, [incidentRecords]);

  const severityOptions = useMemo(() => {
    const present = new Set(incidentRecords.map((r) => severityOf(r)).filter(Boolean));
    SEVERITY_OPTIONS.forEach((s) => present.add(s));
    return Array.from(present).sort();
  }, [incidentRecords]);

  const visibleRows = useMemo(() => {
    const includes = (value: string, query: string) =>
      !query.trim() || value.toLowerCase().includes(query.trim().toLowerCase());
    return incidentRecords.filter((rec) => {
      if (statusFilter !== 'ALL' && statusOf(rec) !== statusFilter) return false;
      if (!includes(reportIdOf(rec), colFilters['Incident ID'] || '')) return false;
      const dateQuery = (colFilters['Date'] || '').trim();
      if (dateQuery && !String(rec.incidentDate || rec.occurrenceDate || rec.observationDate || '').startsWith(dateQuery))
        return false;
      const siteQuery = (colFilters['Site'] || '').trim();
      if (siteQuery && String(rec.siteLocation || '') !== siteQuery) return false;
      const causeQuery = (colFilters['Category / Cause'] || '').trim();
      if (causeQuery && causeOf(rec) !== causeQuery) return false;
      const severityQuery = (colFilters['Severity'] || '').trim();
      if (severityQuery && severityOf(rec) !== severityQuery) return false;
      const statusQuery = (colFilters['Status'] || '').trim();
      if (statusQuery && statusOf(rec) !== statusQuery) return false;
      return true;
    });
  }, [incidentRecords, statusFilter, colFilters]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, colFilters]);

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = visibleRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setPage(1);
    setTimeout(() => setIsRefreshing(false), 650);
  };

  const handleExportExcel = async () => {
    const headers = [
      'SNO',
      'Incident ID',
      'Report Date',
      'Time',
      'Site',
      'Persons Involved (Optional)',
      'Person Type',
      'Location',
      'Immediate Cause',
      'Severity Level',
      'Environmental Impact',
      'Incident Type',
      'Injury Type (Optional)',
      'Affected Body Part',
      'Property / Equipment Damage',
      'Medical Treatment Required',
      'Emergency Services Involved',
      'Incident Description',
      'Immediate Action Taken (Optional)',
      'Corrective Action Taken',
      'Status',
    ];
    const rows = visibleRows.map((rec, idx) => {
      const timeRaw = String(rec.incidentTime || rec.occurrenceTime || rec.observationTime || '').trim();
      const timeCell = /^\d{2}:\d{2}/.test(timeRaw) ? timeRaw.slice(0, 5) : timeRaw;
      return [
        String(idx + 1),
        reportIdOf(rec),
        String(rec.incidentDate || rec.occurrenceDate || rec.observationDate || '—'),
        timeCell,
        String(rec.siteLocation || '—'),
        str(rec.personsInvolved || rec.affectedPerson),
        str(rec.personType),
        str(rec.location || rec.zone || rec.exactLocation || rec.workArea),
        causeOf(rec) || '—',
        severityOf(rec) || '—',
        str(rec.environmentalImpact),
        str(rec.incidentType || rec.incidentClassification),
        str(rec.injuryType || rec.natureOfInjury),
        str(rec.affectedBodyPart || rec.bodyPartAffected),
        str(rec.propertyDamage),
        str(rec.medicalTreatmentRequired),
        str(rec.emergencyServicesInvolved),
        String(rec.incidentDescription || rec.description || '—'),
        str(rec.immediateAction || rec.immediateActionTaken),
        str(rec.correctiveActionTaken || rec.correctiveAction),
        statusOf(rec),
      ];
    });
    await exportToSustain360Excel('Incident Report', 'Incident_Report', headers, rows, {
      dataRowHeight: 49,
      minColumnWidth: 16,
      maxColumnWidth: 32,
    });
  };

  const kpiCards: Array<{
    key: StatusFilter;
    label: string;
    value: number;
    icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
    iconBoxStyle: React.CSSProperties;
    iconColor: string;
  }> = [
    {
      key: 'ALL',
      label: 'TOTAL REPORTS',
      value: totalCount,
      icon: ClipboardList,
      iconBoxStyle: { width: 42, height: 42, background: '#063626', borderRadius: 8 },
      iconColor: '#FFFFFF',
    },
    {
      key: 'Open',
      label: 'OPEN INCIDENTS',
      value: openCount,
      icon: AlertCircle,
      iconBoxStyle: { width: 40, height: 40, background: '#F1F5F9', borderRadius: 8 },
      iconColor: '#64748B',
    },
    {
      key: 'Pending Verification',
      label: 'PENDING VERIFICATION',
      value: pendingCount,
      icon: ShieldCheck,
      iconBoxStyle: { width: 40, height: 40, background: '#F1F5F9', borderRadius: 8 },
      iconColor: '#64748B',
    },
    {
      key: 'Returned',
      label: 'RETURNED',
      value: returnedCount,
      icon: Undo2,
      iconBoxStyle: { width: 40, height: 40, background: '#F1F5F9', borderRadius: 8 },
      iconColor: '#64748B',
    },
    {
      key: 'Closed',
      label: 'CLOSED INCIDENTS',
      value: closedCount,
      icon: CheckCircle2,
      iconBoxStyle: { width: 40, height: 40, background: '#F1F5F9', borderRadius: 8 },
      iconColor: '#64748B',
    },
  ];

  return (
    <div className="flex w-full animate-fade-in flex-1 flex-col">
      <section
        className="flex flex-wrap items-center justify-between gap-3"
        style={{ background: '#063626', borderRadius: 12, padding: '16px 20px', width: '100%', boxShadow: '0 4px 12px rgba(6, 54, 38, 0.14)' }}
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center text-white"
            style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 8, width: 40, height: 40 }}
          >
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[16.5px] font-bold tracking-tight text-white">
              Incident Report
            </h3>
            <p className="truncate text-[12.5px]" style={{ color: '#CBD5E1' }}>
              Record and manage workplace incident reports, injury records, and investigations.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            title="Refresh list"
            aria-label="Refresh list"
            className="flex items-center justify-center rounded-full text-white transition hover:bg-white/20 active:scale-[0.98] transition-transform duration-150"
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'rgba(255,255,255,0.12)',
            }}
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => void handleExportExcel().catch(() => undefined)}
            title="Export styled Excel report"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-[14px] text-[13px] font-semibold transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
            style={{ height: 36, background: '#FFFFFF', color: '#063626', fontWeight: 600 }}
          >
            <FileSpreadsheet className="h-4 w-4 text-[#0D9488]" />
            <span>Export Report</span>
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-[14px] text-[13px] transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
            style={{ height: 36, background: '#FFFFFF', color: '#063626', fontWeight: 700 }}
          >
            <Plus className="h-4 w-4" />
            <span>Incident Report</span>
          </button>
        </div>
      </section>

      <div
        style={{
          flex: '1 1 auto',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#FFFFFF',
          border: '1px solid #CBD5E1',
          borderRadius: '18px',
          padding: '20px',
          boxShadow: '0 6px 24px rgba(15, 23, 42, 0.07)',
          marginTop: 14,
          minWidth: 0,
          minHeight: 0,
          overflowY: 'auto',
        }}
      >
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, margin: '0 0 12px' }}>
        {kpiCards.map((card) => {
          const isActive = statusFilter === card.key;
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatusFilter(card.key)}
              aria-pressed={isActive}
              className={`flex cursor-pointer items-center gap-3.5 text-left transition-all duration-200 active:scale-[0.98] ${
                isActive
                  ? 'border-[1.5px] border-[#063626] bg-[#EDF7F1]'
                  : 'border border-[#E2E8F0] bg-white hover:border-[#063626]/40 hover:bg-[#F8FAFC]'
              }`}
              style={{
                borderRadius: 12,
                padding: '14px 18px',
                boxShadow: isActive ? '0 2px 8px rgba(6, 54, 38, 0.08)' : undefined,
              }}
            >
              <span
                className="flex shrink-0 items-center justify-center"
                style={
                  isActive
                    ? { width: 38, height: 38, borderRadius: 10, backgroundColor: '#063626', color: '#FFFFFF' }
                    : { width: 38, height: 38, borderRadius: 10, backgroundColor: '#F1F5F9', color: '#063626' }
                }
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[20px] font-extrabold leading-tight text-[#0F172A]">
                  {card.value}
                </span>
                <span
                  className="truncate text-[10.5px] font-bold uppercase"
                  style={{ color: '#475569', letterSpacing: '0.05em' }}
                >
                  {card.label}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <section
        className="records-table overflow-hidden bg-white"
        style={{
          background: '#FFFFFF',
          borderRadius: 10,
          border: '1px solid #E2E8F0',
        }}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAF9] text-[13px] font-bold uppercase tracking-wider text-slate-600">
                <th className={`${thCls} text-center`}>S.No</th>
                <th className={thCls}>
                  Incident ID
                  <ThFilterButton
                    label="Incident ID"
                    active={Boolean(colFilters['Incident ID'])}
                    open={openColFilter === 'Incident ID'}
                    onToggle={() => toggleColFilter('Incident ID')}
                  >
                    <TextFilterPopover
                      value={colFilters['Incident ID'] || ''}
                      placeholder="Filter..."
                      onLiveChange={(v) => applyColFilterLive('Incident ID', v)} onApply={(v) => applyColFilter('Incident ID', v)}
                    />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Date
                  <ThFilterButton
                    label="Date"
                    active={Boolean(colFilters['Date'])}
                    open={openColFilter === 'Date'}
                    onToggle={() => toggleColFilter('Date')}
                  >
                    <TextFilterPopover
                      type="date"
                      value={colFilters['Date'] || ''}
                      onLiveChange={(v) => applyColFilterLive('Date', v)} onApply={(v) => applyColFilter('Date', v)}
                    />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Site
                  <ThFilterButton
                    label="Site"
                    active={Boolean(colFilters['Site'])}
                    open={openColFilter === 'Site'}
                    onToggle={() => toggleColFilter('Site')}
                  >
                    <SelectFilterPopover
                      options={siteOptions}
                      value={colFilters['Site'] || ''}
                      onApply={(v) => applyColFilter('Site', v)}
                    />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>
                  Category / Cause
                  <ThFilterButton
                    label="Category / Cause"
                    active={Boolean(colFilters['Category / Cause'])}
                    open={openColFilter === 'Category / Cause'}
                    onToggle={() => toggleColFilter('Category / Cause')}
                  >
                    <SelectFilterPopover
                      options={causeOptions}
                      value={colFilters['Category / Cause'] || ''}
                      onApply={(v) => applyColFilter('Category / Cause', v)}
                    />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>
                  Severity
                  <ThFilterButton
                    label="Severity"
                    active={Boolean(colFilters['Severity'])}
                    open={openColFilter === 'Severity'}
                    onToggle={() => toggleColFilter('Severity')}
                  >
                    <SelectFilterPopover
                      options={severityOptions}
                      value={colFilters['Severity'] || ''}
                      onApply={(v) => applyColFilter('Severity', v)}
                    />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>
                  Status
                  <ThFilterButton
                    label="Status"
                    active={Boolean(colFilters['Status'])}
                    open={openColFilter === 'Status'}
                    onToggle={() => toggleColFilter('Status')}
                  >
                    <SelectFilterPopover
                      options={['Open', 'Pending Verification', 'Returned', 'Closed']}
                      value={colFilters['Status'] || ''}
                      onApply={(v) => applyColFilter('Status', v)}
                    />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {pagedRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, idx) => {
                  const status = statusOf(rec);
                  const severity = severityOf(rec);
                  const isRecent = rec.id === latestAddedId;
                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onView(rec)}
                      className={`cursor-pointer transition-colors duration-150 ${
                        isRecent
                          ? 'animate-row-highlight border-t-2 border-emerald-400 bg-[#ECFDF5] hover:bg-emerald-100/70'
                          : 'bg-white hover:bg-[#F2FBF7]'
                      }`}
                    >
                      <td className="whitespace-nowrap px-[18px] py-[14px] text-center font-semibold text-slate-500">
                        {(safePage - 1) * PAGE_SIZE + idx + 1}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px] font-bold text-[#063626]">
                        {reportIdOf(rec)}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px] text-slate-700">
                        <div>{formatDate(rec.incidentDate || rec.occurrenceDate || rec.observationDate)}</div>
                        {rec.incidentTime || rec.occurrenceTime || rec.observationTime ? (
                          <div className="text-[11px] text-slate-400">
                            {String(rec.incidentTime || rec.occurrenceTime || rec.observationTime)}
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px]">
                        <span className="font-semibold text-slate-900">
                          {String(rec.siteLocation || '—')}
                        </span>
                        {rec.location || rec.zone || rec.exactLocation || rec.workArea ? (
                          <div className="text-[11px] text-slate-500">
                            {String(rec.location || rec.zone || rec.exactLocation || rec.workArea)}
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px] text-center font-medium text-slate-700">
                        {causeOf(rec) || '—'}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px] text-center">
                        <span
                          className="text-[12px] font-extrabold uppercase"
                          style={{ color: severityTextColor(severity), letterSpacing: '0.03em' }}
                        >
                          {severity || '—'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px] text-center">
                        <span
                          className="inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold"
                          style={statusBadgeStyle(status)}
                        >
                          {status}
                        </span>
                      </td>
                      <td
                        className="whitespace-nowrap px-[18px] py-[14px] text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="relative inline-flex" data-irmenu>
                          <button
                            type="button"
                            title="More actions"
                            aria-label="More actions"
                            aria-expanded={openMenuId === rec.id}
                            onClick={() => setOpenMenuId((prev) => (prev === rec.id ? null : rec.id))}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-[#063626]"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                          {openMenuId === rec.id && (
                            <>
                              <span
                                className="fixed inset-0 z-40 cursor-default"
                                onClick={() => setOpenMenuId(null)}
                              />
                              <span className="absolute right-0 top-full z-50 mt-1 block w-44 rounded-xl border border-[#E2E8F0] bg-white p-1 text-left shadow-xl">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onView(rec);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
                                >
                                  <Eye className="h-3.5 w-3.5" /> View
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onEdit(rec);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
                                >
                                  <Pencil className="h-3.5 w-3.5" /> Edit
                                </button>
                                {status !== 'Closed' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onMarkClosed(rec);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Closed
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onDelete(rec.id);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-semibold text-rose-600 transition hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Delete
                                </button>
                              </span>
                            </>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div
          className="flex items-center justify-end gap-1"
          style={{ borderTop: '1px solid #E2E8F0', padding: '12px 18px', marginTop: 'auto' }}
        >
          <button
            type="button"
            title="Previous page"
            aria-label="Previous page"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          {Array.from({ length: pageCount }, (_, i) => i + 1).map((pageNumber) => (
            <button
              key={pageNumber}
              type="button"
              onClick={() => setPage(pageNumber)}
              aria-current={pageNumber === safePage ? 'page' : undefined}
              className="inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[13px] font-semibold transition"
              style={
                pageNumber === safePage
                  ? { border: '1px solid #063626', color: '#063626', background: '#FFFFFF' }
                  : { border: '1px solid transparent', color: '#64748B' }
              }
            >
              {pageNumber}
            </button>
          ))}
          <button
            type="button"
            title="Next page"
            aria-label="Next page"
            disabled={safePage >= pageCount}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>
      </div>
    </div>
  );
};

export default IncidentReportPage;
