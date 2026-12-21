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

const statusBadgeCls = (status: string): string => {
  switch (status) {
    case 'Planned':
      return 'bg-[#FFF7ED] text-[#9C4221]';
    case 'In Progress':
      return 'bg-[#EFF6FF] text-[#1E40AF]';
    case 'Completed':
      return 'bg-[#DCFCE7] text-[#15803D]';
    default:
      return 'bg-slate-100 text-slate-700';
  }
};

const remainingBudgetCls = (total: number, spent: number): string => {
  if (spent > total && total > 0) return 'text-[#DC2626] font-bold';
  return 'text-[#15803D] font-bold';
};

export const CSRActivitiesPage: React.FC<{
  records: EsgRecord[];
  onAdd: () => void;
  onView: (record: EsgRecord) => void;
  onEdit: (record: EsgRecord) => void;
  onDelete: (id: string) => void;
  onMarkComplete: (record: EsgRecord) => void;
}> = ({ records, onAdd, onView, onEdit, onDelete, onMarkComplete }) => {
  const [categoryQuery, setCategoryQuery] = useState('');
  const [activityTitleQuery, setActivityTitleQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(ALL);
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  useCloseHeaderFilter(Boolean(openFilter), () => setOpenFilter(null));
  const toggleFilter = (col: string) =>
    setOpenFilter((prev) => (prev === col ? null : col));

  const csr = useMemo(
    () =>
      (records || [])
        .filter((r) => r.subModuleCode === 'SPM.C' || Boolean(r.activityTitle || r.category))
        .sort((a, b) => {
          const ta = new Date(String(a.createdAt || '')).getTime();
          const tb = new Date(String(b.createdAt || '')).getTime();
          return Number.isNaN(tb) || Number.isNaN(ta) ? 0 : tb - ta;
        }),
    [records]
  );

  const kpis = useMemo(() => {
    const totalActivities = csr.length;
    const totalBudget = csr.reduce((sum, r) => sum + num(r.totalBudget), 0);
    const totalSpent = csr.reduce((sum, r) => sum + num(r.spentBudget), 0);
    const remainingBudget = totalBudget - totalSpent;

    return [
      {
        label: 'Total Activities',
        value: totalActivities,
        icon: BadgeDollarSign,
        bg: '#EFF6FF',
        color: '#2563EB',
      },
      {
        label: 'Total Budget (₹)',
        value: `₹${totalBudget.toLocaleString('en-IN')}`,
        icon: BadgeDollarSign,
        bg: '#FEF3C7',
        color: '#D97706',
      },
      {
        label: 'Total Spent (₹)',
        value: `₹${totalSpent.toLocaleString('en-IN')}`,
        icon: BadgeDollarSign,
        bg: '#FCE7F3',
        color: '#BE123C',
      },
      {
        label: 'Remaining Budget (₹)',
        value: `₹${remainingBudget.toLocaleString('en-IN')}`,
        icon: BadgeDollarSign,
        bg: remainingBudget < 0 ? '#FEF2F2' : '#DCFCE7',
        color: remainingBudget < 0 ? '#DC2626' : '#15803D',
      },
    ];
  }, [csr]);

  const filtered = useMemo(() => {
    const catQ = categoryQuery.trim().toLowerCase();
    const titleQ = activityTitleQuery.trim().toLowerCase();
    return csr.filter((rec) => {
      const title = String(rec.activityTitle || '').toLowerCase();
      const customTitle = String(rec.activityTitleOther || '').toLowerCase();
      if (catQ && !String(rec.category || '').toLowerCase().includes(catQ)) return false;
      if (titleQ && !title.includes(titleQ) && !customTitle.includes(titleQ)) return false;
      if (statusFilter !== ALL && String(rec.status || '') !== statusFilter) return false;
      return true;
    });
  }, [csr, categoryQuery, activityTitleQuery, statusFilter]);

  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [categoryQuery, activityTitleQuery, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const categoryOptions = useMemo(() => {
    const set = new Set<string>([
      'Education Support',
      'Health & Medical Camp',
      'Environmental Protection',
      'Tree Plantation',
      'Community Development',
      'Women Empowerment',
      'Rural Development',
      'Skill Development',
    ]);
    csr.forEach((r) => {
      const c = String(r.category || '').trim();
      if (c) set.add(c);
    });
    return Array.from(set).sort();
  }, [csr]);

  const statusOptions = ['Planned', 'In Progress', 'Completed'];

  const handleExportExcel = async () => {
    const headers = [
      'Activity Title',
      'Category',
      'Activity Location / Village',
      'Date',
      'Total Budget (₹)',
      'Spent Budget (₹)',
      'Remaining Budget (₹)',
      'Beneficiaries Count',
      'Status',
    ];
    const rows = pagedRows.map((rec) => {
      const title = String(rec.activityTitle) === 'Other' ? String(rec.activityTitleOther || rec.activityTitle || '') : String(rec.activityTitle || '');
      const total = num(rec.totalBudget);
      const spent = num(rec.spentBudget);
      const remaining = total - spent;
      return [
        title,
        text(rec.category),
        text(rec.activityLocation),
        text(rec.activityDate),
        formatMoney(rec.totalBudget),
        formatMoney(rec.spentBudget),
        formatMoney(remaining),
        num(rec.beneficiariesCount).toString(),
        text(rec.status),
      ];
    });
    await exportToSustain360Excel(
      'CSR Activities',
      'CSRActivities',
      headers,
      rows,
      { bannerTextColor: 'FF063626', minColumnWidth: 20, maxColumnWidth: 34 }
    );
  };

  return (
    <div className="flex w-full animate-fade-in flex-1 flex-col">
      <ModuleBanner
        title="CSR Activities"
        subtitle={`Corporate social responsibility tracking across ${csr.length} activity${csr.length === 1 ? '' : 's'} — budget & beneficiary monitoring`}
        icon={BadgeDollarSign}
        addLabel="Add CSR Activity"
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
                    Activity Title
                    <ThFilterButton
                      label="Activity Title"
                      active={Boolean(activityTitleQuery)}
                      open={openFilter === 'activityTitle'}
                      onToggle={() => toggleFilter('activityTitle')}
                    >
                      <TextFilterPopover
                        value={activityTitleQuery}
                        placeholder="Filter..."
                        onLiveChange={(v) => setActivityTitleQuery(v)}
                        onApply={(v) => {
                          setActivityTitleQuery(v);
                          setOpenFilter(null);
                        }}
                      />
                    </ThFilterButton>
                  </th>
                  <th className={thCls}>
                    Category
                    <ThFilterButton
                      label="Category"
                      active={Boolean(categoryQuery)}
                      open={openFilter === 'category'}
                      onToggle={() => toggleFilter('category')}
                    >
                      <SelectFilterPopover
                        options={categoryOptions}
                        value={categoryQuery}
                        onApply={(v) => {
                          setCategoryQuery(v);
                          setOpenFilter(null);
                        }}
                      />
                    </ThFilterButton>
                  </th>
                  <th className={thCls}>Location / Village</th>
                  <th className={`${thCls} text-center`}>Date</th>
                  <th className={`${thCls} text-center`}>Beneficiaries</th>
                  <th className={`${thCls} text-right`}>Total Budget</th>
                  <th className={`${thCls} text-right`}>Spent Budget</th>
                  <th className={`${thCls} text-right`}>Remaining Budget</th>
                  <th className={thCls}>
                    Status
                    <ThFilterButton
                      label="Status"
                      active={statusFilter !== ALL}
                      open={openFilter === 'status'}
                      onToggle={() => toggleFilter('status')}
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
                    <td colSpan={11} className="p-0">
                      <EmptyTableState />
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((rec, index) => {
                    const total = num(rec.totalBudget);
                    const spent = num(rec.spentBudget);
                    const remaining = total - spent;
                    const status = text(rec.status);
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
                        <td className="whitespace-nowrap px-[18px] py-[14px] font-semibold text-slate-900">
                          {String(rec.activityTitle) === 'Other'
                            ? text(rec.activityTitleOther)
                            : text(rec.activityTitle)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-slate-700">
                          {text(rec.category)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-slate-700">
                          {text(rec.activityLocation)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-center text-slate-700">
                          {text(rec.activityDate)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-center font-bold text-slate-900">
                          {num(rec.beneficiariesCount)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-right font-bold text-slate-900">
                          {formatMoney(rec.totalBudget)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-right font-bold text-slate-900">
                          {formatMoney(rec.spentBudget)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-right font-bold">
                          <span className={remainingBudgetCls(total, spent)}>
                            {formatMoney(remaining)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-center">
                          <span
                            className={`inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold ${statusBadgeCls(status)}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td
                          className="whitespace-nowrap px-[18px] py-[14px] text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="relative inline-flex" data-csrmenu>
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
                                  {String(rec.status) !== 'Completed' && (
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
                                          `Remove CSR activity ${text(rec.activityTitle)}?`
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

export default CSRActivitiesPage;
