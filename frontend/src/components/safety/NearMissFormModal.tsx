import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  FileText,
  Info,
  ListChecks,
  Loader2,
  Paperclip,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import {
  BboDropdownKey,
  BboSelect,
  ObserverNameInput,
  SITE_OPTIONS,
  createThumbnailDataUrl,
} from './BboFormModal';

interface NearMissFormModalProps {
  isOpen: boolean;
  record?: EsgRecord | null;
  existingRecords: EsgRecord[];
  employeeRecords?: EsgRecord[];
  authorName?: string;
  onClose: () => void;
  onSave: (record: EsgRecord, isEdit: boolean) => void;
}

export const NEAR_MISS_CATEGORIES = [
  'Slip, Trip & Fall',
  'Electrical Hazard',
  'Falling Object',
  'Equipment / Machinery',
  'Chemical Spill / Leak',
  'Fire / Smoke Hazard',
  'PPE Non-Compliance',
  'Vehicle / Forklift Near Miss',
];

export const SEVERITY_OPTIONS = ['Low', 'Medium', 'High', 'Critical'];

const labelCls = 'mb-1.5 block text-[12px] font-semibold text-[#334155]';
const inputCls =
  'h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[16px] text-slate-800 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] sm:text-[13px]';
const textareaCls =
  'w-full resize-y rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-[16px] text-slate-800 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] sm:text-[13px]';

const pad2 = (n: number): string => String(n).padStart(2, '0');

const toLocalInputValue = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const nextNearMissId = (records: EsgRecord[]): string => {
  let max = 0;
  records.forEach((r) => {
    const match = String(r.nearMissId || r.reportId || '').match(/S360-NM-26\/12-(\d+)/);
    if (match) max = Math.max(max, parseInt(match[1], 10));
  });
  return `S360-NM-26/12-${pad2(max + 1)}`;
};

const employeeNameOf = (emp: EsgRecord): string => String(emp.fullName || emp.employeeName || '').trim();

const resolveObserverEmployee = (text: string, employees: EsgRecord[]): EsgRecord | null => {
  const query = text.trim().toLowerCase();
  if (!query) return null;
  return (
    employees.find((emp) => {
      const name = employeeNameOf(emp).toLowerCase();
      const id = String(emp.employeeId || '').trim().toLowerCase();
      return name === query || id === query;
    }) || null
  );
};

/** Local (no-backend) polish: turns rough notes into a clear professional HSE description. */
export const polishIncidentText = (text: string): string => {
  let polished = text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/\bpls\b/gi, 'please')
    .replace(/\basap\b/gi, 'as soon as possible')
    .replace(/\bw\/o\b/gi, 'work order')
    .replace(/\bw\//gi, 'with ')
    .replace(/\bbcz\b/gi, 'because')
    .replace(/\bthru\b/gi, 'through')
    .replace(/\butilized\b/gi, 'used');
  if (!polished) return polished;
  polished = polished.charAt(0).toUpperCase() + polished.slice(1);
  polished = polished.replace(/([.!?]\s+)([a-z])/g, (_m, p1: string, p2: string) => p1 + p2.toUpperCase());
  if (!/[.!?]$/.test(polished)) polished += '.';
  return polished;
};

type NearMissStatus = 'Open' | 'Pending Verification' | 'Returned' | 'Closed';

const statusOfRecord = (rec: EsgRecord): NearMissStatus => {
  const raw = String(rec.capaStatus || rec.status || rec.actionStatus || '').trim();
  if (/closed|completed/i.test(raw)) return 'Closed';
  if (/returned/i.test(raw)) return 'Returned';
  if (/pending|verification|review/i.test(raw)) return 'Pending Verification';
  return 'Open';
};

const SectionHeader: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
}> = ({ icon: Icon, title }) => (
  <div className="mb-3.5 flex items-center gap-2">
    <span
      className="inline-block shrink-0 bg-[#063626]"
      style={{ width: 3, height: 14, borderRadius: 2 }}
    />
    <Icon className="h-3.5 w-3.5 text-[#063626]" />
    <h4 className="text-[11px] font-bold uppercase text-[#063626]" style={{ letterSpacing: '0.05em' }}>
      {title}
    </h4>
  </div>
);

export const NearMissFormModal: React.FC<NearMissFormModalProps> = ({
  isOpen,
  record,
  existingRecords,
  employeeRecords = [],
  authorName,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(record);
  const [dateTime, setDateTime] = useState(() => toLocalInputValue(new Date()));
  const [site, setSite] = useState('');
  const [reportedBy, setReportedBy] = useState('');
  const [selectedObserver, setSelectedObserver] = useState<EsgRecord | null>(null);
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('');
  const [description, setDescription] = useState('');
  const [immediateAction, setImmediateAction] = useState('');
  const [imageName, setImageName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState<BboDropdownKey | null>(null);

  const imageUrlRef = useRef('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const toggleDropdown = (id: BboDropdownKey) =>
    setOpenDropdown((prev) => (prev === id ? null : id));
  const closeDropdown = () => setOpenDropdown(null);

  const autoReportId = useMemo(
    () =>
      record
        ? String(record.nearMissId || record.reportId || nextNearMissId(existingRecords))
        : nextNearMissId(existingRecords),
    [record, existingRecords]
  );

  useEffect(() => {
    if (!isOpen) return;
    setIsSubmitting(false);
    setErrorMsg(null);
    setSelectedObserver(null);
    setOpenDropdown(null);
    setImageName(record?.document ? String(record.document) : '');
    setImageDataUrl(String(record?.attachmentData || record?.documentData || ''));
    setImageUrl('');
    imageUrlRef.current = '';
    if (record) {
      const datePart = String(record.occurrenceDate || record.observationDate || '').slice(0, 10);
      const timePart = String(record.occurrenceTime || record.observationTime || '').slice(0, 5);
      setDateTime(datePart && timePart ? `${datePart}T${timePart}` : toLocalInputValue(new Date()));
      setSite(String(record.siteLocation || ''));
      setReportedBy(String(record.reportedBy || record.observerName || authorName || ''));
      setLocation(String(record.exactLocation || record.workArea || ''));
      const cat = String(record.hazardCategory || record.category || record.behaviorCategory || '');
      setCategory(NEAR_MISS_CATEGORIES.includes(cat) ? cat : cat);
      const sev = String(record.potentialSeverity || record.severity || '');
      setSeverity(SEVERITY_OPTIONS.includes(sev) ? sev : '');
      setDescription(
        String(record.nearMissDescription || record.incidentDetails || record.observationDescription || '')
      );
      setImmediateAction(String(record.immediateAction || record.immediateActionTaken || ''));
    } else {
      setDateTime(toLocalInputValue(new Date()));
      setSite('');
      setReportedBy(authorName || '');
      setLocation('');
      setCategory('');
      setSeverity('');
      setDescription('');
      setImmediateAction('');
    }
  }, [isOpen, record, authorName]);

  useEffect(
    () => () => {
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    },
    []
  );

  if (!isOpen) return null;

  const handleImageFile = (file: File | null | undefined) => {
    if (!file) return;
    if (!/(png|jpe?g)$/i.test(file.name) && !/^image\/(png|jpe?g)$/i.test(file.type)) {
      setErrorMsg('Only PNG, JPG or JPEG evidence images are supported (up to 5MB).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Evidence image exceeds the 5MB limit. Please choose a smaller file.');
      return;
    }
    setErrorMsg(null);
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    const url = URL.createObjectURL(file);
    imageUrlRef.current = url;
    setImageUrl(url);
    setImageName(file.name);
    setImageDataUrl('');
    void createThumbnailDataUrl(url).then((dataUrl) => setImageDataUrl(dataUrl));
  };

  const clearImage = () => {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    imageUrlRef.current = '';
    setImageUrl('');
    setImageName('');
    setImageDataUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing: string[] = [];
    if (!dateTime) missing.push('Report Date & Time');
    if (!site) missing.push('Site');
    if (!reportedBy.trim()) missing.push('Reported By');
    if (!location.trim()) missing.push('Location');
    if (!category) missing.push('Category');
    if (!severity) missing.push('Severity');
    if (!description.trim()) missing.push('Incident Details');
    if (missing.length > 0) {
      setErrorMsg(`Please fill required fields: ${missing.join(', ')}`);
      return;
    }

    const [datePart, timePart] = dateTime.split('T');
    let attachmentData = imageDataUrl;
    if (!attachmentData && imageUrlRef.current) {
      attachmentData = await createThumbnailDataUrl(imageUrlRef.current);
    }

    const now = new Date();
    const effectiveStatus: NearMissStatus = record ? statusOfRecord(record) : 'Open';
    const linkedObserver = selectedObserver || resolveObserverEmployee(reportedBy, employeeRecords);
    const reporterUnchanged = record
      ? reportedBy.trim() === String(record.reportedBy || record.observerName || '').trim()
      : false;
    const linkedEmployeeId = linkedObserver
      ? String(linkedObserver.employeeId || '').trim()
      : reporterUnchanged
        ? String(record?.employeeId || '')
        : '';
    const linkedDepartment = linkedObserver
      ? String(linkedObserver.department || '').trim()
      : reporterUnchanged
        ? String(record?.department || '')
        : '';

    const saved: EsgRecord = {
      ...(record || {}),
      id: record ? record.id : `safety-${Date.now()}`,
      createdAt: record ? record.createdAt : now.toISOString(),
      entryTime: record?.entryTime || now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      subModuleCode: 'SAF.N',
      nearMissId: autoReportId,
      reportId: autoReportId,
      occurrenceDate: datePart,
      occurrenceTime: timePart ? timePart.slice(0, 5) : '',
      siteLocation: site,
      reportedBy: reportedBy.trim(),
      observerName: reportedBy.trim(),
      employeeId: linkedEmployeeId,
      department: linkedDepartment,
      exactLocation: location.trim(),
      workArea: location.trim(),
      hazardCategory: category,
      category,
      potentialSeverity: severity,
      severity,
      nearMissDescription: description.trim(),
      incidentDetails: description.trim(),
      immediateAction: immediateAction.trim(),
      immediateActionTaken: immediateAction.trim(),
      document: imageName,
      attachmentData,
      capaStatus: effectiveStatus,
      status: effectiveStatus,
      actionStatus: effectiveStatus,
    };

    setIsSubmitting(true);
    window.setTimeout(() => {
      onSave(saved, isEditing);
      onClose();
    }, 400);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-0 sm:p-4"
      style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(3px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="flex h-[100dvh] w-full max-w-4xl flex-col overflow-hidden rounded-none bg-white sm:h-auto sm:max-h-[90vh] sm:rounded-[16px]"
        style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', boxShadow: '0 20px 50px rgba(15, 23, 42, 0.18), 0 4px 16px rgba(15, 23, 42, 0.08)', animation: 'fadeSlideUp 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
      >
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Header */}
          <div
            className="flex shrink-0 items-center justify-between gap-3 rounded-t-none sm:rounded-t-[14px]"
            style={{ background: '#063626', padding: '16px 24px' }}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center text-white"
                style={{
                  background: 'rgba(255, 255, 255, 0.14)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  borderRadius: 10,
                }}
              >
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-[16.5px] font-bold text-white">Near Miss Report Form</h3>
                <p className="truncate text-[12px]" style={{ color: '#CBD5E1' }}>
                  Report near-miss incidents and unsafe conditions for review
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-white transition hover:bg-[rgba(255,255,255,0.22)]"
              style={{ background: 'rgba(255, 255, 255, 0.12)' }}
            >
              <X className="h-[18px] w-[18px]" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] font-medium text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Section 1 — General Information */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={Info} title="General Information" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className={labelCls}>Report ID</label>
                  <input
                    type="text"
                    readOnly
                    value={autoReportId}
                    className="h-[42px] w-full cursor-not-allowed rounded-lg border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold text-slate-600 outline-none"
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Report Date &amp; Time <span className="text-[#EF4444]">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={dateTime}
                    onChange={(e) => setDateTime(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Site <span className="text-[#EF4444]">*</span>
                  </label>
                  <BboSelect
                    id="site"
                    value={site}
                    onChange={setSite}
                    options={SITE_OPTIONS}
                    placeholder="Select a site"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
              </div>
            </section>

            {/* Section 2 — Report Details */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={ListChecks} title="Report Details" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelCls}>
                    Reported By <span className="text-[#EF4444]">*</span>
                  </label>
                  <ObserverNameInput
                    value={reportedBy}
                    employees={employeeRecords}
                    onTextChange={(text) => {
                      setReportedBy(text);
                      setSelectedObserver(null);
                    }}
                    onSelectEmployee={(emp) => setSelectedObserver(emp)}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Location <span className="text-[#EF4444]">*</span>
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Enter site area or plant unit"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Category <span className="text-[#EF4444]">*</span>
                  </label>
                  <BboSelect
                    id="category"
                    value={category}
                    onChange={setCategory}
                    options={NEAR_MISS_CATEGORIES}
                    placeholder="Select incident category"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Severity <span className="text-[#EF4444]">*</span>
                  </label>
                  <BboSelect
                    id="severity"
                    value={severity}
                    onChange={setSeverity}
                    options={SEVERITY_OPTIONS}
                    placeholder="Select severity level"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
              </div>
            </section>

            {/* Section 3 — Description & Evidence */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={FileText} title="Description & Evidence" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-[12px] font-semibold text-[#334155]">
                      Incident Details (What actually happened?) <span className="text-[#EF4444]">*</span>
                    </label>
                    <button
                      type="button"
                      disabled={!description.trim()}
                      onClick={() => setDescription((prev) => polishIncidentText(prev))}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#063626]/25 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#063626] transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.98] transition-transform duration-150"
                      title="Polishes rough notes into a clear professional HSE description"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> AI Enhance
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Detail exactly what was observed"
                    className={textareaCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Immediate Action Taken (Optional)</label>
                  <textarea
                    rows={4}
                    value={immediateAction}
                    onChange={(e) => setImmediateAction(e.target.value)}
                    placeholder="Describe any immediate actions taken"
                    className={textareaCls}
                  />
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-[#CBD5E1] bg-white p-3.5">
                <div className="mb-2.5 flex items-center gap-2">
                  <Paperclip className="h-4 w-4 text-[#063626]" />
                  <h5 className="text-[11px] font-bold uppercase tracking-[0.05em] text-[#063626]">
                    Attachments
                  </h5>
                </div>
                <label
                  className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#CBD5E1] bg-white px-4 py-6 text-center transition hover:bg-emerald-50"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleImageFile(e.dataTransfer.files?.[0]);
                  }}
                >
                  <Upload className="h-6 w-6 text-[#0D9488]" />
                  <span className="text-[13px] font-semibold text-slate-700">
                    Click to upload evidence — PNG, JPG, JPEG up to 5MB
                  </span>
                  <span className="text-[11.5px] text-slate-400">or drag &amp; drop the file here</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                    className="hidden"
                    onChange={(e) => handleImageFile(e.target.files?.[0])}
                  />
                </label>
                {imageUrl && (
                  <div className="relative mt-3 overflow-hidden rounded-lg border border-[#CBD5E1] bg-white">
                    <img src={imageUrl} alt="Evidence preview" className="max-h-52 w-full object-cover" />
                    <button
                      type="button"
                      onClick={clearImage}
                      aria-label="Remove attachment"
                      title="Remove attachment"
                      className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/60 text-white transition hover:bg-slate-900/80"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    {imageName && (
                      <p className="truncate px-3 py-2 text-[12px] text-slate-500">{imageName}</p>
                    )}
                  </div>
                )}
                {!imageUrl && imageName && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2">
                    <span className="min-w-0 truncate text-[12.5px] text-slate-600">{imageName}</span>
                    <button
                      type="button"
                      onClick={clearImage}
                      aria-label="Remove attachment"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Sticky footer */}
          <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#E2E8F0] bg-white px-6 py-[14px]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#CBD5E1] bg-white px-[18px] py-[9px] text-[13px] font-semibold text-[#334155] transition hover:bg-slate-50 active:scale-[0.98] transition-transform duration-150"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#063626] px-5 py-[9px] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0A3C2D] disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98] transition-transform duration-150"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {isSubmitting ? 'Saving...' : 'Submit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NearMissFormModal;
