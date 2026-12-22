import React, { useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness, Building2, Eye, Pencil, Trash2, UserCheck, UserPlus, Users } from 'lucide-react';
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
import { PEOPLE_DROPDOWN_OPTIONS, exportEmployeeDetailsExcel } from '../../shared/utils/peopleExport';

interface EmployeeDetailsPageProps {
  records: EsgRecord[];
  onAdd: () => void;
  onView: (record: EsgRecord) => void;
  onEdit: (record: EsgRecord) => void;
  onDelete: (id: string) => void;
  author?: { fullName?: string; email?: string; company?: string; role?: string; sector?: string } | null;
}

const ALL = 'All';
const PAGE_SIZE = 10;

const statusOf = (rec: EsgRecord): string => String(rec.employmentStatus || 'Active');

const statusBadgeCls = (status: string): string => {
  switch (status) {
    case 'Active':
      return 'bg-[#DCFCE7] text-[#15803D]';
    case 'Probation':
    case 'On Leave':
      return 'bg-[#EEF2FF] text-[#4F46E5]';
    case 'Inactive':
      return 'bg-slate-100 text-slate-600';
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

const timeOf = (rec: EsgRecord): number => {
  const t = new Date(String(rec.dateOfJoining || rec.createdAt || '')).getTime();
  return Number.isNaN(t) ? 0 : t;
};

export const EmployeeDetailsPage: React.FC<EmployeeDetailsPageProps> = ({
  records,
  onAdd,
  onView,
  onEdit,
  onDelete,
}) => {
  const [idQuery, setIdQuery] = useState('');
  const [mobileQuery, setMobileQuery] = useState('');
  const [nameQuery, setNameQuery] = useState('');
  const [joiningDate, setJoiningDate] = useState('');
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  useCloseHeaderFilter(Boolean(openFilter), () => setOpenFilter(null));
  const toggleFilter = (col: string) =>
    setOpenFilter((prev) => (prev === col ? null : col));
  const [filters, setFilters] = useState<Record<string, string>>({
    gender: ALL,
    department: ALL,
    employmentStatus: ALL,
    site: ALL,
  });
  const [activeKpi, setActiveKpi] = useState(0);
  const [joinedThisMonth, setJoinedThisMonth] = useState(false);

  const employees = useMemo(
    () =>
      (records || [])
        .filter((r) => r.fullName || r.employeeId || r.employeeName)
        .sort((a, b) => timeOf(b) - timeOf(a)),
    [records]
  );

  const kpis = useMemo(() => {
    const total = employees.length;
    const active = employees.filter((r) => statusOf(r) === 'Active').length;
    const departments = new Set(
      employees.map((r) => String(r.department || '').trim()).filter(Boolean)
    ).size;
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const newJoiners = employees.filter((r) =>
      String(r.dateOfJoining || '').slice(0, 7) === currentMonth
    ).length;

    return [
      {
        label: 'Total Employees',
        value: total,
        icon: Users,
        bg: '#DCFCE7',
        color: '#059669',
      },
      {
        label: 'Active Employees',
        value: active,
        icon: UserCheck,
        bg: '#DBEAFE',
        color: '#2563EB',
      },
      {
        label: 'Departments',
        value: departments,
        icon: Building2,
        bg: '#F3E8FF',
        color: '#7C3AED',
      },
      {
        label: 'New Joiners',
        value: newJoiners,
        icon: UserPlus,
        bg: '#FEF3C7',
        color: '#D97706',
      },
    ];
  }, [employees]);

  // Site options for the header filter: sites present in records, synced
  // with the base list used by the form/Dashboard.
  const siteFilterOptions = useMemo(() => {
    const set = new Set<string>(PEOPLE_DROPDOWN_OPTIONS.sites);
    employees.forEach((r) => {
      const s = String(r.sitePlant || r.workLocation || '').trim();
      if (s) set.add(s);
    });
    return Array.from(set).sort();
  }, [employees]);

  const filtered = useMemo(() => {
    const idQ = idQuery.trim().toLowerCase();
    const nameQ = nameQuery.trim().toLowerCase();
    const mobileQ = mobileQuery.trim().toLowerCase();
    return employees.filter((rec) => {
      if (idQ && !String(rec.employeeId ?? '').toLowerCase().includes(idQ)) return false;
      if (
        nameQ &&
        !String(rec.fullName || rec.employeeName || '').toLowerCase().includes(nameQ)
      )
        return false;
      if (mobileQ && !String(rec.phone ?? '').toLowerCase().includes(mobileQ)) return false;
      if (joiningDate && String(rec.dateOfJoining || '').slice(0, 10) !== joiningDate)
        return false;
      if (joinedThisMonth) {
        const now = new Date();
        const cm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        if (String(rec.dateOfJoining || '').slice(0, 7) !== cm) return false;
      }
      if (filters.gender !== ALL && String(rec.gender || '') !== filters.gender) return false;
      if (filters.department !== ALL && String(rec.department || '') !== filters.department) return false;
      if (filters.employmentStatus !== ALL && statusOf(rec) !== filters.employmentStatus) return false;
      if (filters.site !== ALL && String(rec.sitePlant || rec.workLocation || '') !== filters.site) return false;
      return true;
    });
  }, [employees, idQuery, nameQuery, mobileQuery, joiningDate, filters, joinedThisMonth]);

  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [idQuery, nameQuery, mobileQuery, joiningDate, filters, joinedThisMonth]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="flex w-full animate-fade-in flex-1 flex-col">
      <ModuleBanner
        title="Employee Details"
        subtitle={`Workforce master directory — ${employees.length} employee${employees.length === 1 ? '' : 's'} registered`}
        icon={BriefcaseBusiness}
        addLabel="Add Employee Details"
        onAdd={onAdd}
        onExportExcel={() => void exportEmployeeDetailsExcel(filtered).catch(() => undefined)}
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
              employmentStatus: idx === 1 ? 'Active' : ALL,
            }));
            setJoinedThisMonth(idx === 3);
            if (idx === 3) setJoiningDate('');
          }}
        />

      <section className="records-table w-full overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="bg-[#F8FAF9] sticky top-0 z-10">
                <th className={`${thCls} text-center`}>S.No</th>
                <th className={thCls}>
                  Employee ID
                  <ThFilterButton
                    label="Employee ID"
                    active={Boolean(idQuery)}
                    open={openFilter === 'employeeId'}
                    onToggle={() => toggleFilter('employeeId')}
                  >
                    <TextFilterPopover
                      value={idQuery}
                      placeholder="Filter..."
                      onLiveChange={(v) => setIdQuery(v)} onApply={(v) => { setIdQuery(v);
                        setOpenFilter(null);
                      }}
                    />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Employee Name
                  <ThFilterButton
                    label="Employee Name"
                    active={Boolean(nameQuery)}
                    open={openFilter === 'employeeName'}
                    onToggle={() => toggleFilter('employeeName')}
                  >
                    <TextFilterPopover
                      value={nameQuery}
                      placeholder="Filter..."
                      onLiveChange={(v) => setNameQuery(v)} onApply={(v) => { setNameQuery(v);
                        setOpenFilter(null);
                      }}
                    />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Gender
                  <ThFilterButton
                    label="Gender"
                    active={filters.gender !== ALL}
                    open={openFilter === 'gender'}
                    onToggle={() => toggleFilter('gender')}
                  >
                    <SelectFilterPopover
                      options={PEOPLE_DROPDOWN_OPTIONS.genders}
                      value={filters.gender === ALL ? '' : filters.gender}
                      onApply={(v) => {
                        setFilters((prev) => ({ ...prev, gender: v || ALL }));
                        setOpenFilter(null);
                      }}
                    />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Mobile Number
                  <ThFilterButton
                    label="Mobile Number"
                    active={Boolean(mobileQuery)}
                    open={openFilter === 'phone'}
                    onToggle={() => toggleFilter('phone')}
                  >
                    <TextFilterPopover
                      value={mobileQuery}
                      placeholder="Filter..."
                      onLiveChange={(v) => setMobileQuery(v)} onApply={(v) => { setMobileQuery(v);
                        setOpenFilter(null);
                      }}
                    />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Department
                  <ThFilterButton
                    label="Department"
                    active={filters.department !== ALL}
                    open={openFilter === 'department'}
                    onToggle={() => toggleFilter('department')}
                  >
                    <SelectFilterPopover
                      options={PEOPLE_DROPDOWN_OPTIONS.departments}
                      value={filters.department === ALL ? '' : filters.department}
                      onApply={(v) => {
                        setFilters((prev) => ({ ...prev, department: v || ALL }));
                        setOpenFilter(null);
                      }}
                    />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Site / Plant
                  <ThFilterButton
                    label="Site / Plant"
                    active={filters.site !== ALL}
                    open={openFilter === 'site'}
                    onToggle={() => toggleFilter('site')}
                  >
                    <SelectFilterPopover
                      options={siteFilterOptions}
                      value={filters.site === ALL ? '' : filters.site}
                      onApply={(v) => {
                        setFilters((prev) => ({ ...prev, site: v || ALL }));
                        setOpenFilter(null);
                      }}
                    />
                  </ThFilterButton>
                </th>
                <th className={thCls}>
                  Date of Joining
                  <ThFilterButton
                    label="Date of Joining"
                    active={Boolean(joiningDate)}
                    open={openFilter === 'dateOfJoining'}
                    onToggle={() => toggleFilter('dateOfJoining')}
                  >
                    <TextFilterPopover
                      type="date"
                      value={joiningDate}
                      onLiveChange={(v) => setJoiningDate(v)} onApply={(v) => { setJoiningDate(v);
                        setOpenFilter(null);
                      }}
                    />
                  </ThFilterButton>
                </th>
                <th className={`${thCls} text-center`}>
                  Status
                  <ThFilterButton
                    label="Status"
                    active={filters.employmentStatus !== ALL}
                    open={openFilter === 'employmentStatus'}
                    onToggle={() => toggleFilter('employmentStatus')}
                  >
                    <SelectFilterPopover
                      options={PEOPLE_DROPDOWN_OPTIONS.employmentStatuses}
                      value={filters.employmentStatus === ALL ? '' : filters.employmentStatus}
                      onApply={(v) => {
                        setFilters((prev) => ({ ...prev, employmentStatus: v || ALL }));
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
                  <td colSpan={10} className="p-0">
                    <EmptyTableState />
                  </td>
                </tr>
              ) : (
                pagedRows.map((rec, index) => {
                  const status = statusOf(rec);
                  const name = text(rec.fullName || rec.employeeName);
                  return (
                    <tr
                      key={rec.id}
                      className="border-t border-slate-100 bg-white transition hover:bg-[#F2FBF7]"
                    >
                      <td className="whitespace-nowrap px-3.5 py-3 text-center font-semibold text-slate-500">
                        {(safePage - 1) * PAGE_SIZE + index + 1}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 font-bold text-[#063626]">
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
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-700">{text(rec.gender)}</td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-700">{text(rec.phone)}</td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-700">{text(rec.department)}</td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-700">
                        {text(rec.sitePlant || rec.workLocation)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-slate-600">
                        {formatDate(rec.dateOfJoining)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-center">
                        <span
                          className={`inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold ${statusBadgeCls(status)}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-center">
                        <RowActionMenu
                          items={[
                            { label: 'View', icon: Eye, onClick: () => onView(rec) },
                            { label: 'Edit', icon: Pencil, onClick: () => onEdit(rec) },
                            {
                              label: 'Delete',
                              icon: Trash2,
                              danger: true,
                              onClick: () => {
                                if (window.confirm(`Remove employee ${name === '—' ? '' : name}?`)) {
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
        {filtered.length > 0 && (
          <TablePaginationFooter page={safePage} pageCount={pageCount} onPageChange={setPage} />
        )}
      </section>
      </div>
    </div>
  );
};

export default EmployeeDetailsPage;
