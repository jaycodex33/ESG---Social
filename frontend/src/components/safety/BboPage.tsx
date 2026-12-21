import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Download,
  Eye,
  FileSpreadsheet,
  MoreVertical,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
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

interface BboPageProps {
  records: EsgRecord[];
  latestAddedId: string | null;
  onAdd: () => void;
  onView: (record: EsgRecord) => void;
  onEdit: (record: EsgRecord) => void;
  onDelete: (id: string) => void;
  onMarkClosed: (record: EsgRecord) => void;
  onSyncExternalRecords?: (records: EsgRecord[]) => void;
}

const PAGE_SIZE = 10;

const isBboRecord = (rec: EsgRecord): boolean =>
  rec.subModuleCode === 'SAF.B' || Boolean(rec.observationId);

const statusOf = (rec: EsgRecord): 'Open' | 'Closed' => {
  const raw = String(rec.actionStatus || rec.status || '').trim();
  if (/closed|completed/i.test(raw)) return 'Closed';
  if (/open|pending|in\s*progress|reported/i.test(raw)) return 'Open';
  return String(rec.followUpRequired || '').trim().toLowerCase() === 'yes' ? 'Open' : 'Closed';
};

const displayTypeOf = (rec: EsgRecord): string => {
  const raw = String(rec.observationType || '').trim();
  if (/near\s*miss/i.test(raw)) return 'Near Miss';
  if (/safe\b/i.test(raw)) return 'Safe Act';
  if (/condition/i.test(raw)) return 'Unsafe Condition';
  if (/unsafe|at[- ]risk/i.test(raw)) return 'Unsafe Act';
  return raw || '—';
};

const typeBadgeStyle = (type: string): React.CSSProperties => {
  if (type === 'Safe Act') return { background: '#DCFCE7', color: '#047857' };
  if (type === 'Unsafe Condition') return { background: '#FEE2E2', color: '#991B1B' };
  if (type === 'Unsafe Act') return { background: '#FEF3C7', color: '#92400E' };
  return { background: '#E2E8F0', color: '#334155' };
};

const reportIdOf = (rec: EsgRecord): string =>
  String(rec.reportId || rec.observationId || rec.id || '—');

const formatDate = (value: unknown): string => {
  const raw = String(value || '').trim();
  if (!raw) return '—';
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const isoDateOf = (value: unknown): string => {
  const raw = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : raw;
};

/** Excel Observation Date cell: `YYYY-MM-DD HH:mm:ss`. */
const observationDateTimeOf = (rec: EsgRecord): string => {
  const datePart = isoDateOf(rec.observationDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return formatDate(rec.observationDate);
  const timePart = String(rec.observationTime || '').trim().slice(0, 8);
  const time = timePart.length === 5 ? `${timePart}:00` : timePart || '00:00:00';
  return `${datePart} ${time}`;
};

export const BboPage: React.FC<BboPageProps> = ({
  records,
  latestAddedId,
  onAdd,
  onView,
  onEdit,
  onDelete,
  onMarkClosed,
  onSyncExternalRecords,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Open' | 'Closed'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Safe Act' | 'Unsafe Act' | 'Unsafe Condition' | 'Unsafe'>('ALL');
  const [colFilters, setColFilters] = useState<Record<string, string>>({});
  const [openColFilter, setOpenColFilter] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrDownloadOpen, setQrDownloadOpen] = useState(false);
  const recordsRef = useRef<EsgRecord[]>(records);
  recordsRef.current = records;
  const syncHandlerRef = useRef(onSyncExternalRecords);
  syncHandlerRef.current = onSyncExternalRecords;

  useCloseHeaderFilter(Boolean(openColFilter), () => setOpenColFilter(null));

  const toggleColFilter = (key: string) =>
    setOpenColFilter((prev) => (prev === key ? null : key));
  const applyColFilter = (key: string, value: string) => {
    setColFilters((prev) => ({ ...prev, [key]: value }));
    setOpenColFilter(null);
  };
  const applyColFilterLive = (key: string, value: string) =>
    setColFilters((prev) => ({ ...prev, [key]: value }));

  const bboRecords = useMemo(() => records.filter(isBboRecord), [records]);

  const totalCount = bboRecords.length;
  const openCount = useMemo(
    () => bboRecords.filter((r) => statusOf(r) === 'Open').length,
    [bboRecords]
  );
  const closedCount = totalCount - openCount;
  const safeCount = useMemo(
    () => bboRecords.filter((r) => displayTypeOf(r) === 'Safe Act').length,
    [bboRecords]
  );
  const unsafeCount = useMemo(
    () => bboRecords.filter((r) => ['Unsafe Act', 'Unsafe Condition'].includes(displayTypeOf(r))).length,
    [bboRecords]
  );

  const siteOptions = useMemo(
    () =>
      Array.from(
        new Set(bboRecords.map((r) => String(r.siteLocation || '').trim()).filter(Boolean))
      ).sort(),
    [bboRecords]
  );

  const typeOptions = useMemo(() => {
    const present = new Set(bboRecords.map((r) => displayTypeOf(r)));
    ['Safe Act', 'Unsafe Act', 'Unsafe Condition', 'Near Miss'].forEach((t) => present.add(t));
    return Array.from(present).sort();
  }, [bboRecords]);

  const visibleRows = useMemo(() => {
    const includes = (value: string, query: string) =>
      !query.trim() || value.toLowerCase().includes(query.trim().toLowerCase());
    return bboRecords.filter((rec) => {
      if (statusFilter !== 'ALL' && statusOf(rec) !== statusFilter) return false;
      if (typeFilter !== 'ALL') {
        const type = displayTypeOf(rec);
        const matchesUnsafe = type === 'Unsafe Act' || type === 'Unsafe Condition';
        if (typeFilter === 'Unsafe' ? !matchesUnsafe : type !== typeFilter) return false;
      }
      if (!includes(reportIdOf(rec), colFilters['Report ID'] || '')) return false;
      const dateQuery = (colFilters['Date'] || '').trim();
      if (dateQuery && !String(rec.observationDate || '').startsWith(dateQuery)) return false;
      if (!includes(String(rec.observerName || ''), colFilters['Observer Details'] || ''))
        return false;
      const siteQuery = (colFilters['Site'] || '').trim();
      if (siteQuery && String(rec.siteLocation || '') !== siteQuery) return false;
      const typeQuery = (colFilters['Observation Type'] || '').trim();
      if (typeQuery && displayTypeOf(rec) !== typeQuery) return false;
      const statusQuery = (colFilters['Status'] || '').trim();
      if (statusQuery && statusOf(rec) !== statusQuery) return false;
      return true;
    });
  }, [bboRecords, statusFilter, typeFilter, colFilters]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, typeFilter, colFilters]);

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = visibleRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const qrLink = useMemo(
    () =>
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}#mobile-bbo`
        : '#mobile-bbo',
    []
  );

  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const [detectedIp, setDetectedIp] = useState('');
  const qrPort =
    typeof window !== 'undefined' && window.location.port ? window.location.port : '5173';
  const effectiveQrLink =
    isLocalhost && detectedIp ? `http://${detectedIp}:${qrPort}/#mobile-bbo` : qrLink;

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

  // Live cross-device sync: poll the Vite dev middleware for mobile QR submissions.
  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch('/api/bbo-sync');
        if (!res.ok) return;
        const data = (await res.json()) as unknown;
        if (cancelled) return;
        const items = (
          Array.isArray(data) ? data : Array.isArray((data as { items?: unknown })?.items) ? (data as { items: unknown[] }).items : []
        ) as EsgRecord[];
        const known = new Set(recordsRef.current.map((r) => r.id));
        const seen = new Set<string>();
        const fresh = items.filter((it) => {
          if (!it || !it.id || known.has(it.id) || seen.has(it.id)) return false;
          seen.add(it.id);
          return true;
        });
        if (fresh.length > 0) syncHandlerRef.current?.(fresh);
      } catch {
        // Dev sync endpoint unavailable (production build) — localStorage sync still applies.
      }
    };
    void poll();
    const timer = window.setInterval(poll, 2000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setPage(1);
    setTimeout(() => setIsRefreshing(false), 650);
  };

  const handleExportExcel = async () => {
    const headers = [
      'Report ID',
      'Observation Date',
      'Observer',
      'Location',
      'Observation Type',
      'Category',
      'Other Category',
      'Attachment',
      'Description',
      'Status',
      'Corrective Action',
      'Responsible Person',
      'Target Completion Date',
      'Closed Date',
      'Remarks',
    ];
    const rows = visibleRows.map((rec) => {
      const location = [String(rec.siteLocation || '').trim(), String(rec.workArea || '').trim()]
        .filter(Boolean)
        .join(' · ');
      return [
        reportIdOf(rec),
        observationDateTimeOf(rec),
        String(rec.observerName || '—'),
        location || '—',
        displayTypeOf(rec),
        String(rec.behaviorCategory || '—'),
        String(rec.otherCategory || ''),
        '',
        String(rec.observationDescription || '—'),
        statusOf(rec),
        String(rec.immediateAction || rec.correctiveAction || ''),
        String(rec.responsiblePerson || rec.actionOwner || rec.assignedTo || ''),
        isoDateOf(rec.targetClosureDate || rec.targetCompletionDate || ''),
        isoDateOf(rec.closedDate || rec.closureDate || ''),
        String(rec.remarks || ''),
      ];
    });
    const attachments = visibleRows.map((rec) => String(rec.attachmentData || rec.documentData || ''));
    await exportToSustain360Excel('BBO', 'BBO', headers, rows, {
      bannerTextColor: 'FF1E293B',
      dataRowHeight: 64,
      minColumnWidth: 16,
      maxColumnWidth: 32,
      attachmentColumnIndex: 7,
      attachments,
    });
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
        a.download = 'SUSTAIN_360_Mobile_BBO_QR.svg';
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
        doc.save('SUSTAIN_360_Mobile_BBO_QR.pdf');
        return;
      }
      if (!qrDataUrl) return;
      const a = document.createElement('a');
      a.href = qrDataUrl;
      a.download = 'SUSTAIN_360_Mobile_BBO_QR.png';
      a.click();
    } catch {
      // Download unavailable — QR display remains usable on screen.
    }
  };

  const kpiCards: Array<{
    key: string;
    kind: 'status' | 'type';
    label: string;
    value: number;
    icon: React.ComponentType<{ className?: string }>;
    iconBoxStyle: React.CSSProperties;
    iconColor: string;
  }> = [
    {
      key: 'ALL',
      kind: 'status',
      label: 'TOTAL OBSERVATIONS',
      value: totalCount,
      icon: ClipboardList,
      iconBoxStyle: { width: 42, height: 42, background: '#063626', borderRadius: 8 },
      iconColor: '#FFFFFF',
    },
    {
      key: 'Open',
      kind: 'status',
      label: 'OPEN OBSERVATION',
      value: openCount,
      icon: AlertCircle,
      iconBoxStyle: { width: 40, height: 40, background: '#F1F5F9', borderRadius: 8 },
      iconColor: '#64748B',
    },
    {
      key: 'Closed',
      kind: 'status',
      label: 'CLOSED OBSERVATION',
      value: closedCount,
      icon: CheckCircle2,
      iconBoxStyle: { width: 40, height: 40, background: '#F1F5F9', borderRadius: 8 },
      iconColor: '#64748B',
    },
    {
      key: 'Safe Act',
      kind: 'type',
      label: 'SAFE COUNT',
      value: safeCount,
      icon: ShieldCheck,
      iconBoxStyle: { width: 40, height: 40, background: '#ECFDF5', borderRadius: 8 },
      iconColor: '#047857',
    },
    {
      key: 'Unsafe',
      kind: 'type',
      label: 'UNSAFE COUNT',
      value: unsafeCount,
      icon: AlertCircle,
      iconBoxStyle: { width: 40, height: 40, background: '#FEF3C7', borderRadius: 8 },
      iconColor: '#92400E',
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
              BBO Observation
            </h3>
            <p className="truncate text-[12.5px]" style={{ color: '#CBD5E1' }}>
              Record and manage safe behaviours and unsafe conditions instantly.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            title="Refresh BBO list"
            aria-label="Refresh BBO list"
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
            onClick={() => setQrOpen(true)}
            title="Generate QR code for mobile BBO reporting"
            className="inline-flex items-center gap-1.5 rounded-lg text-white transition hover:bg-white/20 active:scale-[0.98] transition-transform duration-150"
            style={{
              height: 36,
              background: 'rgba(255,255,255,0.14)',
              border: '1px solid rgba(255,255,255,0.28)',
              color: '#FFFFFF',
              padding: '0 14px',
              fontWeight: 600,
            }}
          >
            <QrCode className="h-4 w-4" />
            <span>GenerateQR</span>
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white px-[14px] text-[13px] transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
            style={{ height: 36, background: '#FFFFFF', color: '#063626', fontWeight: 600 }}
          >
            <Plus className="h-4 w-4" />
            <span>New BBO</span>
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
          const isActive =
            card.kind === 'status' ? statusFilter === card.key : typeFilter === card.key;
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                if (card.kind === 'status') {
                  setStatusFilter(card.key as 'ALL' | 'Open' | 'Closed');
                  setTypeFilter('ALL');
                } else {
                  setTypeFilter(card.key as 'Safe Act' | 'Unsafe Act' | 'Unsafe Condition' | 'Unsafe');
                  setStatusFilter('ALL');
                }
              }}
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
          borderRadius: 12,
          border: '1px solid #E2E8F0',
        }}
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAF9] text-[13px] font-bold uppercase tracking-wider text-slate-600">
                <th className={`${thCls} text-center`}>S.No</th>
                <th className={thCls}>
                  Report ID
                  <ThFilterButton
                    label="Report ID"
                    active={Boolean(colFilters['Report ID'])}
                    open={openColFilter === 'Report ID'}
                    onToggle={() => toggleColFilter('Report ID')}
                  >
                    <TextFilterPopover
                      value={colFilters['Report ID'] || ''}
                      placeholder="Filter..."
                      onLiveChange={(v) => applyColFilterLive('Report ID', v)} onApply={(v) => applyColFilter('Report ID', v)}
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
                  Observer Details
                  <ThFilterButton
                    label="Observer Details"
                    active={Boolean(colFilters['Observer Details'])}
                    open={openColFilter === 'Observer Details'}
                    onToggle={() => toggleColFilter('Observer Details')}
                  >
                    <TextFilterPopover
                      value={colFilters['Observer Details'] || ''}
                      placeholder="Filter..."
                      onLiveChange={(v) => applyColFilterLive('Observer Details', v)} onApply={(v) => applyColFilter('Observer Details', v)}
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
                  Observation Type
                  <ThFilterButton
                    label="Observation Type"
                    active={Boolean(colFilters['Observation Type'])}
                    open={openColFilter === 'Observation Type'}
                    onToggle={() => toggleColFilter('Observation Type')}
                  >
                    <SelectFilterPopover
                      options={typeOptions}
                      value={colFilters['Observation Type'] || ''}
                      onApply={(v) => applyColFilter('Observation Type', v)}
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
                      options={['Open', 'Closed']}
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
                  const displayType = displayTypeOf(rec);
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
                        <div>{formatDate(rec.observationDate)}</div>
                        {rec.observationTime ? (
                          <div className="text-[11px] text-slate-400">{String(rec.observationTime)}</div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px]">
                        <span className="font-semibold text-slate-900">
                          {String(rec.observerName || '—')}
                        </span>
                        {rec.behaviorCategory ? (
                          <div className="text-[11px] text-slate-500">
                            {String(rec.behaviorCategory)}
                          </div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px]">
                        <span className="font-semibold text-slate-900">
                          {String(rec.siteLocation || '—')}
                        </span>
                        {rec.workArea ? (
                          <div className="text-[11px] text-slate-500">{String(rec.workArea)}</div>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px] text-center">
                        <span
                          className="inline-flex rounded-full px-2 py-0.5 text-[12px] font-bold"
                          style={typeBadgeStyle(displayType)}
                        >
                          {displayType}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-[18px] py-[14px] text-center">
                        <span
                          className="inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold"
                          style={
                            status === 'Closed'
                              ? { background: '#DCFCE7', color: '#15803D' }
                              : { background: '#EEF2FF', color: '#4F46E5' }
                          }
                        >
                          {status}
                        </span>
                      </td>
                      <td
                        className="whitespace-nowrap px-[18px] py-[14px] text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="relative inline-flex" data-bbomenu>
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
                                {status === 'Open' && (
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

      {qrOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center p-4"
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
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Generate Observation QR Code"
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
                    Generate Observation QR Code
                  </h3>
                  <p className="mt-0.5 text-[12.5px] leading-snug text-[#64748B]">
                    Generate site-specific QR code for observation reporting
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
                Scan QR Code to Submit Observation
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
                    alt="QR code for BBO reporting"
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

export default BboPage;
