import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  MessageSquare,
  Pencil,
  QrCode,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import { KpiCardRow, ModuleBanner } from '../../shared/components/dashboard/ModuleBanner';
import {
  RowActionMenu,
  SelectFilterPopover,
  TablePaginationFooter,
  TextFilterPopover,
  ThFilterButton,
  thCls,
  useCloseHeaderFilter,
} from '../../shared/components/dashboard/RecordsToolbar';
import { EmptyTableState } from '../../shared/components/common/EmptyTableState';
import { exportToSustain360Excel } from '../../shared/utils/styledExcelExport';

const PAGE_SIZE = 10;

interface GrievanceManagementPageProps {
  records: EsgRecord[];
  onAdd: () => void;
  onView: (record: EsgRecord) => void;
  onEdit: (record: EsgRecord) => void;
  onDelete: (id: string) => void;
  onSyncExternalRecords?: (records: EsgRecord[]) => void;
}

const STATUS_ORDER = [
  'Open',
  'Acknowledged',
  'In Progress',
  'Pending Employee Response',
  'Escalated',
  'Resolved',
  'Closed',
];

const statusBadge = (status: string): string => {
  switch (status) {
    case 'Open':
      return 'bg-[#EEF2FF] text-[#4F46E5]';
    case 'Acknowledged':
      return 'bg-[#EEF2FF] text-[#4F46E5]';
    case 'In Progress':
      return 'bg-[#EEF2FF] text-[#4F46E5]';
    case 'Pending Employee Response':
      return 'bg-[#EEF2FF] text-[#4F46E5]';
    case 'Escalated':
      return 'bg-rose-100 text-rose-800';
    case 'Resolved':
      return 'bg-[#DCFCE7] text-[#15803D]';
    case 'Closed':
      return 'bg-[#DCFCE7] text-[#15803D]';
    default:
      return 'bg-slate-100 text-slate-700';
  }
};

const priorityBadge = (priority: string): string => {
  switch (priority) {
    case 'Critical':
      return 'bg-rose-100 text-rose-800';
    case 'High':
      return 'bg-orange-100 text-orange-800';
    case 'Medium':
      return 'bg-sky-100 text-sky-800';
    default:
      return 'bg-slate-100 text-slate-700';
  }
};

const formatDate = (value: unknown): string => {
  const str = String(value || '');
  if (!str) return '—';
  const date = new Date(str);
  if (Number.isNaN(date.getTime())) return str;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const timeOf = (rec: EsgRecord): number => {
  const t = new Date(String(rec.grievanceDate || rec.createdAt || '')).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export const GrievanceManagementPage: React.FC<GrievanceManagementPageProps> = ({
  records,
  onAdd,
  onView,
  onEdit,
  onDelete,
  onSyncExternalRecords,
}) => {
  const grievances = useMemo(
    () =>
      (records || [])
        .filter((r) => r.subModuleCode === 'POSH.G' || r.grievanceId)
        .sort((a, b) => timeOf(b) - timeOf(a)),
    [records]
  );

  const [idQuery, setIdQuery] = useState('');
  const [employeeQuery, setEmployeeQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeKpi, setActiveKpi] = useState(0);
  const [dueDateFilter, setDueDateFilter] = useState('');
  const [grievanceDateFilter, setGrievanceDateFilter] = useState('');
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [detectedIp, setDetectedIp] = useState('');
  const syncHandlerRef = useRef(onSyncExternalRecords);
  syncHandlerRef.current = onSyncExternalRecords;
  useCloseHeaderFilter(Boolean(openFilter), () => setOpenFilter(null));
  const toggleFilter = (col: string) =>
    setOpenFilter((prev) => (prev === col ? null : col));

  const visibleGrievances = useMemo(
    () =>
      grievances.filter((rec) => {
        if (
          idQuery &&
          !String(rec.grievanceId || '').toLowerCase().includes(idQuery.toLowerCase())
        )
          return false;
        if (
          employeeQuery &&
          !String(rec.employeeName || '').toLowerCase().includes(employeeQuery.toLowerCase())
        )
          return false;
        if (categoryFilter && String(rec.grievanceCategory || '') !== categoryFilter)
          return false;
        if (priorityFilter && String(rec.priority || '') !== priorityFilter) return false;
        if (statusFilter && String(rec.grievanceStatus || 'Open') !== statusFilter)
          return false;
        if (dueDateFilter && String(rec.dueDate || '').slice(0, 10) !== dueDateFilter)
          return false;
        if (
          grievanceDateFilter &&
          String(rec.grievanceDate || rec.createdAt || '').slice(0, 10) !== grievanceDateFilter
        )
          return false;
        return true;
      }),
    [grievances, idQuery, employeeQuery, categoryFilter, priorityFilter, statusFilter, dueDateFilter, grievanceDateFilter]
  );

  const categoryOptions = useMemo(
    () =>
      Array.from(
        new Set(grievances.map((r) => String(r.grievanceCategory || '')).filter(Boolean))
      ).sort(),
    [grievances]
  );
  const priorityOptions = useMemo(
    () =>
      Array.from(
        new Set(grievances.map((r) => String(r.priority || '')).filter(Boolean))
      ).sort(),
    [grievances]
  );

  const stats = useMemo(() => {
    const total = grievances.length;
    const open = grievances.filter((r) =>
      ['Open', 'Acknowledged'].includes(String(r.grievanceStatus || ''))
    ).length;
    const inProgress = grievances.filter((r) =>
      ['In Progress', 'Pending Employee Response', 'Escalated'].includes(String(r.grievanceStatus || ''))
    ).length;
    const resolved = grievances.filter((r) =>
      ['Resolved', 'Closed'].includes(String(r.grievanceStatus || ''))
    ).length;
    const today = new Date().toISOString().slice(0, 10);
    const overdue = grievances.filter((r) => {
      const due = String(r.dueDate || '').slice(0, 10);
      const status = String(r.grievanceStatus || '');
      return due && due < today && status !== 'Resolved' && status !== 'Closed';
    }).length;
    return { total, open, inProgress, resolved, overdue };
  }, [grievances]);

  const statusBreakdown = useMemo(
    () =>
      STATUS_ORDER.map((status) => ({
        status,
        count: grievances.filter((r) => String(r.grievanceStatus || 'Open') === status).length,
      })).filter((s) => s.count > 0),
    [grievances]
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    grievances.forEach((r) => {
      const cat = String(r.grievanceCategory || 'Other');
      map.set(cat, (map.get(cat) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);
  }, [grievances]);

  const kpis = [
    { label: 'Total Grievances', value: stats.total, icon: MessageSquare, bg: '#DCFCE7', color: '#059669' },
    { label: 'Open', value: stats.open, icon: Clock, bg: '#DBEAFE', color: '#2563EB' },
    { label: 'In Progress', value: stats.inProgress, icon: RefreshCw, bg: '#FEF3C7', color: '#D97706' },
    { label: 'Resolved', value: stats.resolved, icon: CheckCircle2, bg: '#CCFBF1', color: '#0D9488' },
  ];

  const bar = (count: number) => {
    const pct = stats.total > 0 ? Math.round((count / stats.total) * 100) : 0;
    return (
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-[#0A3C2D] transition-all duration-300" style={{ width: `${pct}%` }} />
      </div>
    );
  };

  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [idQuery, employeeQuery, grievanceDateFilter, dueDateFilter, categoryFilter, priorityFilter, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(visibleGrievances.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = visibleGrievances.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const qrLink = useMemo(
    () =>
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}#mobile-grievance`
        : '#mobile-grievance',
    []
  );
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const qrPort =
    typeof window !== 'undefined' && window.location.port ? window.location.port : '5173';
  const effectiveQrLink =
    isLocalhost && detectedIp
      ? `http://${detectedIp}:${qrPort}/#mobile-grievance`
      : qrLink;

  useEffect(() => {
    if (!qrOpen || !isLocalhost) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/lan-ip');
        if (!res.ok) return;
        const data = (await res.json()) as { primary?: string };
        if (!cancelled && data.primary) setDetectedIp(data.primary);
      } catch {
        // The current origin remains a fallback.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [qrOpen, isLocalhost]);

  useEffect(() => {
    if (!qrOpen) return;
    let cancelled = false;
    QRCode.toDataURL(effectiveQrLink, {
      width: 240,
      margin: 4,
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [qrOpen, effectiveQrLink]);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch('/api/grievance-sync');
        if (!res.ok) return;
        const data = (await res.json()) as unknown;
        const items = (
          Array.isArray(data)
            ? data
            : Array.isArray((data as { items?: unknown })?.items)
              ? (data as { items: unknown[] }).items
              : []
        ) as EsgRecord[];
        if (!cancelled && items.length > 0) syncHandlerRef.current?.(items);
      } catch {
        // Ignore temporary polling failures.
      }
    };
    void poll();
    const interval = window.setInterval(() => void poll(), 2000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  const handleExportExcel = async () => {
    const headers = [
      'Grievance ID',
      'Date',
      'Employee Name',
      'Employee ID',
      'Department',
      'Category',
      'Priority',
      'Status',
      'Due Date',
    ];
    const rows = visibleGrievances.map((rec) => [
      String(rec.grievanceId || '—'),
      formatDate(rec.grievanceDate || rec.createdAt),
      String(rec.employeeName || '—'),
      String(rec.employeeId || '—'),
      String(rec.department || '—'),
      String(rec.grievanceCategory || '—'),
      String(rec.priority || '—'),
      String(rec.grievanceStatus || 'Open'),
      formatDate(rec.dueDate),
    ]);
    await exportToSustain360Excel('Grievance Management', 'Grievance_Management', headers, rows);
  };

  return (
    <div className="flex w-full animate-fade-in flex-1 flex-col">
      <ModuleBanner
        title="Grievance Management"
        subtitle={`Employee grievance monitoring — ${stats.total} grievance${stats.total === 1 ? '' : 's'} tracked`}
        icon={MessageSquare}
        addLabel="Register Grievance"
        onAdd={onAdd}
        onExportExcel={() => void handleExportExcel().catch(() => undefined)}
        onGenerateQr={() => setQrOpen(true)}
        generateQrLabel="GenerateQR"
      />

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
        <KpiCardRow
          cards={kpis}
          activeIndex={activeKpi}
          onSelect={(idx) => {
            setActiveKpi(idx);
            setStatusFilter(['', 'Open', 'In Progress', 'Resolved'][idx] ?? '');
          }}
        />

      {/* Overdue Alert */}
      {stats.overdue > 0 && (
        <section className="mb-3 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4">
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600" />
          <p className="text-sm text-rose-800">
            <strong>{stats.overdue}</strong> grievance{stats.overdue === 1 ? ' is' : 's are'} past the due date and still open. Please review the overdue items below.
          </p>
        </section>
      )}

      {/* Recent Grievances */}
      <section className="records-table w-full overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr>
                <th className={thCls}>
                  Grievance ID
                  <ThFilterButton label="Grievance ID" active={Boolean(idQuery)} open={openFilter === 'grievanceId'} onToggle={() => toggleFilter('grievanceId')}>
                    <TextFilterPopover value={idQuery} placeholder="Filter..." onLiveChange={(v) => setIdQuery(v)} onApply={(v) => { setIdQuery(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Date
                  <ThFilterButton label="Date" active={Boolean(grievanceDateFilter)} open={openFilter === 'date'} onToggle={() => toggleFilter('date')}>
                    <TextFilterPopover type="date" value={grievanceDateFilter} onLiveChange={(v) => setGrievanceDateFilter(v)} onApply={(v) => { setGrievanceDateFilter(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Employee
                  <ThFilterButton label="Employee" active={Boolean(employeeQuery)} open={openFilter === 'employee'} onToggle={() => toggleFilter('employee')}>
                    <TextFilterPopover value={employeeQuery} placeholder="Filter..." onLiveChange={(v) => setEmployeeQuery(v)} onApply={(v) => { setEmployeeQuery(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Category
                  <ThFilterButton label="Category" active={Boolean(categoryFilter)} open={openFilter === 'category'} onToggle={() => toggleFilter('category')}>
                    <SelectFilterPopover options={categoryOptions} value={categoryFilter} onApply={(v) => { setCategoryFilter(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Priority
                  <ThFilterButton label="Priority" active={Boolean(priorityFilter)} open={openFilter === 'priority'} onToggle={() => toggleFilter('priority')}>
                    <SelectFilterPopover options={priorityOptions} value={priorityFilter} onApply={(v) => { setPriorityFilter(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Status
                  <ThFilterButton label="Status" active={Boolean(statusFilter)} open={openFilter === 'status'} onToggle={() => toggleFilter('status')}>
                    <SelectFilterPopover options={STATUS_ORDER} value={statusFilter} onApply={(v) => { setStatusFilter(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Due Date
                  <ThFilterButton label="Due Date" active={Boolean(dueDateFilter)} open={openFilter === 'dueDate'} onToggle={() => toggleFilter('dueDate')}>
                    <TextFilterPopover type="date" value={dueDateFilter} onLiveChange={(v) => setDueDateFilter(v)} onApply={(v) => { setDueDateFilter(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleGrievances.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec) => {
                  const status = String(rec.grievanceStatus || 'Open');
                  const due = String(rec.dueDate || '').slice(0, 10);
                  const today = new Date().toISOString().slice(0, 10);
                  const isOverdue = due && due < today && status !== 'Resolved' && status !== 'Closed';
                  return (
                    <tr key={rec.id} className="border-b border-slate-50 bg-white transition hover:bg-[#F2FBF7] last:border-b-0">
                      <td className="whitespace-nowrap px-[18px] py-[14px] font-mono text-xs font-semibold text-slate-900">
                        {String(rec.grievanceId || '—')}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px] text-slate-600">{formatDate(rec.grievanceDate || rec.createdAt)}</td>
                      <td className="px-[18px] py-[14px] text-slate-900">
                        <div className="font-medium">{String(rec.employeeName || '—')}</div>
                        {rec.department ? <div className="text-[11px] text-slate-500">{String(rec.department)}</div> : null}
                      </td>
                      <td className="px-[18px] py-[14px] text-slate-600">{String(rec.grievanceCategory || '—')}</td>
                      <td className="px-[18px] py-[14px]">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${priorityBadge(String(rec.priority || ''))}`}>
                          {String(rec.priority || '—')}
                        </span>
                      </td>
                      <td className="px-[18px] py-[14px]">
                        <span className={`inline-flex items-center px-[14px] py-[4px] rounded-full text-[12px] font-bold ${statusBadge(status)}`}>
                          {status}
                        </span>
                      </td>
                      <td className={`whitespace-nowrap px-[18px] py-[14px] ${isOverdue ? 'font-semibold text-rose-600' : 'text-slate-600'}`}>
                        {formatDate(rec.dueDate)}
                      </td>
                      <td className="px-[18px] py-[14px] text-center">
                        <RowActionMenu
                          items={[
                            { label: 'View', icon: Eye, onClick: () => onView(rec) },
                            { label: 'Edit', icon: Pencil, onClick: () => onEdit(rec) },
                            {
                              label: 'Delete',
                              icon: Trash2,
                              danger: true,
                              onClick: () => {
                                if (window.confirm(`Remove grievance ${String(rec.grievanceId || '')}?`)) {
                                  onDelete(rec.id);
                                }
                              },
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {visibleGrievances.length > 0 && (
          <TablePaginationFooter page={safePage} pageCount={pageCount} onPageChange={setPage} />
        )}
      </section>

      {/* Breakdowns */}
      {stats.total > 0 && (
        <section className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card-sm">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500 mb-4">By Status</h3>
            <div className="space-y-3">
              {statusBreakdown.map((s) => (
                <div key={s.status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className={`inline-flex items-center px-[14px] py-[4px] rounded-full text-[12px] font-bold ${statusBadge(s.status)}`}>
                      {s.status}
                    </span>
                    <span className="font-semibold text-slate-900">{s.count}</span>
                  </div>
                  {bar(s.count)}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card-sm">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-500 mb-4">By Category</h3>
            <div className="space-y-3">
              {categoryBreakdown.map((c) => (
                <div key={c.category} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-700">{c.category}</span>
                    <span className="font-semibold text-slate-900">{c.count}</span>
                  </div>
                  {bar(c.count)}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      </div>

      {qrOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center px-4"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(3px)' }}
          onClick={() => setQrOpen(false)}
        >
          <div
            className="w-full bg-white"
            style={{
              maxWidth: 460,
              border: '1px solid #CBD5E1',
              borderRadius: 16,
              padding: 24,
              boxShadow: '0 20px 50px rgba(15, 23, 42, 0.18)',
            }}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Generate Grievance QR Code"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#E6F7F4] text-[#0D9488]"
                >
                  <QrCode className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-[16px] font-bold text-[#0F172A]">Generate Grievance QR Code</h3>
                  <p className="mt-0.5 text-[12.5px] text-[#64748B]">
                    Employees can submit grievances securely from their phones
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                aria-label="Close QR modal"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#64748B] hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              className="mt-5 rounded-[14px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-6 text-center"
            >
              <p className="mb-4 text-[13.5px] font-bold text-[#0F172A]">
                Scan QR Code to Submit Grievance
              </p>
              {qrDataUrl ? (
                <span className="inline-flex items-center justify-center rounded-[14px] bg-white p-4 shadow-[0_6px_20px_rgba(15,23,42,0.08)]">
                  <img
                    src={qrDataUrl}
                    alt="QR code for grievance submission"
                    className="block h-[220px] w-[220px] bg-white"
                  />
                </span>
              ) : (
                <div className="flex h-[252px] items-center justify-center text-[12.5px] text-slate-400">
                  Generating QR…
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                className="h-9 rounded-lg border border-[#CBD5E1] px-4 text-[13px] font-semibold text-[#334155]"
              >
                Close
              </button>
              <button
                type="button"
                disabled={!qrDataUrl}
                onClick={() => {
                  if (!qrDataUrl) return;
                  const link = document.createElement('a');
                  link.href = qrDataUrl;
                  link.download = 'SUSTAIN_360_Mobile_Grievance_QR.png';
                  link.click();
                }}
                className="h-9 rounded-lg bg-[#063626] px-4 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Download
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GrievanceManagementPage;
