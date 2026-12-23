import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileDown,
  GripVertical,
  HandHeart,
  HeartHandshake,
  LayoutDashboard,
  Leaf,
  ListFilter,
  Radar,
  RefreshCw,
  Scale,
  Siren,
  Sparkles,
  Users,
  UserCheck,
} from 'lucide-react';
import { EsgRecord, ModuleId } from '../../types/esg';
import { AuthUser } from '../../hooks/useAuth';
import { createPortal } from 'react-dom';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { AnimatedSelect } from '../common/AnimatedSelect';

interface OverallDashboardProps {
  recordsByModule: Record<ModuleId, EsgRecord[]>;
  user?: AuthUser | null;
  onExportAllCsv?: () => void;
  onExportAllPdf?: () => void;
  onNotify?: (message: string) => void;
  onSelectModule?: (id: ModuleId) => void;
}

const GREEN = '#0B3D2E';

const recStr = (r: EsgRecord, ...keys: string[]) => {
  for (const k of keys) {
    const v = r[k];
    if (v != null && String(v).trim() !== '') return String(v);
  }
  return '';
};

const recDate = (r: EsgRecord) =>
  recStr(
    r,
    'incidentDateTime',
    'observationDateTime',
    'reportedDateTime',
    'benefitDate',
    'welfareDate',
    'distributionDate',
    'complaintDate',
    'grievanceDate',
    'registrationDate',
    'dateOfJoining',
    'joiningDate',
    'hireDate',
    'incidentDate',
    'observationDate',
    'reportedDate',
    'date',
    'createdAt'
  );

const statusOf = (r: EsgRecord) =>
  recStr(r, 'investigationStatus', 'capaStatus', 'complaintStatus', 'grievanceStatus', 'actionStatus', 'status', 'employmentStatus');

const isClosedRec = (r: EsgRecord) => /closed|resolved|completed/i.test(statusOf(r));
const isOpenRec = (r: EsgRecord) => !isClosedRec(r);

const isBbo = (r: EsgRecord) => r.subModuleCode === 'SAF.B';
const isNearMiss = (r: EsgRecord) => r.subModuleCode === 'SAF.N' || Boolean(r.nearMissId);
const isIncident = (r: EsgRecord) => r.subModuleCode === 'SAF.A' || Boolean(r.incidentId);
const isGrievance = (r: EsgRecord) => r.subModuleCode === 'POSH.G' || Boolean(r.grievanceId);
const isPoshCase = (r: EsgRecord) =>
  !isGrievance(r) &&
  (r.subModuleCode === 'POSH.C' || r.subModuleCode === 'POSH.T' || r.subModuleCode === 'POSH.I' || r.subModuleCode === 'POSH.A' || Boolean(r.complaintId));

function useCountUp(target: number, refreshKey: number, duration = 1800) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, refreshKey, duration]);
  return val;
}

const CountUp: React.FC<{ value: number; refreshKey: number }> = ({ value, refreshKey }) => {
  const v = useCountUp(value, refreshKey);
  return <span>{Math.round(v).toLocaleString('en-IN')}</span>;
};

const axisTicks = (maxVal: number, mode: 'half' | 'int') => {
  const m = Math.max(1, maxVal);
  const step = mode === 'half' ? (m <= 3 ? 0.5 : m <= 10 ? 1 : Math.ceil(m / 5)) : m <= 4 ? 1 : Math.ceil(m / 4);
  const count = Math.max(2, Math.ceil(m / step));
  const axisMax = step * count;
  const ticks = Array.from({ length: count + 1 }, (_, i) => +(i * step).toFixed(2));
  return { ticks, axisMax };
};

const ChartCard: React.FC<{
  title: string;
  index: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
  plainTitle?: boolean;
  showDrag?: boolean;
  pdfId?: string;
  className?: string;
}> = ({ title, index, children, style, plainTitle, showDrag, pdfId, className }) => (
  <div
    data-pdf={pdfId}
    className={`dash-fade-up bg-white ${className || ''}`}
    style={{
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      border: '1px solid #E2E8F0',
      borderRadius: 14,
      padding: '18px',
      boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
      animationDelay: `${220 + index * 200}ms`,
      ...style,
    }}
  >
    <h3 className={plainTitle ? 'mb-3.5 text-[15px] font-bold text-[#0F172A]' : 'mb-3.5 text-[13px] font-bold uppercase tracking-wide text-[#0F172A]'}>
      {title}
    </h3>
    {showDrag && <GripVertical className="absolute right-3 top-3 h-4 w-4 text-[#94A3B8]" />}
    <div className="flex min-h-0 flex-1 flex-col justify-center">{children}</div>
  </div>
);

const polar = (cx: number, cy: number, r: number, frac: number) => {
  const a = ((-90 + frac * 360) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;
};

const annularPath = (cx: number, cy: number, rO: number, rI: number, f0: number, f1: number) => {
  if (f1 - f0 <= 0) return '';
  const [x0, y0] = polar(cx, cy, rO, f0);
  const [x1, y1] = polar(cx, cy, rO, f1);
  const [x2, y2] = polar(cx, cy, rI, f1);
  const [x3, y3] = polar(cx, cy, rI, f0);
  const large = f1 - f0 > 0.5 ? 1 : 0;
  return `M ${x0} ${y0} A ${rO} ${rO} 0 ${large} 1 ${x1} ${y1} L ${x2} ${y2} A ${rI} ${rI} 0 ${large} 0 ${x3} ${y3} Z`;
};

function useSweep(mounted: boolean, deps: unknown[]) {
  const [p, setP] = useState(0);
  useEffect(() => {
    if (!mounted) {
      setP(0);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 2100);
      setP(1 - Math.pow(1 - k, 3));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, ...deps]);
  return p;
}

interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

const SliceTooltip: React.FC<{
  seg: DonutSegment;
  total: number;
  style?: React.CSSProperties;
  innerRef?: (el: HTMLDivElement | null) => void;
}> = ({ seg, total, style, innerRef }) => (
  <div
    ref={innerRef}
    className="pointer-events-none whitespace-nowrap"
    style={{
      position: 'fixed',
      left: 0,
      top: 0,
      backgroundColor: '#FFFFFF',
      border: '1px solid #E2E8F0',
      borderRadius: 10,
      padding: '10px 14px',
      boxShadow: '0 8px 20px rgba(15, 23, 42, 0.12)',
      backdropFilter: 'none',
      WebkitBackdropFilter: 'none',
      opacity: 1,
      zIndex: 9999,
      whiteSpace: 'nowrap',
      minWidth: 'max-content',
      transition: 'transform 60ms linear',
      willChange: 'transform',
      ...style,
    }}
  >
    <div style={{ fontSize: 13, fontWeight: 700, color: '#0F172A' }}>{seg.label}</div>
    <div className="mt-0.5 flex items-center gap-1.5" style={{ fontSize: 12, color: '#475569' }}>
      <span style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: seg.color, display: 'inline-block' }} />
      Count:<span className="font-bold" style={{ color: '#0F172A' }}>{seg.value}</span>({total > 0 ? ((seg.value / total) * 100).toFixed(2) : '0.00'}%)
    </div>
  </div>
);

const DonutChart: React.FC<{ segments: DonutSegment[]; mounted: boolean; centerLabel?: string }> = ({
  segments,
  mounted,
  centerLabel,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [tipSize, setTipSize] = useState({ w: 180, h: 64 });
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const measureTip = (el: HTMLDivElement | null) => {
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (Math.abs(r.width - tipSize.w) > 1 || Math.abs(r.height - tipSize.h) > 1) {
      setTipSize({ w: r.width, h: r.height });
    }
  };
  const progress = useSweep(mounted, [segments]);
  const total = segments.reduce((a, s) => a + s.value, 0);
  const SIZE = 230;
  const C = 115;
  const rO = 106;
  const rI = 70;
  let acc = 0;
  const arcs = segments.map((s) => {
    const frac = total > 0 ? s.value / total : 0;
    const start = acc;
    acc += frac;
    return { ...s, frac, start };
  });
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  let tipLeft = 8;
  let tipTop = 8;
  if (pos) {
    tipLeft = Math.max(8, Math.min(pos.x + 14, vw - tipSize.w - 8));
    tipTop = pos.y - tipSize.h - 12;
    if (tipTop < 8) tipTop = Math.min(pos.y + 16, vh - tipSize.h - 8);
  } else if (anchorRect) {
    tipLeft = Math.max(8, Math.min(anchorRect.left + anchorRect.width / 2 - tipSize.w / 2, vw - tipSize.w - 8));
    tipTop = Math.max(8, anchorRect.top - tipSize.h - 10);
  }
  const tipStyle: React.CSSProperties = {
    left: 0,
    top: 0,
    transform: `translate(${tipLeft}px, ${tipTop}px)`,
  };
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3">
      <div
        ref={wrapRef}
        className="group relative"
        style={{ width: SIZE, height: SIZE }}
        onMouseMove={(e) => {
          setPos({ x: e.clientX, y: e.clientY });
        }}
        onMouseLeave={() => {
          setHoverIdx(null);
          setPos(null);
        }}
      >
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          style={{
            transform: mounted ? 'scale(1) rotate(0deg)' : 'scale(0.84) rotate(-32deg)',
            opacity: mounted ? 1 : 0,
            transition: 'transform 1800ms cubic-bezier(0.22, 1, 0.36, 1), opacity 900ms ease-out',
          }}
        >
          <circle cx={C} cy={C} r={(rO + rI) / 2} fill="none" stroke="#EEF2F7" strokeWidth={rO - rI} />
          {total > 0 &&
            arcs
              .filter((a) => a.frac > 0)
              .map((a, i) => {
                const end = a.start + a.frac * progress;
                const full = a.frac * progress >= 0.999;
                return (
                  <g
                    key={a.label}
                    style={{
                      transform: 'none',
                      opacity: 1,
                      transition: 'opacity 150ms ease',
                      cursor: 'pointer',
                    }}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                  >
                    {full ? (
                      <circle
                        cx={C}
                        cy={C}
                        r={(rO + rI) / 2}
                        fill="none"
                        stroke={a.color}
                        strokeWidth={rO - rI}
                      />
                    ) : (
                      <path d={annularPath(C, C, rO, rI, a.start, end)} fill={a.color} />
                    )}
                  </g>
                );
              })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[26px] font-bold leading-none text-[#0F172A]">
            {hoverIdx !== null && segments[hoverIdx]
              ? segments[hoverIdx].value
              : Math.round(total * progress)}
          </span>
          <span className="mt-1 max-w-[104px] truncate text-[10px] font-semibold uppercase tracking-wide text-[#94A3B8]">
            {hoverIdx !== null && segments[hoverIdx] ? segments[hoverIdx].label : centerLabel || 'Total'}
          </span>
        </div>
        {hoverIdx !== null &&
          segments[hoverIdx] &&
          createPortal(<SliceTooltip seg={segments[hoverIdx]} total={total} style={tipStyle} innerRef={measureTip} />, document.body)}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        {segments.map((s, i) => (
          <button
            key={s.label}
            type="button"
            className="flex items-center gap-1.5 text-[12px] font-medium text-[#334155] transition-all duration-500 hover:opacity-100"
            style={{
              opacity: mounted ? 1 : 0,
              transform: mounted ? 'translateY(0)' : 'translateY(6px)',
              transitionDelay: `${280 + i * 110}ms`,
            }}
            onMouseEnter={() => {
              setHoverIdx(i);
              setPos(null);
              setAnchorRect(wrapRef.current?.getBoundingClientRect() ?? null);
            }}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: s.color }} />
            {s.label}
            <span className="font-bold text-[#0F172A]">{s.value}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

const BASE_SITES = ['North Warehouse Site A', 'Main Manufacturing Plant', 'Chemical Storage Bay', 'Admin & Utility Block', 'Packaging Unit B'];

const PDF_EXPORT_STEPS = [
  { label: 'Collecting Live KPIs', detail: 'Workforce, welfare & safety totals', icon: LayoutDashboard },
  { label: 'Capturing Chart Images', detail: 'Rendering visual analytics snapshots', icon: Leaf },
  { label: 'Building 1-Page PDF', detail: 'Compiling KPIs & charts to download', icon: Sparkles },
] as const;

const PDF_STAGE_TARGETS = [0, 34, 78, 100] as const;

const PdfExportLoadingModal: React.FC<{ open: boolean; stage: 0 | 1 | 2 | 3 }> = React.memo(
  ({ open, stage }) => {
    const [pct, setPct] = useState(0);

    useEffect(() => {
      if (!open) {
        setPct(0);
        return;
      }
      const target = PDF_STAGE_TARGETS[stage];
      const timer = window.setInterval(() => {
        setPct((prev) => {
          if (prev >= target) return prev;
          const step = Math.max(1, Math.ceil((target - prev) / 4));
          return Math.min(target, prev + step);
        });
      }, 45);
      return () => window.clearInterval(timer);
    }, [open, stage]);

    if (!open) return null;

    const circumference = 2 * Math.PI * 38;
    const activeIdx = stage <= 1 ? 0 : stage === 2 ? 1 : 2;

    return createPortal(
      <div
        role="status"
        aria-live="polite"
        className="animate-fade-in fixed inset-0 flex flex-col items-center justify-center overflow-hidden px-5 text-white"
        style={{
          zIndex: 99999,
          animationDuration: '0.28s',
          background:
            'radial-gradient(circle at 18% 18%, rgba(16, 185, 129, 0.24), transparent 40%), radial-gradient(circle at 82% 82%, rgba(13, 148, 136, 0.26), transparent 44%), linear-gradient(145deg, #021811 0%, #063626 52%, #04251a 100%)',
        }}
      >
        {/* Lightweight static architectural grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div
          className="animate-fade-slide-up relative z-10 w-full max-w-md overflow-hidden rounded-[28px] border border-white/15 p-7 shadow-[0_28px_80px_-24px_rgba(0,0,0,0.75)] sm:p-8"
          style={{ backgroundColor: 'rgba(6, 46, 34, 0.94)' }}
        >
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              {/* SVG Circular Gauge with smooth GPU transition */}
              <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center">
                <svg className="-rotate-90" width="92" height="92" viewBox="0 0 92 92">
                  <defs>
                    <linearGradient id="pdfExportArc" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#5EEAD4" />
                      <stop offset="55%" stopColor="#10B981" />
                      <stop offset="100%" stopColor="#99F6E4" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="46"
                    cy="46"
                    r={38}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="46"
                    cy="46"
                    r={38}
                    fill="none"
                    stroke="url(#pdfExportArc)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - pct / 100)}
                    style={{ transition: 'stroke-dashoffset 180ms ease-out' }}
                  />
                </svg>
                <span className="absolute text-[17px] font-extrabold tracking-tight text-white">
                  {pct}%
                </span>
              </div>

              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5EEAD4]/30 bg-[#0D9488]/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#5EEAD4]">
                  Exporting PDF
                </span>
                <h3 className="mt-2 truncate text-[19px] font-extrabold tracking-tight text-white">
                  SUSTAIN 360 Report
                </h3>
                <p className="mt-0.5 text-[12px] text-emerald-100/70">
                  1-Page KPI &amp; Chart Summary
                </p>
              </div>
            </div>

            {/* GPU-composited Equalizer Bars */}
            <div className="hidden h-9 items-end gap-1 sm:flex" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className="pdf-wave-bar h-full w-1.5 rounded-full bg-gradient-to-t from-[#0D9488] to-[#5EEAD4]"
                  style={{ animationDelay: `${bar * 0.14}s` }}
                />
              ))}
            </div>
          </div>

          {/* 3-Stage Export Pipeline */}
          <div className="mt-6 space-y-2.5">
            {PDF_EXPORT_STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isDone = pct >= 98 || idx < activeIdx;
              const isActive = !isDone && idx === activeIdx;
              return (
                <div
                  key={step.label}
                  className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-colors duration-300 ${
                    isDone
                      ? 'border-emerald-400/35 bg-emerald-400/15'
                      : isActive
                        ? 'border-[#5EEAD4]/55 bg-white/[0.12]'
                        : 'border-white/10 bg-white/[0.04] opacity-55'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
                        isDone
                          ? 'bg-emerald-400 text-[#04291E]'
                          : isActive
                            ? 'bg-[#0D9488] text-white'
                            : 'bg-white/10 text-emerald-100/70'
                      }`}
                    >
                      {isDone ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-bold text-white">{step.label}</p>
                      <p className="truncate text-[10.5px] text-emerald-100/65">{step.detail}</p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      isDone
                        ? 'bg-emerald-400/20 text-emerald-200'
                        : isActive
                          ? 'animate-pulse bg-[#5EEAD4]/20 text-[#5EEAD4]'
                          : 'text-white/40'
                    }`}
                  >
                    {isDone ? 'Ready' : isActive ? 'Running' : 'Queued'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-5 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#5EEAD4] via-emerald-400 to-teal-200 transition-[width] duration-200 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>,
      document.body
    );
  }
);

export const OverallDashboard: React.FC<OverallDashboardProps> = ({ recordsByModule, onNotify }) => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [year, setYear] = useState('2026');
  const [site, setSite] = useState('All Sites');
  const [chartFilter, setChartFilter] = useState('All Charts');
  const [dateOpen, setDateOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [pdfStage, setPdfStage] = useState<0 | 1 | 2 | 3>(0);
  const pdfRunningRef = useRef(false);
  const chartsGridRef = useRef<HTMLDivElement | null>(null);
  const mountedTimer = useRef<number | null>(null);

  useEffect(() => {
    setMounted(false);
    mountedTimer.current = window.setTimeout(() => setMounted(true), 380);
    return () => {
      if (mountedTimer.current) window.clearTimeout(mountedTimer.current);
    };
  }, [refreshKey]);

  const allBucketRecords = useMemo(() => Object.values(recordsByModule).flat(), [recordsByModule]);

  const sites = useMemo(() => {
    const set = new Set<string>(BASE_SITES);
    allBucketRecords.forEach((r) => {
      const s = recStr(r, 'siteLocation', 'site', 'sitePlant', 'siteName');
      if (s) set.add(s.trim());
    });
    return ['All Sites', ...Array.from(set).sort()];
  }, [allBucketRecords]);

  const passesFilters = (r: EsgRecord) => {
    const d = recDate(r);
    if (year && d && !d.startsWith(year)) return false;
    if (startDate && d && d.slice(0, 10) < startDate) return false;
    if (endDate && d && d.slice(0, 10) > endDate) return false;
    if (site !== 'All Sites' && recStr(r, 'siteLocation', 'site', 'sitePlant', 'siteName') !== site) return false;
    return true;
  };

  const applyFilters = (list: EsgRecord[]) => list.filter(passesFilters);

  const employees = useMemo(() => {
    const list = [
      ...(recordsByModule.employeeDetails || []),
      ...(recordsByModule.employeeWelfare || []).filter(
        (r) => r.subModuleCode === 'EMP.D' || r.fullName || r.employeeId
      ),
    ].filter((r, i, arr) => arr.findIndex((x) => x.id === r.id) === i);
    return applyFilters(list);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordsByModule, year, startDate, endDate, site]);

  const welfare = useMemo(
    () => applyFilters((recordsByModule.employeeWelfare || []).filter((r) => r.subModuleCode === 'WEL')),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recordsByModule, year, startDate, endDate, site]
  );

  const sustainability = useMemo(
    () => applyFilters(recordsByModule.sustainability || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recordsByModule, year, startDate, endDate, site]
  );

  const safetyFiltered = useMemo(
    () => applyFilters(recordsByModule.safety || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recordsByModule, year, startDate, endDate, site]
  );
  const incidents = useMemo(() => safetyFiltered.filter(isIncident), [safetyFiltered]);
  const nearMiss = useMemo(() => safetyFiltered.filter(isNearMiss), [safetyFiltered]);
  const bbo = useMemo(() => safetyFiltered.filter(isBbo), [safetyFiltered]);

  const poshFiltered = useMemo(
    () => applyFilters(recordsByModule.posh || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recordsByModule, year, startDate, endDate, site]
  );
  const grievances = useMemo(() => poshFiltered.filter(isGrievance), [poshFiltered]);
  const poshCases = useMemo(() => poshFiltered.filter(isPoshCase), [poshFiltered]);

  const totalRecords = useMemo(
    () => Object.values(recordsByModule).flat().filter(passesFilters).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recordsByModule, year, startDate, endDate, site]
  );

  const activeWorkforce = employees.filter((r) => {
    const s = recStr(r, 'employmentStatus', 'status', 'employeeStatus').toLowerCase();
    return s === '' || (s.includes('active') && !s.includes('inactive'));
  }).length;

  const actionUniverse = [...safetyFiltered, ...poshCases, ...grievances];
  const openActions = actionUniverse.filter(isOpenRec).length;
  const closedActions = actionUniverse.filter(isClosedRec).length;

  const openSafety = [...bbo, ...nearMiss, ...incidents].filter(isOpenRec).length;
  const openPoshGrievance = [...poshCases, ...grievances].filter(isOpenRec).length;
  const focusParts: string[] = [];
  if (bbo.filter(isOpenRec).length > 0) focusParts.push('BBO');
  if (nearMiss.filter(isOpenRec).length > 0) focusParts.push('Near Miss');
  if (incidents.filter(isOpenRec).length > 0) focusParts.push('Incident Report');
  if (openPoshGrievance > 0) focusParts.push('POSH / Grievance');

  const kpis = [
    { label: 'Total Employees', caption: 'Registered Workforce', value: employees.length, icon: Users, bg: '#EFF6FF', badgeBorder: '#DBEAFE', color: '#2563EB' },
    { label: 'Active Workforce', caption: 'Currently Active Staff', value: activeWorkforce, icon: UserCheck, bg: '#ECFDF5', badgeBorder: '#D1FAE5', color: '#059669' },
    { label: 'Employee Welfare', caption: 'Welfare Programs & Claims', value: welfare.length, icon: HeartHandshake, bg: '#FFF1F2', badgeBorder: '#FFE4E6', color: '#E11D48' },
    { label: 'CSR & Diversity', caption: 'Social & Inclusion Initiatives', value: sustainability.length, icon: HandHeart, bg: '#F5F3FF', badgeBorder: '#EDE9FE', color: '#7C3AED' },
    { label: 'Grievances', caption: 'Total Cases Logged', value: grievances.length, icon: Scale, bg: '#EEF2FF', badgeBorder: '#E0E7FF', color: '#527B9B' },
    { label: 'Total Incidents', caption: 'Workplace Incident Reports', value: incidents.length, icon: Siren, bg: '#FEF2F2', badgeBorder: '#FEE2E2', color: '#B96767' },
    { label: 'BBO Observations', caption: 'Behavior Based Safety', value: bbo.length, icon: Eye, bg: '#ECFEFF', badgeBorder: '#CFFAFE', color: '#269B8A' },
    { label: 'Near Miss', caption: 'Reported Potential Hazards', value: nearMiss.length, icon: Radar, bg: '#FFF7ED', badgeBorder: '#FFEDD5', color: '#718B82' },
    { label: 'Open Actions', caption: 'Pending Closure Across Modules', value: openActions, icon: AlertTriangle, bg: '#FFFBEB', badgeBorder: '#FEF3C7', color: '#C5A45D' },
    { label: 'Closed Actions', caption: 'Resolved & Verified Items', value: closedActions, icon: CheckCircle2, bg: '#F0FDF4', badgeBorder: '#DCFCE7', color: '#198754' },
  ];

  const deptColorMap: Record<string, string> = {
    Operations: '#0B3D2E',
    'HSE & Safety': '#198754',
    IT: '#269B8A',
    'Human Resources': '#76A890',
    Maintenance: '#C5A45D',
    Other: '#718B82',
  };

  const deptSegments = useMemo<DonutSegment[]>(() => {
    const map = new Map<string, number>();
    employees.forEach((r) => {
      const d = recStr(r, 'department', 'deptName') || 'Unspecified';
      map.set(d, (map.get(d) || 0) + 1);
    });
    const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, 5);
    const other = sorted.slice(5).reduce((a, [, v]) => a + v, 0);
    const segs = top.map(([label, value], i) => ({
      label,
      value,
      color: deptColorMap[label] ?? Object.values(deptColorMap)[i % Object.values(deptColorMap).length],
    }));
    if (other > 0) segs.push({ label: 'Other', value: other, color: deptColorMap.Other });
    return segs;
  }, [employees]);

  const genderSegments = useMemo<DonutSegment[]>(() => {
    const male = employees.filter((r) => recStr(r, 'gender') === 'Male').length;
    const female = employees.filter((r) => recStr(r, 'gender') === 'Female').length;
    const others = employees.filter((r) => {
      const g = recStr(r, 'gender').toLowerCase();
      return g !== 'male' && g !== 'female' && g !== '';
    }).length;
    const total = male + female + others;
    return total > 0
      ? [
        { label: 'Male', value: male, color: '#0B3D2E' },
        { label: 'Female', value: female, color: '#76A890' },
        { label: 'Others', value: others, color: '#A8CDB8' },
      ].filter((s) => s.value > 0)
      : [];
  }, [employees]);

  const openClosed = useMemo(() => {
    const rows: { label: string; closed: number; open: number }[] = [
      { label: 'BBO', closed: bbo.filter(isClosedRec).length, open: bbo.filter(isOpenRec).length },
      { label: 'Near Miss', closed: nearMiss.filter(isClosedRec).length, open: nearMiss.filter(isOpenRec).length },
      { label: 'Incidents', closed: incidents.filter(isClosedRec).length, open: incidents.filter(isOpenRec).length },
      { label: 'Grievance', closed: grievances.filter(isClosedRec).length, open: grievances.filter(isOpenRec).length },
    ];
    return rows;
  }, [bbo, nearMiss, incidents, grievances]);

  const socialWelfareRows = useMemo(() => {
    const byCode = (code: string) => sustainability.filter((r) => r.subModuleCode === code).length;
    return [
      { label: 'Employee Welfare', value: welfare.length, color: '#0B3D2E' },
      { label: 'Equal Pay', value: byCode('SPM.E'), color: '#198754' },
      { label: 'CSR Activities', value: byCode('SPM.C'), color: '#269B8A' },
      { label: 'Community Impact', value: byCode('SPM.I'), color: '#76A890' },
    ];
  }, [sustainability, welfare]);

  const handleRefresh = () => {
    setSpinning(true);
    setRefreshKey((k) => k + 1);
    window.setTimeout(() => setSpinning(false), 650);
  };

  const generateDashboardPdf = async () => {
    setPdfStage(1);
    const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const headerTs = `${pad(now.getDate())}-${pad(now.getMonth() + 1)}-${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

    // 1-Page Executive PDF (A4 Portrait: KPIs + Chart Images on Page 1)
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = 210;
    const H = 297;
    const M = 10;
    const CW = W - M * 2;

    // Header chrome
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('SUSTAIN 360 - Executive Dashboard', M, 10.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Year: ${year}  |  Site: ${site}  |  Exported: ${headerTs}`, W - M, 10.5, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.35);
    doc.line(M, 13, W - M, 13);

    // Executive Summary Banner
    doc.setFillColor(6, 54, 38);
    doc.roundedRect(M, 15.5, CW, 19, 2.5, 2.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('SUSTAIN 360 - Comprehensive ESG & Safety Summary', M + 5, 22.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    const focusText =
      openSafety + openPoshGrievance > 0
        ? `${openSafety + openPoshGrievance} open ${openSafety + openPoshGrievance === 1 ? 'item needs' : 'items need'} attention${focusParts.length > 0 ? ` (${focusParts.join(', ')})` : ''}.`
        : 'All tracked ESG, safety & workforce compliance metrics are up to date.';
    doc.text(focusText, M + 5, 28.5);
    doc.setDrawColor(52, 110, 88);
    doc.setLineWidth(0.35);
    doc.line(W - M - 34, 18.5, W - M - 34, 31.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(255, 255, 255);
    doc.text(totalRecords.toLocaleString('en-IN'), W - M - 4.5, 25.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(203, 213, 225);
    doc.text('TOTAL RECORDS', W - M - 4.5, 30.5, { align: 'right' });

    // Section 1: Key Performance Indicators (5x2 grid)
    doc.setFillColor(6, 54, 38);
    doc.rect(M, 38.5, 2.8, 2.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Key Performance Indicators', M + 4.8, 41);

    const pdfLabels = [
      'Total Employees',
      'Active Staff',
      'Employee Welfare',
      'CSR & Diversity',
      'Grievances',
      'Total Incidents',
      'BBO Observations',
      'Near Miss',
      'Open Actions',
      'Closed Actions',
    ];
    const kpiGapX = 2.6;
    const kpiGapY = 2.6;
    const cardW = (CW - kpiGapX * 4) / 5;
    const cardH = 22;
    const hexToRgb = (hex: string) =>
      [
        parseInt(hex.slice(1, 3), 16),
        parseInt(hex.slice(3, 5), 16),
        parseInt(hex.slice(5, 7), 16),
      ] as const;

    kpis.forEach((k, idx) => {
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      const x = M + col * (cardW + kpiGapX);
      const y = 43.5 + row * (cardH + kpiGapY);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.35);
      doc.roundedRect(x, y, cardW, cardH, 2, 2, 'FD');

      const [br, bgc, bb] = hexToRgb(k.bg);
      const [cr, cg, cb] = hexToRgb(k.color);
      doc.setFillColor(br, bgc, bb);
      doc.roundedRect(x + cardW - 9, y + 2.5, 6.5, 6.5, 1.5, 1.5, 'F');
      const initials = (pdfLabels[idx] || k.label)
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6);
      doc.setTextColor(cr, cg, cb);
      doc.text(initials, x + cardW - 5.75, y + 6.7, { align: 'center' });

      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      doc.text((pdfLabels[idx] || k.label).toUpperCase(), x + 2.8, y + 6);

      doc.setFontSize(13.5);
      doc.setTextColor(15, 23, 42);
      doc.text(k.value.toLocaleString('en-IN'), x + 2.8, y + 13);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(100, 116, 139);
      const capLines = doc.splitTextToSize(k.caption, cardW - 5.6) as string[];
      doc.text(capLines.slice(0, 2), x + 2.8, y + 17);
    });

    // Let modal entrance and Stage 1 animation play smoothly before heavy capture
    await wait(380);

    // Step 2: Single-pass capture of the entire charts grid (4x faster & zero OverallDashboard re-renders)
    setPdfStage(2);
    await wait(140);

    const gridEl = chartsGridRef.current;
    const dashboardScrollEl = document.querySelector('.dashboard-scroll') as HTMLElement | null;
    const origScrollTop = dashboardScrollEl ? dashboardScrollEl.scrollTop : 0;
    if (dashboardScrollEl) dashboardScrollEl.scrollTop = 0;

    let chartsCanvas: HTMLCanvasElement | null = null;
    if (gridEl) {
      try {
        chartsCanvas = await html2canvas(gridEl, {
          scale: 1.5,
          backgroundColor: '#FFFFFF',
          logging: false,
          useCORS: true,
          allowTaint: true,
          scrollX: 0,
          scrollY: 0,
          windowWidth: 1280,
          windowHeight: 2400,
          onclone: (clonedDoc, clonedGrid) => {
            const style = clonedDoc.createElement('style');
            style.textContent = `
              *, *::before, *::after {
                animation: none !important;
                animation-delay: 0s !important;
                transition: none !important;
                transition-delay: 0s !important;
              }
              .dash-fade-up, [data-pdf], [data-pdf] * {
                opacity: 1 !important;
              }
              .dash-fade-up {
                transform: none !important;
              }
            `;
            clonedDoc.head.appendChild(style);

            clonedDoc.documentElement.style.height = 'auto';
            clonedDoc.documentElement.style.maxHeight = 'none';
            clonedDoc.documentElement.style.overflow = 'visible';
            clonedDoc.body.style.height = 'auto';
            clonedDoc.body.style.maxHeight = 'none';
            clonedDoc.body.style.overflow = 'visible';

            let parent = clonedGrid.parentElement;
            while (parent) {
              parent.style.height = 'auto';
              parent.style.maxHeight = 'none';
              parent.style.overflow = 'visible';
              parent.style.overflowX = 'visible';
              parent.style.overflowY = 'visible';
              parent.scrollTop = 0;
              parent.scrollLeft = 0;
              parent = parent.parentElement;
            }

            clonedGrid.style.width = '1020px';
            clonedGrid.style.backgroundColor = '#FFFFFF';
            clonedGrid.style.padding = '4px';
            Array.from(clonedGrid.children).forEach((rowNode) => {
              const rowEl = rowNode as HTMLElement;
              if (rowEl.children.length >= 2) {
                rowEl.style.display = 'grid';
                rowEl.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
                rowEl.style.gap = '16px';
              }
            });
          },
        });
      } catch {
        chartsCanvas = null;
      }
    }

    if (dashboardScrollEl) dashboardScrollEl.scrollTop = origScrollTop;

    if (!chartsCanvas || chartsCanvas.width === 0 || chartsCanvas.height === 0) {
      onNotify?.('Failed to capture dashboard charts. Please try again.');
      return;
    }

    // Step 3: Place captured charts grid image on the same single page below KPIs
    setPdfStage(3);

    const chartsHeaderY = 93.5;
    doc.setFillColor(6, 54, 38);
    doc.rect(M, chartsHeaderY - 2.5, 2.8, 2.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Visual Analytics & Distribution Charts', M + 4.8, chartsHeaderY);

    const chartsTop = 97;
    const chartsBottom = H - 12;
    const availH = chartsBottom - chartsTop;
    const aspect = chartsCanvas.width / Math.max(1, chartsCanvas.height);
    let drawW = CW;
    let drawH = drawW / aspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * aspect;
    }
    const drawX = M + (CW - drawW) / 2;
    const drawY = chartsTop + (availH - drawH) / 2;

    doc.addImage(
      chartsCanvas.toDataURL('image/jpeg', 0.92),
      'JPEG',
      drawX,
      drawY,
      drawW,
      drawH,
      'dashboard-charts-grid',
      'FAST'
    );

    // Footer on Page 1
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(M, H - 9, W - M, H - 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('SUSTAIN 360 Executive Dashboard', M, H - 5);
    doc.text('Page 1 of 1', W - M, H - 5, { align: 'right' });

    await wait(450);
    doc.save('SUSTAIN_360_Dashboard_Report.pdf');
  };

  const handleExportPdf = async () => {
    if (pdfRunningRef.current) return;
    pdfRunningRef.current = true;
    setPdfStage(1);
    setPdfOpen(true);
    try {
      await generateDashboardPdf();
      onNotify?.('Dashboard PDF downloaded successfully!');
    } catch {
      onNotify?.('Failed to generate PDF. Please try again.');
    }
    setPdfOpen(false);
    setPdfStage(0);
    pdfRunningRef.current = false;
  };

  const resetFilters = () => {
    setStartDate('');
    setEndDate('');
    setYear('2026');
    setSite('All Sites');
    setChartFilter('All Charts');
    setDateOpen(false);
  };

  const yearOptions = ['2026', '2025', '2024', '2023'];
  const chartOptions = ['All Charts', 'Safety & Incidents', 'Workforce & Social'];
  const showSafety = chartFilter === 'All Charts' || chartFilter === 'Safety & Incidents';
  const showWorkforce = chartFilter === 'All Charts' || chartFilter === 'Workforce & Social';

  const boxCls = 'relative h-[48px] rounded-[10px] border border-[#CBD5E1] bg-white';
  const notchCls =
    'pointer-events-none absolute -top-2 left-2 z-10 bg-white px-1 text-[11px] font-bold uppercase tracking-wide text-[#0F172A]';

  const ocAxis = axisTicks(Math.max(1, ...openClosed.flatMap((r) => [r.closed, r.open])), 'half');
  const swAxis = axisTicks(Math.max(1, ...socialWelfareRows.map((r) => r.value)), 'int');

  let chartIdx = 0;
  const nextIdx = () => chartIdx++;

  return (
    <div className="dashboard-scroll flex w-full flex-1 flex-col gap-[14px]" style={{ overflowY: 'auto', minHeight: 0 }}>
      {/* Executive Summary Banner */}
      <div
        className="banner-slide-down flex w-full flex-col gap-3 text-white sm:flex-row sm:flex-wrap sm:items-center sm:gap-4"
        style={{
          backgroundColor: GREEN,
          borderRadius: 12,
          padding: '16px 16px',
          boxShadow: '0 4px 12px rgba(6, 54, 38, 0.14)',
          justifyContent: 'space-between',
        }}
      >
        <div className="flex shrink-0 items-center gap-3.5">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center text-white"
            style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 10 }}
          >
            <LayoutDashboard className="h-5 w-5" />
          </div>
          <div className="flex items-center gap-3.5">
            <div>
              <div className="text-[22px] font-bold leading-none">
                <CountUp value={totalRecords} refreshKey={refreshKey} />
              </div>
              <div className="mt-1 text-[10.5px] font-semibold uppercase tracking-wide" style={{ color: '#CBD5E1' }}>
                Total Records
              </div>
            </div>
            <span style={{ width: 1, height: 34, backgroundColor: 'rgba(255,255,255,0.2)' }} />
          </div>
        </div>
        <div className="min-w-0 flex-1 px-2">
          <h2 className="truncate text-[16.5px] font-bold tracking-tight text-white">Overall Dashboard</h2>
          <p className="mt-0.5 max-w-[680px] text-[12.5px] leading-snug" style={{ color: '#CBD5E1' }}>
            Your organization is maintaining strong ESG &amp; workforce safety compliance across active sites.
            {openSafety + openPoshGrievance > 0 ? (
              <>
                {' '}
                <span className="font-semibold" style={{ color: '#FBBF24' }}>
                  {openSafety + openPoshGrievance} open {openSafety + openPoshGrievance === 1 ? 'item needs' : 'items need'} attention
                </span>
                {focusParts.length > 0 && (
                  <>
                    {' '}with key focus areas in{' '}
                    <span className="font-semibold" style={{ color: '#FBBF24' }}>
                      {focusParts.join(', ')}
                    </span>
                    .
                  </>
                )}
              </>
            ) : (
              <> No outstanding actions require escalation at this time.</>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleExportPdf()}
          title="Download Social ESG PDF report"
          disabled={pdfOpen}
          className="ml-auto flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white px-[14px] text-[13px] font-semibold shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md active:scale-95 w-full sm:w-auto disabled:opacity-60 disabled:cursor-wait"
          style={{ color: GREEN }}
        >
          {pdfOpen ? (
            <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin" />
          ) : (
            <FileDown className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{pdfOpen ? 'Generating…' : 'Export PDF'}</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div
        className="relative z-40 dash-fade-up flex flex-col items-stretch gap-3 lg:flex-row lg:items-center"
        style={{
          backgroundColor: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: 12,
          padding: '10px 16px',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
        }}
      >
        <div className="flex shrink-0 items-center gap-2 lg:gap-2.5">
          <ListFilter className="h-4 w-4 text-[#0F172A]" />
          <span className="text-[13px] font-bold uppercase tracking-wide text-[#0F172A]">Filters</span>
          <span className="ml-1 hidden lg:block" style={{ width: 1, height: 24, backgroundColor: '#E2E8F0' }} />
        </div>
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className={boxCls}>
            <span className={notchCls}>Date Range</span>
            <button
              type="button"
              onClick={() => setDateOpen((p) => !p)}
              className="flex h-full w-full items-center gap-2 rounded-[10px] pl-3 pr-2.5 text-left transition hover:bg-slate-50"
            >
              <CalendarIcon className="h-4 w-4 shrink-0 text-[#94A3B8]" />
              <span className="flex-1 truncate text-[14px] text-[#64748B]">
                {startDate || endDate ? `${startDate || 'Start'} → ${endDate || 'End'}` : 'Start Date → End Date'}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#94A3B8]" />
            </button>
            {dateOpen && (
              <div
                className="absolute left-0 top-[calc(100%+6px)] z-[100] w-full sm:w-64 rounded-[10px] bg-white p-3"
                style={{ border: '1px solid #E2E8F0', boxShadow: '0 10px 25px rgba(0,0,0,0.12)' }}
              >
                <label className="mb-1 block text-[13px] font-bold uppercase text-slate-500">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mb-2 h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#3B82F6]"
                />
                <label className="mb-1 block text-[13px] font-bold uppercase text-slate-500">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 text-xs text-slate-800 outline-none focus:border-[#3B82F6]"
                />
              </div>
            )}
          </div>
          <div className={boxCls}>
            <span className={notchCls}>Year</span>
            <AnimatedSelect
              value={year}
              onChange={setYear}
              options={yearOptions}
              className="flex h-full w-full items-center rounded-[10px] bg-transparent pl-3 pr-8 text-sm font-medium text-[#0F172A]"
            />
          </div>
          <div className={boxCls}>
            <span className={notchCls}>Site</span>
            <AnimatedSelect
              value={site}
              onChange={setSite}
              options={sites}
              className="flex h-full w-full items-center rounded-[10px] bg-transparent pl-3 pr-8 text-sm font-medium text-[#0F172A]"
            />
          </div>
          <div className={boxCls}>
            <span className={notchCls}>Charts</span>
            <AnimatedSelect
              value={chartFilter}
              onChange={setChartFilter}
              options={chartOptions}
              className="flex h-full w-full items-center rounded-[10px] bg-transparent pl-3 pr-8 text-sm font-medium"
              textStyle={{ color: chartFilter === 'All Charts' ? '#94A3B8' : '#0F172A' }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          title="Refresh charts"
          className="flex shrink-0 items-center justify-center self-stretch rounded-[10px] border border-[#CBD5E1] bg-white text-slate-700 transition hover:bg-slate-50 active:scale-95 lg:self-auto"
          style={{ width: 40, height: 40 }}
        >
          <RefreshCw className={`h-4 w-4 ${spinning ? 'refresh-spin' : ''}`} />
        </button>
        <button
          type="button"
          onClick={resetFilters}
          title="Reset Filters"
          className="flex shrink-0 items-center justify-center self-stretch rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-95 lg:self-auto"
          style={{ height: 40 }}
        >
          Reset
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="relative z-10 grid grid-cols-1 gap-[14px] sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((k, idx) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="dash-fade-up flex items-center border border-[#E2E8F0] bg-white transition-all duration-200 hover:border-[#063626]/40 hover:bg-[#F8FAFC]"
              style={{
                borderRadius: 12,
                padding: '14px 18px',
                animationDelay: `${idx * 130}ms`,
                gap: 14,
              }}
            >
              <span
                className="flex shrink-0 items-center justify-center"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  backgroundColor: k.bg,
                  border: `1px solid ${k.badgeBorder}`,
                  color: k.color,
                }}
              >
                <Icon className="h-[19px] w-[19px]" />
              </span>
              <div className="min-w-0">
                <div className="text-[20px] font-extrabold leading-tight text-[#0F172A]">
                  <CountUp value={k.value} refreshKey={refreshKey} />
                </div>
                <div
                  className="truncate text-[10.5px] font-bold uppercase text-[#475569]"
                  style={{ letterSpacing: '0.05em' }}
                >
                  {k.label}
                </div>
                <div className="mt-0.5 truncate text-[12px] font-medium text-[#64748B]">{k.caption}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div ref={chartsGridRef} className="flex flex-col gap-[16px]">
        {/* Row 1 */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
          {/* Column 1: Workforce by Department */}
          {showWorkforce && (
            <div className="min-h-[360px] h-full flex flex-col justify-between">
              <ChartCard title="WORKFORCE BY DEPARTMENT" index={nextIdx()} pdfId="workforce" className="h-full">
                <div className="flex-1 flex items-center justify-center">
                  <DonutChart segments={deptSegments} mounted={mounted} centerLabel="Employees" />
                </div>
              </ChartCard>
            </div>
          )}

          {/* Column 2: Gender Distribution */}
          {showWorkforce && (
            <div className="min-h-[360px] h-full flex flex-col justify-between">
              <ChartCard title="GENDER DISTRIBUTION" index={nextIdx()} pdfId="gender" className="h-full">
                <div className="flex-1 flex items-center justify-center">
                  <DonutChart segments={genderSegments} mounted={mounted} centerLabel="Total Workforce" />
                </div>
              </ChartCard>
            </div>
          )}
        </div>

        {/* Row 2 */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 items-stretch">
          {/* Column 1: Open / Closed Status */}
          {showSafety && (
            <div className="min-h-[360px] h-full flex flex-col justify-between">
              <ChartCard title="Open / Closed Status" index={nextIdx()} plainTitle pdfId="openclosed" className="h-full">
                <div className="flex-1 flex flex-col items-center justify-center gap-2">
                  <div className="mb-3 flex items-center justify-center gap-5">
                    <span className="flex items-center gap-1.5 text-[12px] font-medium text-[#334155]">
                      <span className="h-[10px] w-[10px] rounded-[3px]" style={{ backgroundColor: '#198754' }} />
                      Closed
                    </span>
                    <span className="flex items-center gap-1.5 text-[12px] font-medium text-[#334155]">
                      <span className="h-[10px] w-[10px] rounded-[3px]" style={{ backgroundColor: '#C5A45D' }} />
                      Open
                    </span>
                  </div>
                  <div className="flex flex-col w-full max-w-[340px]">
                    {[...openClosed].reverse().map((row, rowIdx) => (
                      <div
                        key={row.label}
                        className="relative flex items-start gap-2 rounded-md px-1 py-1.5"
                      >
                        <div className="w-[84px] shrink-0 pt-1 text-right text-[12.5px] font-bold leading-tight text-[#1E293B]">{row.label}</div>
                        <div className="relative flex-1">
                          {ocAxis.ticks.map((t) => (
                            <span
                              key={t}
                              className="absolute inset-y-0"
                              style={{
                                left: `${(t / ocAxis.axisMax) * 100}%`,
                                width: 1,
                                backgroundImage: 'linear-gradient(to bottom, #E2E8F0 55%, transparent 45%)',
                                backgroundSize: '1px 6px',
                                backgroundRepeat: 'repeat-y',
                              }}
                            />
                          ))}
                          <div
                            className="relative mb-1 flex h-[22px] items-center"
                            style={{
                              width: mounted ? `${(row.closed / ocAxis.axisMax) * 100}%` : '0%',
                              minWidth: row.closed > 0 ? 22 : 0,
                              backgroundColor: '#198754',
                              borderRadius: '0 5px 5px 0',
                              transition: 'width 1800ms cubic-bezier(0.22, 1, 0.36, 1)',
                              transitionDelay: `${rowIdx * 160}ms`,
                            }}
                          >
                            {row.closed > 0 && <span className="w-full text-center text-[12px] font-bold text-white">{row.closed}</span>}
                          </div>
                          <div
                            className="relative flex h-[22px] items-center"
                            style={{
                              width: mounted ? `${(row.open / ocAxis.axisMax) * 100}%` : '0%',
                              minWidth: row.open > 0 ? 22 : 0,
                              backgroundColor: '#C5A45D',
                              borderRadius: '0 5px 5px 0',
                              transition: 'width 1800ms cubic-bezier(0.22, 1, 0.36, 1)',
                              transitionDelay: `${rowIdx * 160 + 90}ms`,
                            }}
                          >
                            {row.open > 0 && <span className="w-full text-center text-[12px] font-bold text-white">{row.open}</span>}
                          </div>
                        </div>
                      </div>
                    ))}
                    <div className="relative ml-[98px] mt-1 h-4">
                      {ocAxis.ticks.map((t) => (
                        <span key={t} className="absolute -translate-x-1/2 text-[10px] font-medium text-[#94A3B8]" style={{ left: `${(t / ocAxis.axisMax) * 100}%` }}>
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </ChartCard>
            </div>
          )}

          {/* Column 2: Social & Welfare Distribution */}
          {showWorkforce && (
            <div className="min-h-[360px] h-full flex flex-col justify-between">
              <ChartCard title="Social & Welfare Distribution" index={nextIdx()} plainTitle showDrag pdfId="social" className="h-full">
                <div className="flex-1 flex flex-col items-center justify-center gap-2 w-full">
                  <div className="flex flex-col gap-1 w-full max-w-[400px]">
                    {socialWelfareRows.map((row, rowIdx) => (
                      <div
                        key={row.label}
                        className="relative flex items-center gap-2 rounded-md px-1 py-1.5"
                      >
                        <div className="w-[138px] shrink-0 whitespace-nowrap py-0.5 text-right text-[12.5px] font-bold leading-normal text-[#1E293B]">{row.label}</div>
                        <span className="self-stretch" style={{ width: 1, backgroundColor: '#CBD5E1' }} />
                        <div className="relative h-[24px] flex-1">
                          {swAxis.ticks.map((t) => (
                            <span
                              key={t}
                              className="absolute inset-y-0"
                              style={{
                                left: `${(t / swAxis.axisMax) * 100}%`,
                                width: 1,
                                backgroundImage: 'linear-gradient(to bottom, #E2E8F0 55%, transparent 45%)',
                                backgroundSize: '1px 6px',
                                backgroundRepeat: 'repeat-y',
                              }}
                            />
                          ))}
                          <div
                            className="relative h-full"
                            style={{
                              width: mounted ? `${(row.value / swAxis.axisMax) * 100}%` : '0%',
                              maxWidth: '92%',
                              backgroundColor: row.color,
                              borderRadius: '0 5px 5px 0',
                              transition: 'width 1800ms cubic-bezier(0.22, 1, 0.36, 1)',
                              transitionDelay: `${rowIdx * 160}ms`,
                            }}
                          />
                          <span
                            className="absolute top-1/2 -translate-y-1/2 text-[13px] font-bold text-[#0F172A] transition-opacity duration-500"
                            style={{
                              left: `min(calc(${(row.value / swAxis.axisMax) * 100}% + 8px), calc(100% - 14px))`,
                              opacity: mounted ? 1 : 0,
                              transitionDelay: `${420 + rowIdx * 160}ms`,
                            }}
                          >
                            {row.value}
                          </span>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center gap-2 px-1 mt-2">
                      <div className="w-[138px] shrink-0" />
                      <span className="mx-1" style={{ width: 1 }} />
                      <div className="relative h-4 flex-1">
                        {swAxis.ticks.map((t) => (
                          <span key={t} className="absolute -translate-x-1/2 text-[10px] font-medium text-[#94A3B8]" style={{ left: `${(t / swAxis.axisMax) * 100}%` }}>
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </ChartCard>
            </div>
          )}
        </div>
      </div>

      <PdfExportLoadingModal open={pdfOpen} stage={pdfStage} />
    </div>
  );
};
