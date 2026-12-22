import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  MessageSquare,
  Pencil,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import { KpiCardRow, ModuleBanner } from '../../shared/components/dashboard/ModuleBanner';
import {
  RowActionMenu,
  TablePaginationFooter,
  thCls,
} from '../../shared/components/dashboard/RecordsToolbar';
import { EmptyTableState } from '../../shared/components/common/EmptyTableState';
import { exportToSustain360Excel } from '../../shared/utils/styledExcelExport';
import { EmployeeSearchInput } from '../employee-welfare/EmployeeSearchInput';
import { AnimatedSelect } from '../../shared/components/common/AnimatedSelect';

const PAGE_SIZE = 10;

const DEPARTMENTS = ['HSE & Safety', 'Operations', 'HR', 'Maintenance', 'Admin'];
const CATEGORIES = [
  'Salary / Payroll',
  'Working Conditions',
  'Harassment / Behavior',
  'Safety Concern',
  'Discrimination',
  'Management / Policy',
  'Other',
];
const STATUSES = ['Open', 'In Progress', 'Resolved / Closed'];

interface GrievanceManagementPageProps {
  records: EsgRecord[];
  employeeRecords: EsgRecord[];
  onSave: (record: EsgRecord, isEdit: boolean) => void;
  onDelete: (id: string) => void;
  onSyncExternalRecords?: (records: EsgRecord[]) => void;
}

interface GrievanceFormState {
  employeeName: string;
  isAnonymous: boolean;
  department: string;
  category: string;
  dateReported: string;
  description: string;
  status: string;
}

const canonicalStatus = (value: unknown): string => {
  const status = String(value || 'Open');
  if (status === 'Open' || status === 'Acknowledged') return 'Open';
  if (
    status === 'In Progress' ||
    status === 'Pending Employee Response' ||
    status === 'Escalated'
  )
    return 'In Progress';
  if (
    status === 'Resolved' ||
    status === 'Closed' ||
    status === 'Resolved / Closed'
  )
    return 'Resolved / Closed';
  return status;
};

const statusBadge = (status: string): string => {
  switch (status) {
    case 'Open':
      return 'bg-[#FEF3C7] text-[#92400E]';
    case 'In Progress':
      return 'bg-[#DBEAFE] text-[#1D4ED8]';
    case 'Resolved / Closed':
      return 'bg-[#DCFCE7] text-[#15803D]';
    default:
      return 'bg-slate-100 text-slate-700';
  }
};

const formatDate = (value: unknown): string => {
  const str = String(value || '');
  if (!str) return '—';
  const date = new Date(str);
  if (Number.isNaN(date.getTime())) return str;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const timeOf = (rec: EsgRecord): number => {
  const t = new Date(String(rec.grievanceDate || rec.createdAt || '')).getTime();
  return Number.isNaN(t) ? 0 : t;
};

const nextGrievanceId = (list: EsgRecord[]): string => {
  let max = 0;
  let width = 3;
  list.forEach((rec) => {
    const match = String(rec.grievanceId || '').match(/^GRV-(\d+)$/i);
    if (match) {
      const numeric = Number(match[1]);
      if (Number.isFinite(numeric)) {
        max = Math.max(max, numeric);
        width = Math.max(width, match[1].length);
      }
    }
  });
  return `GRV-${String(max + 1).padStart(width, '0')}`;
};

const emptyForm = (): GrievanceFormState => ({
  employeeName: '',
  isAnonymous: false,
  department: '',
  category: '',
  dateReported: new Date().toISOString().slice(0, 10),
  description: '',
  status: 'Open',
});

export const GrievanceManagementPage: React.FC<GrievanceManagementPageProps> = ({
  records,
  employeeRecords,
  onSave,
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

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [activeKpi, setActiveKpi] = useState(0);
  const [page, setPage] = useState(1);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EsgRecord | null>(null);
  const [form, setForm] = useState<GrievanceFormState>(emptyForm);
  const [selectedEmployee, setSelectedEmployee] = useState<EsgRecord | null>(null);
  const [formError, setFormError] = useState('');
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrDownloadOpen, setQrDownloadOpen] = useState(false);
  const [detectedIp, setDetectedIp] = useState('');
  const syncHandlerRef = useRef(onSyncExternalRecords);
  syncHandlerRef.current = onSyncExternalRecords;

  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const qrPort =
    typeof window !== 'undefined' && window.location.port ? window.location.port : '5173';
  const qrLink = useMemo(
    () =>
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}#mobile-grievance`
        : '#mobile-grievance',
    []
  );
  const effectiveQrLink =
    isLocalhost && detectedIp
      ? `http://${detectedIp}:${qrPort}/#mobile-grievance`
      : qrLink;

  // Auto-detect the laptop Wi-Fi IP from the Vite dev middleware so the QR works
  // without manual IP entry (a localhost QR can never resolve on a phone).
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
        // QR falls back to the current origin link.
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

  const visibleGrievances = useMemo(() => {
    const q = query.trim().toLowerCase();
    return grievances.filter((rec) => {
      const status = canonicalStatus(rec.grievanceStatus);
      if (statusFilter !== 'All' && status !== statusFilter) return false;
      if (!q) return true;
      return [
        rec.grievanceId,
        rec.employeeName,
        rec.department,
        rec.grievanceCategory,
        rec.grievanceDescription,
      ].some((value) => String(value || '').toLowerCase().includes(q));
    });
  }, [grievances, query, statusFilter]);

  const stats = useMemo(() => {
    const total = grievances.length;
    const open = grievances.filter(
      (r) => canonicalStatus(r.grievanceStatus) === 'Open'
    ).length;
    const inProgress = grievances.filter(
      (r) => canonicalStatus(r.grievanceStatus) === 'In Progress'
    ).length;
    const resolved = grievances.filter(
      (r) => canonicalStatus(r.grievanceStatus) === 'Resolved / Closed'
    ).length;
    return { total, open, inProgress, resolved };
  }, [grievances]);

  const kpis = [
    { label: 'Total Grievances', value: stats.total, icon: MessageSquare, bg: '#EEF2FF', color: '#4F46E5' },
    { label: 'Open Cases', value: stats.open, icon: Clock, bg: '#FEF3C7', color: '#B45309' },
    { label: 'In Progress', value: stats.inProgress, icon: RefreshCw, bg: '#DBEAFE', color: '#1D4ED8' },
    { label: 'Resolved / Closed', value: stats.resolved, icon: CheckCircle2, bg: '#DCFCE7', color: '#15803D' },
  ];
  const kpiFilters = ['', 'Open', 'In Progress', 'Resolved / Closed'];

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter]);

  useEffect(() => {
    if (!isFormOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFormOpen(false);
        setEditingRecord(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isFormOpen]);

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

  const pageCount = Math.max(1, Math.ceil(visibleGrievances.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = visibleGrievances.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const departmentOptions = useMemo(() => {
    const options = new Set(DEPARTMENTS);
    if (form.department) options.add(form.department);
    return Array.from(options);
  }, [form.department]);

  const categoryOptions = useMemo(() => {
    const options = new Set(CATEGORIES);
    if (form.category) options.add(form.category);
    return Array.from(options);
  }, [form.category]);

  const statusOptions = useMemo(() => {
    const options = new Set(STATUSES);
    if (form.status) options.add(form.status);
    return Array.from(options);
  }, [form.status]);

  const previewId = editingRecord?.grievanceId || nextGrievanceId(records);

  const openAdd = () => {
    setEditingRecord(null);
    setForm(emptyForm());
    setFormError('');
    setSelectedEmployee(null);
    setIsFormOpen(true);
  };

  const openEdit = (rec: EsgRecord) => {
    const name = String(rec.employeeName || '');
    const emp = employeeRecords.find(
      (e) => String(e.fullName || e.employeeName || '').trim() === name.trim()
    );
    setSelectedEmployee(emp || null);
    setEditingRecord(rec);
    setForm({
      employeeName: name,
      isAnonymous:
        String(rec.isAnonymous).toLowerCase() === 'true' ||
        name.toLowerCase() === 'anonymous',
      department: String(rec.department || ''),
      category: String(rec.grievanceCategory || ''),
      dateReported: String(rec.grievanceDate || rec.createdAt || '').slice(0, 10),
      description: String(rec.grievanceDescription || ''),
      status: canonicalStatus(rec.grievanceStatus),
    });
    setFormError('');
    setIsFormOpen(true);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.department) {
      setFormError('Department / Site is required.');
      return;
    }
    if (!form.category) {
      setFormError('Grievance Category is required.');
      return;
    }
    if (!form.dateReported) {
      setFormError('Date Reported is required.');
      return;
    }
    if (!form.description.trim()) {
      setFormError('Description is required.');
      return;
    }
    if (!form.status) {
      setFormError('Status is required.');
      return;
    }
    if (!form.isAnonymous && !form.employeeName.trim()) {
      setFormError('Employee Name is required, or select Anonymous.');
      return;
    }

    // Auto-fill Department from the selected employee record when possible
    const resolvedDepartment =
      form.department || (selectedEmployee ? String(selectedEmployee.department || '') : '');
    if (!resolvedDepartment) {
      setFormError('Department / Site is required.');
      return;
    }

    const now = new Date();
    const isEdit = Boolean(editingRecord);
    const record: EsgRecord = {
      ...(editingRecord || {}),
      id: editingRecord?.id || `posh-grievance-${Date.now()}`,
      createdAt: editingRecord?.createdAt || now.toISOString(),
      subModuleCode: 'POSH.G',
      grievanceId: editingRecord?.grievanceId || nextGrievanceId(records),
      grievanceDate: form.dateReported,
      employeeName: form.isAnonymous ? 'Anonymous' : form.employeeName.trim(),
      isAnonymous: form.isAnonymous ? 'true' : 'false',
      department: resolvedDepartment,
      grievanceCategory: form.category,
      grievanceDescription: form.description.trim(),
      grievanceStatus: form.status,
      status: form.status,
    };

    onSave(record, isEdit);
    setIsFormOpen(false);
    setEditingRecord(null);
    setForm(emptyForm());
    setFormError('');
  };

  const handleMarkClosed = (rec: EsgRecord) => {
    if (canonicalStatus(rec.grievanceStatus) === 'Resolved / Closed') return;
    onSave(
      {
        ...rec,
        grievanceStatus: 'Resolved / Closed',
        status: 'Resolved / Closed',
      },
      true
    );
  };

  const handleDelete = (rec: EsgRecord) => {
    if (window.confirm(`Remove grievance ${String(rec.grievanceId || '')}?`)) {
      onDelete(rec.id);
    }
  };

  const handleExportExcel = async () => {
    const headers = [
      'Grievance ID',
      'Employee Name',
      'Department / Site',
      'Grievance Category',
      'Date Reported',
      'Description',
      'Status',
    ];
    const rows = visibleGrievances.map((rec) => [
      String(rec.grievanceId || '—'),
      String(rec.employeeName || '—'),
      String(rec.department || '—'),
      String(rec.grievanceCategory || '—'),
      formatDate(rec.grievanceDate || rec.createdAt),
      String(rec.grievanceDescription || '—'),
      canonicalStatus(rec.grievanceStatus),
    ]);
    await exportToSustain360Excel(
      'Grievance Management',
      'Grievance_Management',
      headers,
      rows
    );
  };

  const handleDownloadQr = async (format: 'png' | 'svg' | 'pdf') => {
    setQrDownloadOpen(false);
    try {
      if (format === 'svg') {
        const svg = await QRCode.toString(effectiveQrLink, {
          type: 'svg',
          margin: 4,
          color: { dark: '#000000', light: '#FFFFFF' },
        });
        const blob = new Blob([String(svg)], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'SUSTAIN_360_Mobile_Grievance_QR.svg';
        a.click();
        URL.revokeObjectURL(url);
        return;
      }
      if (format === 'pdf') {
        const { jsPDF } = await import('jspdf');
        const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const img =
          qrDataUrl ||
          (await QRCode.toDataURL(effectiveQrLink, {
            width: 720,
            margin: 4,
            color: { dark: '#000000', light: '#FFFFFF' },
          }));
        doc.addImage(img, 'PNG', 60, 70, 90, 90);
        doc.save('SUSTAIN_360_Mobile_Grievance_QR.pdf');
        return;
      }
      if (!qrDataUrl) return;
      const a = document.createElement('a');
      a.href = qrDataUrl;
      a.download = 'SUSTAIN_360_Mobile_Grievance_QR.png';
      a.click();
    } catch {
      // Download unavailable — QR display remains usable on screen.
    }
  };

  return (
    <div className="flex w-full animate-fade-in flex-1 flex-col">
      <ModuleBanner
        title="Grievance Management"
        subtitle={`Employee grievance monitoring — ${stats.total} grievance${
          stats.total === 1 ? '' : 's'
        } tracked`}
        icon={MessageSquare}
        addLabel="Register Grievance"
        onAdd={openAdd}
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
            setStatusFilter(kpiFilters[idx] || 'All');
          }}
        />

        <section className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search ID, employee, department or category..."
              className="h-10 w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 text-[13px] text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:ring-2 focus:ring-[#063626]/15"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) => {
              const value = event.target.value;
              setStatusFilter(value);
              setActiveKpi(Math.max(0, kpiFilters.indexOf(value)));
            }}
            className="h-10 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold text-slate-700 outline-none transition focus:border-[#063626]"
          >
            <option value="All">All Statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </section>

        <section className="records-table w-full overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] border-collapse text-left text-[13px]">
              <thead>
                <tr>
                  <th className={thCls}>Grievance ID</th>
                  <th className={thCls}>Employee Name</th>
                  <th className={thCls}>Department / Site</th>
                  <th className={thCls}>Category</th>
                  <th className={thCls}>Date Reported</th>
                  <th className={thCls}>Description</th>
                  <th className={thCls}>Status</th>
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
                    const status = canonicalStatus(rec.grievanceStatus);
                    const isAnonymous =
                      String(rec.isAnonymous).toLowerCase() === 'true' ||
                      String(rec.employeeName).toLowerCase() === 'anonymous';
                    return (
                      <tr
                        key={rec.id}
                        className="border-b border-slate-50 bg-white transition hover:bg-[#F2FBF7] last:border-b-0"
                      >
                        <td className="whitespace-nowrap px-[18px] py-[14px] font-mono text-xs font-semibold text-slate-900">
                          {String(rec.grievanceId || '—')}
                        </td>
                        <td className="px-[18px] py-[14px] text-slate-900">
                          <div className="font-medium">
                            {String(rec.employeeName || '—')}
                          </div>
                          {isAnonymous ? (
                            <div className="text-[11px] text-slate-500">
                              Anonymous submission
                            </div>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-slate-600">
                          {String(rec.department || '—')}
                        </td>
                        <td className="px-[18px] py-[14px] text-slate-600">
                          {String(rec.grievanceCategory || '—')}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-slate-600">
                          {formatDate(rec.grievanceDate || rec.createdAt)}
                        </td>
                        <td className="max-w-[320px] px-[18px] py-[14px] text-slate-600">
                          <p
                            className="truncate"
                            title={String(rec.grievanceDescription || '')}
                          >
                            {String(rec.grievanceDescription || '—')}
                          </p>
                        </td>
                        <td className="px-[18px] py-[14px]">
                          <span
                            className={`inline-flex items-center rounded-full px-[14px] py-[4px] text-[12px] font-bold ${statusBadge(
                              status
                            )}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td
                          className="px-[18px] py-[14px] text-center"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <RowActionMenu
                            items={[
                              ...(status !== 'Resolved / Closed'
                                ? [
                                    {
                                      label: 'Mark Closed',
                                      icon: CheckCircle2,
                                      onClick: () => handleMarkClosed(rec),
                                    },
                                  ]
                                : []),
                              {
                                label: 'Edit',
                                icon: Pencil,
                                onClick: () => openEdit(rec),
                              },
                              {
                                label: 'Delete',
                                icon: Trash2,
                                danger: true,
                                onClick: () => handleDelete(rec),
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
            <TablePaginationFooter
              page={safePage}
              pageCount={pageCount}
              onPageChange={setPage}
            />
          )}
        </section>
      </div>

      {isFormOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.15)',
            backdropFilter: 'blur(3px)',
          }}
          onClick={() => {
            setIsFormOpen(false);
            setEditingRecord(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="grievance-form-title"
        >
          <div
            className="animate-fade-slide-up relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden bg-white"
            style={{
              border: '1px solid #CBD5E1',
              borderRadius: 16,
              boxShadow:
                '0 20px 50px rgba(15, 23, 42, 0.18), 0 4px 16px rgba(15, 23, 42, 0.08)',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-center justify-between gap-3 bg-[#063626] px-6 py-4 text-white">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center text-white"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.14)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      borderRadius: 10,
                    }}
                  >
                    <MessageSquare className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h3
                      id="grievance-form-title"
                      className="text-[16px] font-bold"
                    >
                      {editingRecord ? 'Edit Grievance' : 'Register Grievance'}
                    </h3>
                    <p
                      className="mt-0.5 text-[12.5px]"
                      style={{ color: '#CBD5E1' }}
                    >
                      Fields marked * are required.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingRecord(null);
                  }}
                  aria-label="Close grievance form"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
                {formError && (
                  <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                    {formError}
                  </div>
                )}

                <div className="mb-4 flex items-center gap-2">
                  <span className="inline-block shrink-0 bg-[#063626]" style={{ width: 3, height: 14, borderRadius: 2 }} />
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#063626]" />
                  <span className="text-[11px] font-bold uppercase text-[#063626]" style={{ letterSpacing: '0.05em' }}>
                    Grievance Management
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Grievance ID
                    </span>
                    <input
                      type="text"
                      value={previewId}
                      readOnly
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-slate-50 px-3 font-mono text-[14px] font-semibold text-slate-700 outline-none"
                    />
                  </label>

                  <div>
                      <label
                      htmlFor="grievance-employee-name"
                      className="mb-2 block text-[13px] font-semibold text-[#334155]"
                    >
                      Employee Name <span className="text-[#EF4444]">*</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <EmployeeSearchInput
                        value={form.isAnonymous ? 'Anonymous' : form.employeeName}
                        employees={employeeRecords}
                        placeholder={form.isAnonymous ? 'Anonymous' : 'Search by employee name or ID...'}
                        disabled={form.isAnonymous}
                        onTextChange={(text) =>
                          setForm((prev) => ({
                            ...prev,
                            employeeName: text,
                            isAnonymous: false,
                            department: '',
                          }))
                        }
                        onSelectEmployee={(emp) => {
                          const name = String(emp.fullName || emp.employeeName || '').trim();
                          setForm((prev) => ({
                            ...prev,
                            employeeName: name,
                            department: String(emp.department || ''),
                            isAnonymous: false,
                          }));
                          setSelectedEmployee(emp);
                        }}
                      />
                      <label className="flex shrink-0 items-center gap-2 text-[13px] font-semibold text-[#334155]">
                        <input
                          type="checkbox"
                          checked={form.isAnonymous}
                          onChange={(event) =>
                            setForm((prev) => ({
                              ...prev,
                              isAnonymous: event.target.checked,
                              employeeName: event.target.checked ? 'Anonymous' : '',
                              department: event.target.checked ? '' : prev.department,
                            }))
                          }
                          className="h-4 w-4 accent-[#063626]"
                        />
                        Anonymous
                      </label>
                    </div>
                  </div>

                  <div>
                    <span className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Department / Site <span className="text-[#EF4444]">*</span>
                    </span>
                    <AnimatedSelect
                      value={form.department}
                      onChange={(next) => setForm((prev) => ({ ...prev, department: next }))}
                      options={departmentOptions}
                      placeholder="Select department / site"
                      className="flex h-[42px] w-full items-center rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus-within:border-[#063626] focus-within:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </div>

                  <div>
                    <span className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Grievance Category <span className="text-[#EF4444]">*</span>
                    </span>
                    <AnimatedSelect
                      value={form.category}
                      onChange={(next) => setForm((prev) => ({ ...prev, category: next }))}
                      options={categoryOptions}
                      placeholder="Select category"
                      className="flex h-[42px] w-full items-center rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus-within:border-[#063626] focus-within:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </div>

                  <label className="block">
                    <span className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Date Reported <span className="text-[#EF4444]">*</span>
                    </span>
                    <input
                      type="date"
                      value={form.dateReported}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, dateReported: event.target.value }))
                      }
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </label>

                  <div>
                    <span className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Status <span className="text-[#EF4444]">*</span>
                    </span>
                    <AnimatedSelect
                      value={form.status}
                      onChange={(next) => setForm((prev) => ({ ...prev, status: next }))}
                      options={statusOptions}
                      placeholder="Select status"
                      className="flex h-[42px] w-full items-center rounded-lg border border-[#CBD5E1] bg-white px-3 text-[14px] text-slate-900 outline-none transition focus-within:border-[#063626] focus-within:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </div>

                  <label className="block sm:col-span-2">
                    <span className="mb-2 block text-[13px] font-semibold text-[#334155]">
                      Description <span className="text-[#EF4444]">*</span>
                    </span>
                    <textarea
                      value={form.description}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, description: event.target.value }))
                      }
                      rows={4}
                      placeholder="Describe the grievance in detail..."
                      className="w-full resize-y rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-[14px] leading-relaxed text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </label>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#E2E8F0] bg-white px-6 py-[14px]">
                <button
                  type="button"
                  onClick={() => {
                    setIsFormOpen(false);
                    setEditingRecord(null);
                  }}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-[18px] py-[9px] text-[13px] font-semibold text-[#334155] transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#063626] px-5 py-[9px] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0A3C2D]"
                >
                  <Save className="h-4 w-4" />
                  {editingRecord ? 'Update Grievance' : 'Register Grievance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {qrOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(3px)' }}
          onClick={() => {
            setQrOpen(false);
            setQrDownloadOpen(false);
          }}
        >
          <div
            className="w-full bg-white"
            style={{
              maxWidth: 460,
              border: '1px solid #CBD5E1',
              borderRadius: 16,
              padding: 24,
              boxShadow: '0 20px 50px rgba(15, 23, 42, 0.18), 0 4px 16px rgba(15, 23, 42, 0.08)',
            }}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Generate Grievance QR Code"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="flex shrink-0 items-center justify-center"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 10,
                    backgroundColor: '#E6F7F4',
                    color: '#0D9488',
                  }}
                >
                  <QrCode className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[16px] font-bold leading-tight text-[#0F172A]">
                    Generate Grievance QR Code
                  </h3>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-[#64748B]">
                    Scan with a mobile phone to open the grievance form
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQrOpen(false);
                  setQrDownloadOpen(false);
                }}
                title="Close"
                aria-label="Close QR modal"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#64748B] transition hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              className="mt-5"
              style={{
                backgroundColor: '#F8FAFC',
                border: '1.5px dashed #CBD5E1',
                borderRadius: 14,
                padding: '24px 20px',
                textAlign: 'center',
              }}
            >
              <p className="text-[13.5px] font-bold text-[#0F172A]" style={{ marginBottom: 16 }}>
                Scan QR Code to Submit Grievance
              </p>
              {qrDataUrl ? (
                <span
                  className="items-center justify-center bg-white"
                  style={{
                    display: 'inline-flex',
                    borderRadius: 14,
                    padding: 16,
                    boxShadow: '0 6px 20px rgba(15, 23, 42, 0.08)',
                  }}
                >
                  <img
                    src={qrDataUrl}
                    alt="QR code for grievance reporting"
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
                onClick={() => {
                  setQrOpen(false);
                  setQrDownloadOpen(false);
                }}
                className="rounded-lg bg-white text-[13px] font-semibold transition active:scale-[0.98]"
                style={{
                  border: '1px solid #CBD5E1',
                  color: '#475569',
                  padding: '8px 18px',
                }}
              >
                Cancel
              </button>
              <div className="relative">
                <button
                  type="button"
                  aria-expanded={qrDownloadOpen}
                  onClick={() => setQrDownloadOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#063626] text-[13px] font-semibold text-white transition hover:bg-[#0A3C2D] active:scale-[0.98]"
                  style={{ padding: '8px 18px' }}
                >
                  <Download className="h-4 w-4" />
                  Download
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${qrDownloadOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {qrDownloadOpen && (
                  <div
                    className="absolute bottom-full right-0 z-10 mb-2 w-36 overflow-hidden rounded-xl bg-white p-1"
                    style={{
                      border: '1px solid #CBD5E1',
                      boxShadow: '0 12px 28px rgba(15, 23, 42, 0.16)',
                    }}
                  >
                    {(['png', 'svg', 'pdf'] as const).map((format) => (
                      <button
                        key={format}
                        type="button"
                        onClick={() => void handleDownloadQr(format)}
                        className="block w-full rounded-lg px-3 py-2 text-left text-[13px] font-medium uppercase text-[#334155] transition hover:bg-[#F1F5F9]"
                      >
                        {format}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GrievanceManagementPage;