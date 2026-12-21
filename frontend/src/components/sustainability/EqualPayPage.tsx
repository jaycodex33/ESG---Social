import React, { useEffect, useMemo, useState } from 'react';
import { BadgeDollarSign, CheckCircle2, MoreVertical, Pencil, Trash2 } from 'lucide-react';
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
import { exportToSustain360Excel } from '../../shared/utils/styledExcelExport';

const PAGE_SIZE = 10;

const ALL = 'All';

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const text = (value: unknown, fallback = '—'): string => {
  const str = String(value ?? '').trim();
  return str === '' ? fallback : str;
};

const formatMoney = (value: unknown): string => {
  const amount = num(value);
  return amount > 0 ? `₹${amount.toLocaleString('en-IN')}` : '—';
};

const payGapBadgeCls = (status: string): string => {
  switch (status) {
    case 'Equal / Compliant':
      return 'bg-[#DCFCE7] text-[#15803D]';
    case 'Action Needed':
      return 'bg-[#FEF2F2] text-[#DC2626]';
    default:
      return 'bg-slate-100 text-slate-700';
  }
};

const payGapColorCls = (pct: number): string => {
  if (pct === 0) return 'text-[#15803D]';
  if (pct <= 5) return 'text-[#059669]';
  if (pct <= 10) return 'text-[#D97706]';
  return 'text-[#DC2626]';
};

export const EqualPayPage: React.FC<{
  records: EsgRecord[];
  onAdd: () => void;
  onView: (record: EsgRecord) => void;
  onEdit: (record: EsgRecord) => void;
  onDelete: (id: string) => void;
  onMarkComplete: (record: EsgRecord) => void;
}> = ({ records, onAdd, onView, onEdit, onDelete, onMarkComplete }) => {
  const [deptQuery, setDeptQuery] = useState('');
  const [roleQuery, setRoleQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(ALL);
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  useCloseHeaderFilter(Boolean(openFilter), () => setOpenFilter(null));
  const toggleFilter = (col: string) =>
    setOpenFilter((prev) => (prev === col ? null : col));

  const equalPay = useMemo(
    () =>
      (records || [])
        .filter((r) => r.subModuleCode === 'SPM.E' || Boolean(r.equalPayStatus || r.department))
        .sort((a, b) => {
          const ta = new Date(String(a.createdAt || '')).getTime();
          const tb = new Date(String(b.createdAt || '')).getTime();
          return Number.isNaN(tb) || Number.isNaN(ta) ? 0 : tb - ta;
        }),
    [records]
  );

  const kpis = useMemo(() => {
    const total = equalPay.length;
    const avgGap =
      total > 0
        ? Math.round(
            (equalPay.reduce((sum, r) => sum + num(r.payGapPct), 0) / total) * 10
          ) / 10
        : 0;
    const totalPromotions = equalPay.reduce((sum, r) => sum + num(r.promotionsGiven), 0);
    const compliantCount = equalPay.filter(
      (r) => String(r.equalPayStatus || '') === 'Equal / Compliant'
    ).length;
    const compliantPct = total > 0 ? Math.round((compliantCount / total) * 100) : 0;

    return [
      {
        label: 'Total Roles Tracked',
        value: total,
        icon: BadgeDollarSign,
        bg: '#EFF6FF',
        color: '#2563EB',
      },
      {
        label: 'Average Pay Gap %',
        value: `${avgGap}%`,
        icon: BadgeDollarSign,
        bg: '#FEF3C7',
        color: avgGap === 0 ? '#15803D' : avgGap <= 5 ? '#059669' : '#D97706',
      },
      {
        label: 'Total Promotions Given',
        value: totalPromotions,
        icon: BadgeDollarSign,
        bg: '#ECFDF5',
        color: '#059669',
      },
      {
        label: 'Compliant Roles %',
        value: `${compliantPct}%`,
        icon: BadgeDollarSign,
        bg: compliantPct === 100 ? '#DCFCE7' : '#F0FDF4',
        color: '#15803D',
      },
    ];
  }, [equalPay]);

  const filtered = useMemo(() => {
    const deptQ = deptQuery.trim().toLowerCase();
    const roleQ = roleQuery.trim().toLowerCase();
    return equalPay.filter((rec) => {
      if (deptQ && !String(rec.department || '').toLowerCase().includes(deptQ)) return false;
      if (roleQ && !String(rec.jobRole || '').toLowerCase().includes(roleQ)) return false;
      if (statusFilter !== ALL && String(rec.equalPayStatus || '') !== statusFilter) return false;
      return true;
    });
  }, [equalPay, deptQuery, roleQuery, statusFilter]);

  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [deptQuery, roleQuery, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const departmentOptions = useMemo(() => {
    const set = new Set<string>(['HSE & Safety', 'Operations', 'HR', 'Finance', 'IT', 'Admin']);
    equalPay.forEach((r) => {
      const d = String(r.department || '').trim();
      if (d) set.add(d);
    });
    return Array.from(set).sort();
  }, [equalPay]);

  const statusOptions = ['Equal / Compliant', 'Action Needed'];

  const handleExportExcel = async () => {
    const headers = [
      'Department',
      'Role / Designation',
      'Male Avg. Salary (₹)',
      'Female Avg. Salary (₹)',
      'Pay Gap %',
      'Promotions Given',
      'Status',
    ];
    const rows = pagedRows.map((rec) => [
      text(rec.department),
      text(rec.jobRole),
      formatMoney(rec.maleMedianPay),
      formatMoney(rec.femaleMedianPay),
      `${num(rec.payGapPct).toFixed(2)}%`,
      num(rec.promotionsGiven).toString(),
      text(rec.equalPayStatus),
    ]);
    await exportToSustain360Excel(
      'Equal Pay & Opportunity',
      'EqualPay',
      headers,
      rows,
      { bannerTextColor: 'FF063626', minColumnWidth: 20, maxColumnWidth: 34 }
    );
  };

  return (
    <div className="flex w-full animate-fade-in flex-1 flex-col">
      <ModuleBanner
        title="Equal Pay & Opportunity"
        subtitle={`Pay equity analysis across ${equalPay.length} role${equalPay.length === 1 ? '' : 's'} — gender pay gap & promotion tracking`}
        icon={BadgeDollarSign}
        addLabel="Add Pay Equity Record"
        onAdd={onAdd}
        onExportExcel={() => void handleExportExcel().catch(() => undefined)}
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
          activeIndex={-1}
        />

        <section className="records-table w-full overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="bg-[#F8FAF9]">
                  <th className={`${thCls} text-center`}>S.No</th>
                  <th className={thCls}>
                    Department
                    <ThFilterButton
                      label="Department"
                      active={Boolean(deptQuery)}
                      open={openFilter === 'department'}
                      onToggle={() => toggleFilter('department')}
                    >
                      <SelectFilterPopover
                        options={departmentOptions}
                        value={deptQuery}
                        onApply={(v) => {
                          setDeptQuery(v);
                          setOpenFilter(null);
                        }}
                      />
                    </ThFilterButton>
                  </th>
                  <th className={thCls}>
                    Role / Designation
                    <ThFilterButton
                      label="Role / Designation"
                      active={Boolean(roleQuery)}
                      open={openFilter === 'jobRole'}
                      onToggle={() => toggleFilter('jobRole')}
                    >
                      <TextFilterPopover
                        value={roleQuery}
                        placeholder="Filter..."
                        onLiveChange={(v) => setRoleQuery(v)}
                        onApply={(v) => {
                          setRoleQuery(v);
                          setOpenFilter(null);
                        }}
                      />
                    </ThFilterButton>
                  </th>
                  <th className={`${thCls} text-right`}>
                    Male Avg. (₹)
                  </th>
                  <th className={`${thCls} text-right`}>
                    Female Avg. (₹)
                  </th>
                  <th className={`${thCls} text-center`}>
                    Pay Gap %
                  </th>
                  <th className={`${thCls} text-center`}>
                    Promotions
                  </th>
                  <th className={thCls}>
                    Status
                    <ThFilterButton
                      label="Status"
                      active={statusFilter !== ALL}
                      open={openFilter === 'equalPayStatus'}
                      onToggle={() => toggleFilter('equalPayStatus')}
                    >
                      <SelectFilterPopover
                        options={statusOptions}
                        value={statusFilter === ALL ? '' : statusFilter}
                        onApply={(v) => {
                          setStatusFilter(v || ALL);
                          setOpenFilter(null);
                        }}
                      />
                    </ThFilterButton>
                  </th>
                  <th className={`${thCls} text-center`}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-0">
                      <EmptyTableState />
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((rec, index) => {
                    const gap = num(rec.payGapPct);
                    const status = text(rec.equalPayStatus);
                    const isRecent = rec.id === (filtered[0]?.id || '');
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
                          {(safePage - 1) * PAGE_SIZE + index + 1}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-slate-700">
                          {text(rec.department)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] font-semibold text-slate-900">
                          {text(rec.jobRole)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-right font-bold text-slate-900">
                          {formatMoney(rec.maleMedianPay)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-right font-bold text-slate-900">
                          {formatMoney(rec.femaleMedianPay)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-center font-bold">
                          <span className={payGapColorCls(gap)}>{gap.toFixed(2)}%</span>
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-center font-bold text-slate-900">
                          {num(rec.promotionsGiven)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-center">
                          <span
                            className={`inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold ${payGapBadgeCls(status)}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td
                          className="whitespace-nowrap px-[18px] py-[14px] text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="relative inline-flex" data-epmenu>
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
                                  {String(rec.equalPayStatus) !== 'Equal / Compliant' && (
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
                                          `Remove pay equity record for ${text(rec.jobRole)}?`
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

export default EqualPayPage;
