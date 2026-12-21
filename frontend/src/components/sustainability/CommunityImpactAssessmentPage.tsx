import React, { useEffect, useMemo, useState } from 'react';
import { BadgeDollarSign, CheckCircle2, MoreVertical, Pencil, Trash2, X } from 'lucide-react';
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

const impactLevelBadgeCls = (level: string): string => {
  switch (level) {
    case 'High Positive':
      return 'bg-[#DCFCE7] text-[#15803D]';
    case 'Medium Positive':
      return 'bg-[#E8F8EF] text-[#0A3C2D]';
    case 'Low Positive':
      return 'bg-[#FEF3C7] text-[#D97706]';
    case 'Neutral':
      return 'bg-[#EFF6FF] text-[#1E40AF]';
    case 'Negative':
      return 'bg-[#FEF2F2] text-[#DC2626]';
    default:
      return 'bg-slate-100 text-slate-700';
  }
};

const statusBadgeCls = (status: string): string => {
  switch (status) {
    case 'Completed':
      return 'bg-[#DCFCE7] text-[#15803D]';
    case 'In Progress':
      return 'bg-[#FEF3C7] text-[#D97706]';
    case 'Planned':
      return 'bg-[#EFF6FF] text-[#1E40AF]';
    default:
      return 'bg-slate-100 text-slate-700';
  }
};

const DEFAULT_FORM: Record<string, string> = {
  assessmentTitle: '',
  communityLocation: '',
  assessmentDate: '',
  impactCategory: 'Education',
  peopleBenefited: '',
  impactLevel: 'High Positive',
  status: 'Planned',
  keyOutcome: '',
  assessmentTitleCustom: '',
};

const IMPACT_CATEGORY_OPTIONS = [
  'Education',
  'Healthcare',
  'Environment',
  'Livelihood / Income',
  'Water & Sanitation',
  'Infrastructure',
];

const IMPACT_LEVEL_OPTIONS = ['High Positive', 'Medium Positive', 'Low Positive', 'Neutral', 'Negative'];

const STATUS_OPTIONS = ['Planned', 'In Progress', 'Completed'];

const CSR_TITLE_DEFAULT_OPTIONS = [
  'Tree Plantation Drive',
  'School Notebook Donation',
  'Free Medical Camp',
  'Blood Donation Camp',
  'Clean Drinking Water Project',
  'Women Skill Training',
  'Plastic-Free Campaign',
  'Disaster Relief Support',
];

export const CommunityImpactAssessmentPage: React.FC<{
  records: EsgRecord[];
  onAdd: () => void;
  onView: (record: EsgRecord) => void;
  onEdit: (record: EsgRecord) => void;
  onDelete: (id: string) => void;
  onMarkComplete: (record: EsgRecord) => void;
  onSaveRecord: (record: EsgRecord, isEdit: boolean) => void;
}> = ({ records, onAdd, onView, onEdit, onDelete, onMarkComplete, onSaveRecord }) => {
  const [titleQuery, setTitleQuery] = useState('');
  const [categoryQuery, setCategoryQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(ALL);
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  useCloseHeaderFilter(Boolean(openFilter), () => setOpenFilter(null));
  const toggleFilter = (col: string) =>
    setOpenFilter((prev) => (prev === col ? null : col));

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<EsgRecord | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({ ...DEFAULT_FORM });

  const csrTitles = useMemo(() => {
    const set = new Set<string>(CSR_TITLE_DEFAULT_OPTIONS);
    (records || []).forEach((r) => {
      const t = String(r.activityTitle || '').trim();
      if (t && r.subModuleCode === 'SPM.C') set.add(t);
    });
    return Array.from(set).sort();
  }, [records]);

  const assessments = useMemo(
    () =>
      (records || [])
        .filter((r) => r.subModuleCode === 'SPM.I' || Boolean(r.assessmentTitle || r.communityLocation || r.communityName))
        .sort((a, b) => {
          const ta = new Date(String(a.createdAt || '')).getTime();
          const tb = new Date(String(b.createdAt || '')).getTime();
          return Number.isNaN(tb) || Number.isNaN(ta) ? 0 : tb - ta;
        }),
    [records]
  );

  const kpis = useMemo(() => {
    const total = assessments.length;
    const totalPeopleBenefited = assessments.reduce((sum, r) => sum + num(r.peopleBenefited), 0);
    const highPositiveCount = assessments.filter((r) => String(r.impactLevel) === 'High Positive').length;
    const completedCount = assessments.filter((r) => String(r.status || r.impactStatus) === 'Completed').length;

    return [
      {
        label: 'Total Assessments',
        value: total,
        icon: BadgeDollarSign,
        bg: '#EFF6FF',
        color: '#2563EB',
      },
      {
        label: 'Total People Benefited',
        value: totalPeopleBenefited,
        icon: BadgeDollarSign,
        bg: '#FEF3C7',
        color: '#D97706',
      },
      {
        label: 'High Positive Impact',
        value: highPositiveCount,
        icon: BadgeDollarSign,
        bg: '#DCFCE7',
        color: '#15803D',
      },
      {
        label: 'Completed Assessments',
        value: completedCount,
        icon: BadgeDollarSign,
        bg: '#ECFDF5',
        color: '#059669',
      },
    ];
  }, [assessments]);

  const filtered = useMemo(() => {
    const titleQ = titleQuery.trim().toLowerCase();
    const catQ = categoryQuery.trim().toLowerCase();
    return assessments.filter((rec) => {
      const title = String(rec.assessmentTitle || '').toLowerCase();
      if (titleQ && !title.includes(titleQ)) return false;
      if (catQ && !String(rec.impactCategory || '').toLowerCase().includes(catQ)) return false;
      if (statusFilter !== ALL && String(rec.status || rec.impactStatus || '') !== statusFilter) return false;
      return true;
    });
  }, [assessments, titleQuery, categoryQuery, statusFilter]);

  const [page, setPage] = useState(1);
  useEffect(() => {
    setPage(1);
  }, [titleQuery, categoryQuery, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagedRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExportExcel = async () => {
    const headers = [
      'Assessment Title',
      'Location / Village',
      'Date',
      'Impact Category',
      'People Benefited',
      'Impact Level',
      'Status',
    ];
    const rows = pagedRows.map((rec) => [
      text(rec.assessmentTitle),
      text(rec.communityLocation || rec.communityName),
      text(rec.assessmentDate),
      text(rec.impactCategory),
      num(rec.peopleBenefited).toString(),
      text(rec.impactLevel),
      text(rec.status || rec.impactStatus),
    ]);
    await exportToSustain360Excel(
      'Community Impact Assessment',
      'CommunityImpactAssessment',
      headers,
      rows,
      { bannerTextColor: 'FF063626', minColumnWidth: 20, maxColumnWidth: 34 }
    );
  };

  const openAddModal = () => {
    onAdd();
    setEditingRecord(null);
    setFormData({ ...DEFAULT_FORM, assessmentDate: new Date().toISOString().slice(0, 10) });
    setIsModalOpen(true);
  };

  const openEditModal = (rec: EsgRecord) => {
    onEdit(rec);
    setEditingRecord(rec);
    setFormData({
      ...DEFAULT_FORM,
      assessmentTitle: String(rec.assessmentTitle || ''),
      communityLocation: String(rec.communityLocation || rec.communityName || ''),
      assessmentDate: String(rec.assessmentDate || ''),
      impactCategory: String(rec.impactCategory || 'Education'),
      peopleBenefited: String(rec.peopleBenefited || ''),
      impactLevel: String(rec.impactLevel || 'High Positive'),
      status: String(rec.status || rec.impactStatus || 'Planned'),
      keyOutcome: String(rec.keyOutcome || rec.impactDescription || ''),
      assessmentTitleCustom: String(rec.assessmentTitleCustom || ''),
    });
    setIsModalOpen(true);
  };

  const handleFormChange = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    const {
      assessmentTitle,
      communityLocation,
      assessmentDate,
      impactCategory,
      peopleBenefited,
      impactLevel,
      status,
      keyOutcome,
      assessmentTitleCustom,
    } = formData;

    if (!assessmentTitle.trim()) {
      window.alert('Assessment Title / Project Name is required.');
      return;
    }
    if (!communityLocation.trim()) {
      window.alert('Community / Village Location is required.');
      return;
    }
    if (!assessmentDate.trim()) {
      window.alert('Assessment Date is required.');
      return;
    }
    const p = Number(peopleBenefited);
    if (!peopleBenefited.trim() || Number.isNaN(p)) {
      window.alert('People / Families Benefited must be a valid number.');
      return;
    }

    const finalTitle =
      assessmentTitle === 'Enter Custom...' && assessmentTitleCustom.trim()
        ? assessmentTitleCustom
        : assessmentTitle;

    const now = new Date();
    const savedRecord: EsgRecord = {
      id: editingRecord?.id || `cia-${Date.now()}`,
      createdAt: editingRecord?.createdAt || now.toISOString(),
      subModuleCode: 'SPM.I',
      assessmentTitle: finalTitle,
      assessmentTitleCustom: assessmentTitle === 'Enter Custom...' ? assessmentTitleCustom : '',
      communityLocation,
      assessmentDate,
      impactCategory,
      peopleBenefited: p,
      impactLevel,
      status,
      keyOutcome,
      ...(editingRecord ? {} : { impactId: `CIA-${Date.now()}` }),
    };

    onSaveRecord(savedRecord, Boolean(editingRecord));
    setIsModalOpen(false);
    setEditingRecord(null);
    setFormData({ ...DEFAULT_FORM });
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Remove this community impact assessment?')) {
      onDelete(id);
    }
  };

  return (
    <div className="flex w-full animate-fade-in flex-1 flex-col">
      <ModuleBanner
        title="Community Impact Assessment"
        subtitle={`Community impact tracking across ${assessments.length} assessment${assessments.length === 1 ? '' : 's'} — location, impact category & outcome monitoring`}
        icon={BadgeDollarSign}
        addLabel="Add Assessment"
        onAdd={openAddModal}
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
        <KpiCardRow cards={kpis} activeIndex={-1} />

        <section className="records-table w-full overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="bg-[#F8FAF9]">
                  <th className={`${thCls} text-center`}>S.No</th>
                  <th className={thCls}>
                    Assessment Title
                    <ThFilterButton
                      label="Assessment Title"
                      active={Boolean(titleQuery)}
                      open={openFilter === 'assessmentTitle'}
                      onToggle={() => toggleFilter('assessmentTitle')}
                    >
                      <TextFilterPopover
                        value={titleQuery}
                        placeholder="Filter..."
                        onLiveChange={(v) => setTitleQuery(v)}
                        onApply={(v) => {
                          setTitleQuery(v);
                          setOpenFilter(null);
                        }}
                      />
                    </ThFilterButton>
                  </th>
                  <th className={thCls}>Location / Village</th>
                  <th className={`${thCls} text-center`}>Date</th>
                  <th className={thCls}>
                    Impact Category
                    <ThFilterButton
                      label="Impact Category"
                      active={Boolean(categoryQuery)}
                      open={openFilter === 'impactCategory'}
                      onToggle={() => toggleFilter('impactCategory')}
                    >
                      <SelectFilterPopover
                        options={IMPACT_CATEGORY_OPTIONS}
                        value={categoryQuery}
                        onApply={(v) => {
                          setCategoryQuery(v);
                          setOpenFilter(null);
                        }}
                      />
                    </ThFilterButton>
                  </th>
                  <th className={`${thCls} text-center`}>People Benefited</th>
                  <th className={`${thCls} text-center`}>Impact Level</th>
                  <th className={thCls}>
                    Status
                    <ThFilterButton
                      label="Status"
                      active={statusFilter !== ALL}
                      open={openFilter === 'status'}
                      onToggle={() => toggleFilter('status')}
                    >
                      <SelectFilterPopover
                        options={STATUS_OPTIONS}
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
                    <td colSpan={8} className="p-0">
                      <EmptyTableState />
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((rec, index) => {
                    const title = text(rec.assessmentTitle || rec.communityName);
                    const status = text(rec.status || rec.impactStatus);
                    const impactLevel = text(rec.impactLevel);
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
                          {title}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-slate-700">
                          {text(rec.communityLocation || rec.communityName)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-center text-slate-700">
                          {text(rec.assessmentDate)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-slate-700">
                          {text(rec.impactCategory)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-center font-bold text-slate-900">
                          {num(rec.peopleBenefited)}
                        </td>
                        <td className="whitespace-nowrap px-[18px] py-[14px] text-center">
                          <span
                            className={`inline-flex rounded-full px-[14px] py-[4px] text-[12px] font-bold ${impactLevelBadgeCls(impactLevel)}`}
                          >
                            {impactLevel}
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
                          <span className="relative inline-flex" data-ciamenu>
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
                                      openEditModal(rec);
                                    }}
                                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-semibold text-slate-700 transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150"
                                  >
                                    <Pencil className="h-3.5 w-3.5" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenMenuId(null);
                                      handleDelete(rec.id);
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

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(3px)' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="animate-fade-slide-up relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden bg-white"
            style={{
              border: '1px solid #CBD5E1',
              borderRadius: 16,
              boxShadow: '0 20px 50px rgba(15, 23, 42, 0.18), 0 4px 16px rgba(15, 23, 42, 0.08)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 bg-[#063626] px-6 py-4 text-white">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center text-white"
                  style={{
                    background: 'rgba(255, 255, 255, 0.14)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: 10,
                  }}
                >
                  <BadgeDollarSign className="h-5 w-5 text-white" />
                </div>
                <div className="min-w-0">
                  <h2 id="modal-title" className="truncate text-[16.5px] font-bold leading-tight text-white">
                    {editingRecord ? 'Edit Assessment' : 'Add Assessment'}
                  </h2>
                  <p className="truncate text-[12px] text-[#CBD5E1]">Community Impact Assessment</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close"
                title="Close"
                className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[rgba(255,255,255,0.12)] text-white transition hover:bg-[rgba(255,255,255,0.22)]"
              >
                <X className="h-[18px] w-[18px]" />
              </button>
            </div>

            <form onSubmit={(e) => { e.preventDefault(); handleSave(); }} className="flex flex-1 flex-col overflow-hidden">
              <div className="flex-1 space-y-4 overflow-y-auto bg-white px-6 py-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[14px] font-semibold text-slate-700">
                        Assessment Title / Project Name
                        <span className="ml-0.5 text-[#EF4444]">*</span>
                      </label>
                    </div>
                    <select
                      value={formData.assessmentTitle}
                      onChange={(e) => {
                        handleFormChange('assessmentTitle', e.target.value);
                        if (e.target.value !== 'Enter Custom...') {
                          handleFormChange('assessmentTitleCustom', '');
                        }
                      }}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    >
                      <option value="">Select Assessment Title</option>
                      {csrTitles.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                      <option value="Enter Custom...">Enter Custom Title</option>
                    </select>
                    {formData.assessmentTitle === 'Enter Custom...' && (
                      <input
                        type="text"
                        value={formData.assessmentTitleCustom}
                        onChange={(e) => handleFormChange('assessmentTitleCustom', e.target.value)}
                        placeholder="Enter custom project name"
                        className="mt-2 h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                      />
                    )}
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[14px] font-semibold text-slate-700">
                        Community / Village Location
                        <span className="ml-0.5 text-[#EF4444]">*</span>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={formData.communityLocation}
                      onChange={(e) => handleFormChange('communityLocation', e.target.value)}
                      placeholder="e.g., Sathipattu Village, Govt. School, Cuddalore"
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[14px] font-semibold text-slate-700">
                        Assessment Date
                        <span className="ml-0.5 text-[#EF4444]">*</span>
                      </label>
                    </div>
                    <input
                      type="date"
                      value={formData.assessmentDate}
                      onChange={(e) => handleFormChange('assessmentDate', e.target.value)}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[14px] font-semibold text-slate-700">
                        Impact Category
                        <span className="ml-0.5 text-[#EF4444]">*</span>
                      </label>
                    </div>
                    <select
                      value={formData.impactCategory}
                      onChange={(e) => handleFormChange('impactCategory', e.target.value)}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    >
                      {IMPACT_CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[14px] font-semibold text-slate-700">
                        People / Families Benefited
                        <span className="ml-0.5 text-[#EF4444]">*</span>
                      </label>
                    </div>
                    <input
                      type="number"
                      value={formData.peopleBenefited}
                      onChange={(e) => handleFormChange('peopleBenefited', e.target.value)}
                      min="0"
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[14px] font-semibold text-slate-700">
                        Impact Level / Rating
                        <span className="ml-0.5 text-[#EF4444]">*</span>
                      </label>
                    </div>
                    <select
                      value={formData.impactLevel}
                      onChange={(e) => handleFormChange('impactLevel', e.target.value)}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    >
                      {IMPACT_LEVEL_OPTIONS.map((level) => (
                        <option key={level} value={level}>{level}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[14px] font-semibold text-slate-700">
                        Status
                        <span className="ml-0.5 text-[#EF4444]">*</span>
                      </label>
                    </div>
                    <select
                      value={formData.status}
                      onChange={(e) => handleFormChange('status', e.target.value)}
                      className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    >
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-[14px] font-semibold text-slate-700">
                        Key Outcome / Summary
                      </label>
                    </div>
                    <textarea
                      value={formData.keyOutcome}
                      onChange={(e) => handleFormChange('keyOutcome', e.target.value)}
                      rows={3}
                      placeholder="Brief summary of key outcomes..."
                      className="w-full rounded-lg border border-[#CBD5E1] bg-white px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-[#F8FAF9] px-6 py-4 border-t border-[#E2E8F0] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-[14px] text-[13px] font-semibold text-slate-700 bg-white border border-[#CBD5E1] transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-[14px] text-[13px] font-semibold text-white bg-[#063626] border border-[#063626] transition hover:bg-[#0a3c2d]"
                >
                  {editingRecord ? 'Save Changes' : 'Create Assessment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CommunityImpactAssessmentPage;
