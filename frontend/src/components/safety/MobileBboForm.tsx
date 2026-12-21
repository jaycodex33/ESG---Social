import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, CheckCircle2, ChevronDown, ImagePlus, Loader2, ShieldCheck, X } from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import {
  CATEGORIES,
  LOCATION_OPTIONS,
  OBSERVATION_TYPES,
  SITE_OPTIONS,
  createThumbnailDataUrl,
  nextReportId,
} from './BboFormModal';

interface MobileBboFormProps {
  safetyRecords: EsgRecord[];
  employeeRecords: EsgRecord[];
  onSubmitObservation: (record: EsgRecord) => void;
}

const labelCls = 'mb-1.5 block text-[13px] font-semibold text-[#334155]';
const inputCls =
  'h-12 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[16px] text-slate-900 outline-none transition focus:border-[#063626] focus:ring-2 focus:ring-[#063626]/15';
const selectCls =
  'h-12 w-full appearance-none rounded-xl border border-[#CBD5E1] bg-white px-3.5 pr-10 text-[16px] text-slate-900 outline-none transition focus:border-[#063626] focus:ring-2 focus:ring-[#063626]/15';

const pad2 = (n: number): string => String(n).padStart(2, '0');
const toLocalInputValue = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const employeeNameOf = (emp: EsgRecord): string => String(emp.fullName || emp.employeeName || '').trim();

const RequiredMark: React.FC = () => <span className="text-[#EF4444]">*</span>;

/** Full-screen mobile-first BBO report form opened via the QR deep link (`?mobileBbo=1`). */
export const MobileBboForm: React.FC<MobileBboFormProps> = ({
  safetyRecords,
  employeeRecords,
  onSubmitObservation,
}) => {
  const [dateTime, setDateTime] = useState(() => toLocalInputValue(new Date()));
  const [site, setSite] = useState('');
  const [observerName, setObserverName] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState<EsgRecord | null>(null);
  const [observerOpen, setObserverOpen] = useState(false);
  const [location, setLocation] = useState('');
  const [observationType, setObservationType] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [imageName, setImageName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReportId, setSubmittedReportId] = useState<string | null>(null);
  const [remoteEmployeeRecords, setRemoteEmployeeRecords] = useState<EsgRecord[]>([]);

  const imageUrlRef = useRef('');
  const observerWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch('/api/employee-directory');
        if (!response.ok) return;
        const data = (await response.json()) as { items?: EsgRecord[] };
        if (!cancelled && Array.isArray(data.items)) setRemoteEmployeeRecords(data.items);
      } catch {
        // Fall back to employee records available on this browser.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const reportId = useMemo(() => nextReportId(safetyRecords), [safetyRecords]);

  const directory = useMemo(() => {
    const seen = new Set<string>();
    const out: EsgRecord[] = [];
    [...employeeRecords, ...remoteEmployeeRecords].forEach((emp) => {
      if (emp.welfareRecordId || emp.welfareCategory) return;
      const name = employeeNameOf(emp);
      const id = String(emp.employeeId || '').trim();
      if (!name && !id) return;
      const key = `${name.toLowerCase()}|${id.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(emp);
    });
    return out;
  }, [employeeRecords, remoteEmployeeRecords]);

  const matches = useMemo(() => {
    const query = observerName.trim().toLowerCase();
    if (!query) return directory;
    return directory.filter((emp) => {
      const name = employeeNameOf(emp).toLowerCase();
      const id = String(emp.employeeId || '').trim().toLowerCase();
      return name.includes(query) || id.includes(query);
    });
  }, [directory, observerName]);

  useEffect(() => {
    if (!observerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (observerWrapRef.current && !observerWrapRef.current.contains(e.target as Node)) {
        setObserverOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [observerOpen]);

  useEffect(
    () => () => {
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    },
    []
  );

  const handlePhoto = (file: File | null | undefined) => {
    if (!file) return;
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    const url = URL.createObjectURL(file);
    imageUrlRef.current = url;
    setImageUrl(url);
    setImageName(file.name);
    setImageDataUrl('');
    void createThumbnailDataUrl(url).then((dataUrl) => setImageDataUrl(dataUrl));
  };

  const clearPhoto = () => {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    imageUrlRef.current = '';
    setImageUrl('');
    setImageName('');
    setImageDataUrl('');
  };

  const resetForm = () => {
    setSubmittedReportId(null);
    setDateTime(toLocalInputValue(new Date()));
    setSite('');
    setObserverName('');
    setSelectedEmployee(null);
    setObserverOpen(false);
    setLocation('');
    setObservationType('');
    setCategory('');
    setDescription('');
    clearPhoto();
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const missing: string[] = [];
    if (!site) missing.push('Site');
    if (!observerName.trim()) missing.push('Observer Name');
    if (!location.trim()) missing.push('Location');
    if (!observationType) missing.push('Observation Type');
    if (!category) missing.push('Category');
    if (!description.trim()) missing.push('Detailed Description of Observation');
    if (missing.length > 0) {
      setErrorMsg(`Please fill required fields: ${missing.join(', ')}`);
      return;
    }

    setErrorMsg(null);
    setIsSubmitting(true);

    let attachmentData = imageDataUrl;
    if (!attachmentData && imageUrlRef.current) {
      attachmentData = await createThumbnailDataUrl(imageUrlRef.current);
    }

    const query = observerName.trim().toLowerCase();
    const linked =
      selectedEmployee ||
      directory.find((emp) => {
        const name = employeeNameOf(emp).toLowerCase();
        const id = String(emp.employeeId || '').trim().toLowerCase();
        return name === query || id === query;
      }) ||
      null;

    const [datePart, timePart] = dateTime.split('T');
    const now = new Date();
    const record: EsgRecord = {
      id: `safety-${Date.now()}`,
      createdAt: now.toISOString(),
      entryTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      subModuleCode: 'SAF.B',
      observationId: reportId,
      reportId,
      observationDate: datePart || toLocalInputValue(now).split('T')[0],
      observationTime: timePart ? timePart.slice(0, 5) : '',
      siteLocation: site,
      observerName: observerName.trim(),
      employeeId: linked ? String(linked.employeeId || '').trim() : '',
      department: linked ? String(linked.department || '').trim() : '',
      workArea: location.trim(),
      observationType,
      behaviorCategory: category,
      observationDescription: description.trim(),
      immediateAction: '',
      document: imageName,
      attachmentData,
      status: 'Open',
      actionStatus: 'Open',
      followUpRequired: 'Yes',
    };

    window.setTimeout(() => {
      onSubmitObservation(record);
      // Cross-device live sync: hand the submission to the Vite dev middleware
      // so the laptop BBO page (polling /api/bbo-sync) picks it up immediately.
      void fetch('/api/bbo-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      }).catch(() => undefined);
      setSubmittedReportId(reportId);
      setIsSubmitting(false);
    }, 600);
  };

  return (
    <div className="min-h-screen w-full animate-fade-in overflow-y-auto bg-[#F4F7FA]">
      <header
        className="sticky top-0 z-40 flex items-center gap-3"
        style={{ background: '#063626', padding: '16px 20px' }}
      >
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center text-white"
          style={{ background: 'rgba(255,255,255,0.12)', borderRadius: 10 }}
        >
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[16px] font-bold leading-tight text-white">SUSTAIN 360</p>
          <p className="truncate text-[12px] leading-tight" style={{ color: '#CBD5E1' }}>
            Instant Safety Observation Report
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-xl px-4 py-4 pb-10">
        {submittedReportId ? (
          <div className="flex flex-col items-center rounded-2xl border border-[#E2E8F0] bg-white px-5 py-10 text-center shadow-sm">
            <CheckCircle2 className="h-16 w-16 text-[#063626]" />
            <h2 className="mt-4 text-[18px] font-bold text-slate-900">✅ Observation Submitted!</h2>
            <p className="mt-1.5 text-[14px] text-slate-500">
              Report ID: <span className="font-bold text-[#063626]">{submittedReportId}</span>
            </p>
            <button
              type="button"
              onClick={resetForm}
              className="mt-6 flex h-12 w-full items-center justify-center rounded-xl bg-[#063626] text-[15px] font-semibold text-white transition hover:bg-[#09452C] active:scale-[0.98] transition-transform duration-150"
            >
              Submit Another Observation
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm sm:p-5"
            noValidate
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Report ID</label>
                <input
                  type="text"
                  value={reportId}
                  readOnly
                  className={`${inputCls} bg-slate-50 font-semibold text-slate-500`}
                />
              </div>
              <div>
                <label className={labelCls}>
                  Observation Date &amp; Time <RequiredMark />
                </label>
                <input
                  type="datetime-local"
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>
                Site <RequiredMark />
              </label>
              <div className="relative">
                <select value={site} onChange={(e) => setSite(e.target.value)} className={selectCls}>
                  <option value="">Select a site</option>
                  {SITE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              </div>
            </div>

            <div ref={observerWrapRef} className="relative">
              <label className={labelCls}>
                Observer Name <RequiredMark />
              </label>
              <input
                type="text"
                value={observerName}
                autoComplete="off"
                placeholder="Enter observer name"
                onFocus={() => setObserverOpen(true)}
                onChange={(e) => {
                  setObserverName(e.target.value);
                  setSelectedEmployee(null);
                  setObserverOpen(true);
                }}
                className={inputCls}
              />
              {observerOpen && (
                <div
                  className="absolute left-0 right-0 top-full z-30 mt-1 max-h-[210px] overflow-y-auto rounded-[10px] border border-[#CBD5E1] bg-white p-1 shadow-[0_12px_28px_rgba(15,23,42,0.16)]"
                >
                  {matches.length === 0 ? (
                    <div className="px-3 py-2.5 text-[13px] text-slate-500">
                      No matching employee found in Employee Details
                    </div>
                  ) : (
                    matches.map((emp) => {
                      const name = employeeNameOf(emp) || '—';
                      const id = String(emp.employeeId || '').trim();
                      const dept = String(emp.department || '').trim();
                      return (
                        <button
                          key={`${emp.id}-${id}-${name}`}
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setObserverName(name);
                            setSelectedEmployee(emp);
                            setObserverOpen(false);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-emerald-50"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[13px] font-bold text-[#063626]">
                            {name.charAt(0).toUpperCase()}
                          </span>
                          <span className="min-w-0 truncate text-[14px]">
                            <span className="font-bold text-slate-900">{name}</span>
                            {id ? <span className="text-slate-500"> — {id}</span> : null}
                            {dept ? <span className="text-slate-500"> · {dept}</span> : null}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div>
              <label className={labelCls}>
                Location <RequiredMark />
              </label>
              <select
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className={selectCls}
              >
                <option value="">Select location</option>
                {LOCATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>
                Observation Type <RequiredMark />
              </label>
              <div className="relative">
                <select
                  value={observationType}
                  onChange={(e) => setObservationType(e.target.value)}
                  className={selectCls}
                >
                  <option value="">Select observation type</option>
                  {OBSERVATION_TYPES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              </div>
            </div>

            <div>
              <label className={labelCls}>
                Category <RequiredMark />
              </label>
              <div className="relative">
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectCls}>
                  <option value="">Select category</option>
                  {CATEGORIES.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              </div>
            </div>

            <div>
              <label className={labelCls}>Photo Evidence (Optional)</label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex h-12 cursor-pointer items-center justify-center gap-2 px-2 text-center leading-tight rounded-xl border border-[#CBD5E1] bg-white text-[14px] font-semibold text-[#063626] transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150">
                  <Camera className="h-5 w-5" />
                  <span>Capture with Phone Camera</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handlePhoto(e.target.files?.[0])}
                  />
                </label>
                <label className="flex h-12 cursor-pointer items-center justify-center gap-2 px-2 text-center leading-tight rounded-xl border border-[#CBD5E1] bg-white text-[14px] font-semibold text-[#063626] transition hover:bg-emerald-50 active:scale-[0.98] transition-transform duration-150">
                  <ImagePlus className="h-5 w-5" />
                  <span>Upload from Gallery</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhoto(e.target.files?.[0])}
                  />
                </label>
              </div>
              {imageUrl && (
                <div className="relative mt-3 overflow-hidden rounded-xl border border-[#E2E8F0]">
                  <img src={imageUrl} alt="Photo evidence preview" className="max-h-56 w-full object-cover" />
                  <button
                    type="button"
                    onClick={clearPhoto}
                    aria-label="Remove photo"
                    className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/60 text-white transition hover:bg-slate-900/80"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  {imageName && (
                    <p className="truncate bg-white px-3 py-2 text-[12px] text-slate-500">{imageName}</p>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className={labelCls}>
                Detailed Description of Observation <RequiredMark />
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detail exactly what was observed..."
                className="w-full resize-y rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-3 text-[16px] text-slate-900 outline-none transition focus:border-[#063626] focus:ring-2 focus:ring-[#063626]/15"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-medium text-rose-700">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#063626] text-[15px] font-semibold text-white transition hover:bg-[#09452C] disabled:opacity-70 active:scale-[0.98] transition-transform duration-150"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <span>Submit Observation</span>
              )}
            </button>
          </form>
        )}
      </main>
    </div>
  );
};

export default MobileBboForm;
