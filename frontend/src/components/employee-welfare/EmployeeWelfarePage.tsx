import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, HeartHandshake, MoreVertical, Pencil, ShieldCheck, Trash2, Users, Wallet } from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import { KpiCardRow, ModuleBanner } from '../../shared/components/dashboard/ModuleBanner';
import {
  SelectFilterPopover,
  TablePaginationFooter,
  TextFilterPopover,
  ThFilterButton,
  thCls,
  useCloseHeaderFilter,
} from '../../shared/components/dashboard/RecordsToolbar';
import { EmptyTableState } from '../../shared/components/common/EmptyTableState';
import { exportEmployeeWelfareExcel } from '../../shared/utils/peopleExport';

interface EmployeeWelfarePageProps {
  records: EsgRecord[];
  onAdd: () => void;
  onView: (record: EsgRecord) => void;
  onEdit: (record: EsgRecord) => void;
  onDelete: (id: string) => void;
  onMarkComplete: (record: EsgRecord) => void;
  author?: { fullName?: string; email?: string; company?: string; role?: string; sector?: string } | null;
}

const ALL = 'All';
const PAGE_SIZE = 10;

const welfareCategories = [
  'Health Insurance',
  'Provident Fund (PF)',
  'ESIC',
  'Term Life / Accident Cover',
  'Maternity / Paternity Welfare',
  'Employee Wellness & Wellbeing',
  'Canteen & Transport Facility',
];

const benefitStatuses = ['Active', 'Pending', 'Expired'];

const statusOf = (rec: EsgRecord): string => String(rec.benefitStatus || rec.status || 'Active');

const statusBadgeCls = (status: string): string => {
  switch (status) {
    case 'Active':
      return 'bg-[#DCFCE7] text-[#15803D]';
    case 'Pending':
      return 'bg-[#EEF2FF] text-[#4F46E5]';
    case 'Expired':
      return 'bg-rose-100 text-rose-700';
    default:
      return 'bg-slate-100 text-slate-700';
  }
};

const text = (value: unknown, fallback = '—'): string => {
  const str = String(value ?? '').trim();
  return str === '' ? fallback : str;
};

const formatDate = (value: unknown): string => {
  const str = String(value || '');
  if (!str) return '—';
  const date = new Date(str);
  if (Number.isNaN(date.getTime())) return str;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const amountFormat = (value: unknown): string => {
  const amount = Number(value || 0);
  return amount > 0 ? `₹${amount.toLocaleString('en-IN')}` : '—';
};

const timeOf = (rec: EsgRecord): number => {
  const t = new Date(String(rec.startDate || rec.createdAt || '')).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export const EmployeeWelfarePage: React.FC<EmployeeWelfarePageProps> = ({
  records,
  onAdd,
  onView,
  onEdit,
  onDelete,
  onMarkComplete,
}) => {
  const [welfareIdQuery, setWelfareIdQuery] = useState('');
  const [employeeIdQuery, setEmployeeIdQuery] = useState('');
  const [nameQuery, setNameQuery] = useState('');
  const [amountQuery, setAmountQuery] = useState('');
  const [startDateQuery, setStartDateQuery] = useState('');
  const [endDateQuery, setEndDateQuery] = useState('');
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  useCloseHeaderFilter(Boolean(openFilter), () => setOpenFilter(null));
  const toggleFilter = (col: string) =>
    setOpenFilter((prev) => (prev === col ? null : col));
  const [filters, setFilters] = useState<Record<string, string>>({
    category: ALL,
    status: ALL,
    benefitType: ALL,
  });
  const [activeKpi, setActiveKpi] = useState(0);

  const welfare = useMemo(
    () => (records || []).slice().sort((a, b) => timeOf(b) - timeOf(a)),
    [records]
  );

  const kpis = useMemo(() => {
    const total = welfare.length;
    const benefited = new Set(
      welfare
        .map((r) => String(r.employeeId || r.employeeName || r.employeeNameOrId || '').trim())
        .filter(Boolean)
    ).size;
    const active = welfare.filter((r) => statusOf(r) === 'Active').length;
    const totalAmount = welfare.reduce((sum, r) => {
      const amt = Number(r.amount || r.coverageAmount || 0);
      return sum + (Number.isFinite(amt) ? amt : 0);
    }, 0);

    return [
      {
        label: 'Total Welfare Records',
        value: total,
        icon: HeartHandshake,
        bg: '#DCFCE7',
        color: '#059669',
      },
      {
        label: 'Employees Benefited',
        value: benefited,
        icon: Users,
        bg: '#DBEAFE',
        color: '#2563EB',
      },
      {
        label: 'Active Benefits',
        value: active,
        icon: ShieldCheck,
        bg: '#FEF3C7',
        color: '#D97706',
      },
      {
        label: 'Total Welfare Value',
        value: `₹${totalAmount.toLocaleString('en-IN')}`,
        icon: Wallet,
        bg: '#CCFBF1',
        color: '#0D9488',
      },
    ];
  }, [welfare]);

  const filtered = useMemo(() => {
    const widQ = welfareIdQuery.trim().toLowerCase();
    const eidQ = employeeIdQuery.trim().toLowerCase();
    const nameQ = nameQuery.trim().toLowerCase();
    const amtQ = amountQuery.trim().toLowerCase();
    return welfare.filter((rec) => {
      if (
        widQ &&
        !String(rec.welfareRecordId || rec.id || '').toLowerCase().includes(widQ)
      )
        return false;
      if (eidQ && !String(rec.employeeId ?? '').toLowerCase().includes(eidQ)) return false;
      if (
        nameQ &&
        !String(rec.employeeName || rec.employeeNameOrId || '')
          .toLowerCase()
          .includes(nameQ)
      )
        return false;
      if (amtQ && !String(rec.amount ?? rec.coverageAmount ?? '').toLowerCase().includes(amtQ))
        return false;
      if (startDateQuery && String(rec.startDate || '').slice(0, 10) !== startDateQuery)
        return false;
      if (endDateQuery && String(rec.endDate || '').slice(0, 10) !== endDateQuery)
        return false;
      if (filters.category !== ALL && String(rec.welfareCategory || '') !== filters.category) return false;
      if (filters.benefitType !== ALL && String(rec.benefitType || '') !== filters.benefitType) return false;
      if (filters.status !== ALL && statusOf(rec) !== filters.status) return false;
      return true;
    });
  }, [
    welfare,
    welfareIdQuery,
    employeeIdQuery,
    nameQuery,
    amountQuery,
    startDateQuery,
    endDateQuery,
    filters,
  ]);

  const benefitTypes = useMemo(
    () =>
      Array.from(new Set(welfare.map((r) => String(r.benefitType || '')).filter(Boolean))).sort(),
    [welfare]
  );

  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [welfareIdQuery, employeeIdQuery, nameQuery, amountQuery, startDateQuery, endDateQuery, filters]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="flex w-full animate-fade-in flex-1 flex-col">
      <ModuleBanner
        title="Employee Welfare"
        subtitle={`Welfare benefits directory — ${welfare.length} benefit record${welfare.length === 1 ? '' : 's'} registered`}
        icon={HeartHandshake}
        addLabel="Create Welfare Record"
        onAdd={onAdd}
        onExportExcel={() => void exportEmployeeWelfareExcel(filtered).catch(() => undefined)}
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
            setFilters((prev) => ({
              ...prev,
              status: idx === 2 ? 'Active' : ALL,
            }));
          }}
        />

      <section className="records-table w-full overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="bg-[#F8FAF9]">
                <th className={`${thCls} text-center`}>S.No</th>
                <th className={thCls}>
                  Welfare Record ID
                  <ThFilterButton label="Welfare Record ID" active={Boolean(welfareIdQuery)} open={openFilter === 'welfareRecordId'} onToggle={() => toggleFilter('welfareRecordId')}>
                    <TextFilterPopover value={welfareIdQuery} placeholder="Filter..." onLiveChange={(v) => setWelfareIdQuery(v)} onApply={(v) => { setWelfareIdQuery(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Employee ID
                  <ThFilterButton label="Employee ID" active={Boolean(employeeIdQuery)} open={openFilter === 'employeeId'} onToggle={() => toggleFilter('employeeId')}>
                    <TextFilterPopover value={employeeIdQuery} placeholder="Filter..." onLiveChange={(v) => setEmployeeIdQuery(v)} onApply={(v) => { setEmployeeIdQuery(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Employee Name
                  <ThFilterButton label="Employee Name" active={Boolean(nameQuery)} open={openFilter === 'employeeName'} onToggle={() => toggleFilter('employeeName')}>
                    <TextFilterPopover value={nameQuery} placeholder="Filter..." onLiveChange={(v) => setNameQuery(v)} onApply={(v) => { setNameQuery(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Welfare Category
                  <ThFilterButton label="Welfare Category" active={filters.category !== ALL} open={openFilter === 'category'} onToggle={() => toggleFilter('category')}>
                    <SelectFilterPopover options={welfareCategories} value={filters.category === ALL ? '' : filters.category} onApply={(v) => { setFilters((prev) => ({ ...prev, category: v || ALL })); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Benefit Type
                  <ThFilterButton label="Benefit Type" active={filters.benefitType !== ALL} open={openFilter === 'benefitType'} onToggle={() => toggleFilter('benefitType')}>
                    <SelectFilterPopover options={benefitTypes} value={filters.benefitType === ALL ? '' : filters.benefitType} onApply={(v) => { setFilters((prev) => ({ ...prev, benefitType: v || ALL })); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-right`}>
                  Amount
                  <ThFilterButton label="Amount" active={Boolean(amountQuery)} open={openFilter === 'amount'} onToggle={() => toggleFilter('amount')}>
                    <TextFilterPopover value={amountQuery} placeholder="Filter..." onLiveChange={(v) => setAmountQuery(v)} onApply={(v) => { setAmountQuery(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>
                  Start Date
                  <ThFilterButton label="Start Date" active={Boolean(startDateQuery)} open={openFilter === 'startDate'} onToggle={() => toggleFilter('startDate')}>
                    <TextFilterPopover type="date" value={startDateQuery} onLiveChange={(v) => setStartDateQuery(v)} onApply={(v) => { setStartDateQuery(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>
                  End Date
                  <ThFilterButton label="End Date" active={Boolean(endDateQuery)} open={openFilter === 'endDate'} onToggle={() => toggleFilter('endDate')}>
                    <TextFilterPopover type="date" value={endDateQuery} onLiveChange={(v) => setEndDateQuery(v)} onApply={(v) => { setEndDateQuery(v); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>
                  Status
                  <ThFilterButton label="Status" active={filters.status !== ALL} open={openFilter === 'status'} onToggle={() => toggleFilter('status')}>
                    <SelectFilterPopover options={benefitStatuses} value={filters.status === ALL ? '' : filters.status} onApply={(v) => { setFilters((prev) => ({ ...prev, status: v || ALL })); setOpenFilter(null); }} />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, index) => {
                  const status = statusOf(rec);
                  const name = text(rec.employeeName || rec.employeeNameOrId || rec.fullName);
                  return (
                    <tr
                      key={rec.id}
                      onClick={() => onView(rec)}
                      className="border-t border-slate-100 bg-white transition hover:bg-[#F2FBF7]"
                    >
                      <td className="whitespace-nowrap px-3.5 py-3 text-center font-semibold text-slate-500">
                        {(safePage - 1) * PAGE_SIZE + index + 1}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 font-bold text-[#063626]">
                        {text(rec.welfareRecordId)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-700">
                        {text(rec.employeeId)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8F8EF] text-[12px] font-bold text-[#0A3C2D]">
                            {name === '—' ? '?' : name.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-semibold text-slate-900">{name}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        <span className="inline-flex rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[12px] font-semibold text-[#0A3C2D]">
                          {text(rec.welfareCategory)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-700">{text(rec.benefitType)}</td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-right font-bold text-slate-900">
                        {amountFormat(rec.amount || rec.coverageAmount)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-center text-slate-600">
                        {formatDate(rec.startDate || rec.enrollmentDate)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-center text-slate-600">
                        {formatDate(rec.endDate || rec.validTillDate)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-center">
                        <span
                          className={`inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold ${statusBadgeCls(status)}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-center">
                        <span className="relative inline-flex" data-ewmenu>
                          <button
                            type="button"
                            title="More actions"
                            aria-label="More actions"
                            aria-expanded={openMenuId === rec.id}
                            onClick={() =>
                              setOpenMenuId((prev) => (prev === rec.id ? null : rec.id))
                            }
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
                                {status !== 'Completed' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      onMarkComplete(rec);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Completed
                                  </button>
                                )}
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
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    if (
                                      window.confirm(
                                        `Remove welfare record ${text(rec.welfareRecordId)}?`
                                      )
                                    ) {
                                      onDelete(rec.id);
                                    }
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
        {filtered.length > 0 && (
          <TablePaginationFooter page={safePage} pageCount={pageCount} onPageChange={setPage} />
        )}
      </section>
      </div>
    </div>
  );
};

export default EmployeeWelfarePage;
