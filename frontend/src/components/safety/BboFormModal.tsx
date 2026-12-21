import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Camera,
  ChevronDown,
  ClipboardList,
  FileText,
  Info,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import {
  analyzeSafetyObservationImage,
  isValidBboImage,
} from '../../shared/utils/safetyAiVision';
import type { BboAnalysisResult } from '../../shared/utils/safetyAiVision';

interface BboFormModalProps {
  isOpen: boolean;
  record?: EsgRecord | null;
  existingRecords: EsgRecord[];
  employeeRecords?: EsgRecord[];
  authorName?: string;
  siteOptions?: string[];
  onClose: () => void;
  onSave: (record: EsgRecord, isEdit: boolean) => void;
}

export const SITE_OPTIONS = [
  'North Warehouse Site A',
  'Main Manufacturing Plant',
  'Chemical Storage Bay',
  'Admin & Utility Block',
  'Packaging Unit B',
];
export const LOCATION_OPTIONS = [
  'Plant Area',
  'Machine Area',
  'Work Area',
  'Site Area',
  'Electrical Substation',
  'Working at Height Area',
  'Fire Safety Zone',
  'Material Handling Area',
];
export const OBSERVATION_TYPES = ['Unsafe Action', 'Unsafe Condition', 'Safe Behaviour', 'Near Miss'];
export const CATEGORIES = [
  'Personal Protective Equipment (PPE)',
  'Housekeeping & Slip/Trip Hazards',
  'Electrical Safety',
  'Machine Guarding & Equipment',
  'Working at Height',
  'Fire & Emergency Preparedness',
  'Material Handling & Forklift',
  'Chemical & Hazardous Material',
  'Ergonomics & Manual Handling',
];

const labelCls = 'mb-1.5 block text-[12px] font-semibold text-[#334155]';
const inputCls =
  'h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[16px] text-slate-800 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] sm:text-[13px]';

const pad2 = (n: number): string => String(n).padStart(2, '0');

const toLocalInputValue = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

/** Downscaled JPEG data URL persisted on the record so Excel export can embed the attachment thumbnail. */
export const createThumbnailDataUrl = (url: string): Promise<string> =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxWidth = 480;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.75));
      } catch {
        resolve('');
      }
    };
    img.onerror = () => resolve('');
    img.src = url;
  });

export const nextReportId = (records: EsgRecord[]): string => {
  let max = 0;
  records.forEach((r) => {
    const match = String(r.observationId || r.reportId || '').match(/S360-OBB-26\/12-(\d+)/);
    if (match) max = Math.max(max, parseInt(match[1], 10));
  });
  return `S360-OBB-26/12-${pad2(max + 1)}`;
};

const normalizeType = (value: unknown): string => {
  const raw = String(value || '').trim();
  if (/^safe\b/i.test(raw)) return 'Safe Act';
  if (/near\s*miss/i.test(raw)) return 'Near Miss';
  if (/condition/i.test(raw)) return 'Unsafe Condition';
  if (/unsafe|at[- ]risk/i.test(raw)) return 'Unsafe Act';
  return '';
};

const normalizeCategory = (value: unknown): string => {
  const raw = String(value || '').trim();
  if (raw === 'PPE Usage') return 'Personal Protective Equipment (PPE)';
  if (raw === 'Tool & Equipment Use' || raw === 'Machine Guarding') return 'Machine Guarding & Equipment';
  if (raw === 'Housekeeping') return 'Housekeeping & Slip/Trip Hazards';
  if (raw === 'Fire & Emergency') return 'Fire & Emergency Preparedness';
  if (raw === 'Material Handling') return 'Material Handling & Forklift';
  return CATEGORIES.includes(raw) ? raw : '';
};

const LOCATION_BY_CATEGORY: Record<string, string> = {
  'Personal Protective Equipment (PPE)': 'Work Area',
  'Housekeeping & Slip/Trip Hazards': 'Plant Area',
  'Material Handling & Forklift': 'Material Handling Area',
  'Electrical Safety': 'Electrical Substation',
  'Working at Height': 'Working at Height Area',
  'Machine Guarding & Equipment': 'Machine Area',
  'Fire & Emergency Preparedness': 'Fire Safety Zone',
  'Chemical & Hazardous Material': 'Plant Area',
  'Ergonomics & Manual Handling': 'Work Area',
};

const locationForCategory = (category: string): string => LOCATION_BY_CATEGORY[normalizeCategory(category)] || '';

const summarizeFinding = (text: string, max = 300): string => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const sentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
  let out = '';
  for (const sentence of sentences) {
    const candidate = `${out} ${sentence}`.trim();
    if (out && candidate.length > max) break;
    out = candidate;
    if (out.length >= max) break;
  }
  return out.length > max ? `${out.slice(0, max - 1)}…` : out;
};

export type BboDropdownKey =
  | 'site'
  | 'location'
  | 'category'
  | 'severity'
  | 'person-type'
  | 'cause'
  | 'env-impact'
  | 'incident-type'
  | 'injury-type'
  | 'body-part';

/** Bordered select trigger + portal options menu (never clipped by the modal). */
export const BboSelect: React.FC<{
  id: BboDropdownKey;
  value: string;
  placeholder: string;
  options: string[];
  open: BboDropdownKey | null;
  onToggle: (id: BboDropdownKey) => void;
  onClose: () => void;
  onChange: (value: string) => void;
}> = ({ id, value, placeholder, options, open, onToggle, onClose, onChange }) => {
  const isOpen = open === id;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const update = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPos({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    };
    update();
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-bbo-select]')) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        data-bbo-select
        onClick={(e) => {
          e.stopPropagation();
          onToggle(id);
        }}
        className="flex h-[42px] w-full items-center justify-between rounded-lg border border-[#CBD5E1] bg-white px-3 text-left text-[16px] transition-all hover:border-[#94A3B8] focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] focus:outline-none sm:text-[13.5px]"
      >
        <span className={value ? 'truncate font-medium text-slate-900' : 'truncate text-slate-400'}>
          {value || placeholder}
        </span>
        <ChevronDown className={`ml-2 h-4 w-4 shrink-0 text-slate-500 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </button>
      {isOpen &&
        pos &&
        createPortal(
          <div
            data-bbo-select
            className="bbo-select-menu"
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              width: pos.width,
              zIndex: 99999,
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '10px',
              boxShadow: '0 12px 28px rgba(15, 23, 42, 0.16)',
              maxHeight: '240px',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(option);
                  onClose();
                }}
                className={`block w-full px-[14px] py-[10px] text-left text-[13px] transition hover:bg-emerald-50 hover:text-[#063626] ${
                  option === value ? 'font-semibold text-[#063626]' : 'text-slate-700'
                }`}
              >
                {option}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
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

/** Observer Name input with live Employee Details suggestions (portal menu, never clipped by the modal). */
export const ObserverNameInput: React.FC<{
  value: string;
  employees: EsgRecord[];
  onTextChange: (text: string) => void;
  onSelectEmployee: (employee: EsgRecord) => void;
  placeholder?: string;
}> = ({ value, employees, onTextChange, onSelectEmployee, placeholder = 'Enter observer name' }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const directory = useMemo(() => {
    const seen = new Set<string>();
    const out: EsgRecord[] = [];
    employees.forEach((emp) => {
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
  }, [employees]);

  const matches = useMemo(() => {
    const query = value.trim().toLowerCase();
    if (!query) return directory;
    return directory.filter((emp) => {
      const name = employeeNameOf(emp).toLowerCase();
      const id = String(emp.employeeId || '').trim().toLowerCase();
      return name.includes(query) || id.includes(query);
    });
  }, [directory, value]);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = inputRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      setPos(
        spaceBelow < 224
          ? { bottom: window.innerHeight - rect.top + 4, left: rect.left, width: rect.width }
          : { top: rect.bottom + 4, left: rect.left, width: rect.width }
      );
    };
    update();
    const onDown = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-bbo-observer]')) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleSelect = (emp: EsgRecord) => {
    onTextChange(employeeNameOf(emp));
    onSelectEmployee(emp);
    setOpen(false);
  };

  return (
    <>
      <input
        ref={inputRef}
        data-bbo-observer
        type="text"
        value={value}
        autoComplete="off"
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onTextChange(e.target.value);
          setOpen(true);
        }}
        className={inputCls}
      />
      {open &&
        pos &&
        createPortal(
          <div
            data-bbo-observer
            role="listbox"
            aria-label="Employee suggestions"
            className="p-1"
            style={{
              position: 'fixed',
              top: pos.top,
              bottom: pos.bottom,
              left: pos.left,
              width: pos.width,
              zIndex: 99999,
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '10px',
              boxShadow: '0 12px 28px rgba(15, 23, 42, 0.16)',
              maxHeight: '240px',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {matches.length === 0 ? (
              <div className="px-3 py-2.5 text-[12.5px] text-slate-500">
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
                    role="option"
                    aria-selected={false}
                    onClick={() => handleSelect(emp)}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-emerald-50"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ECFDF5] text-[12px] font-bold text-[#063626]">
                      {name.charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 truncate text-[13px]">
                      <span className="font-bold text-slate-900">{name}</span>
                      {id ? <span className="text-slate-500"> — {id}</span> : null}
                      {dept ? <span className="text-slate-500"> · {dept}</span> : null}
                    </span>
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </>
  );
};

const SectionHeader: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  badge?: string;
}> = ({ icon: Icon, title, badge }) => (
  <div className="mb-3.5 flex items-center gap-2">
    <span
      className="inline-block shrink-0 bg-[#063626]"
      style={{ width: 3, height: 14, borderRadius: 2 }}
    />
    <Icon className="h-3.5 w-3.5 text-[#063626]" />
    <h4
      className="text-[11px] font-bold uppercase text-[#063626]"
      style={{ letterSpacing: '0.05em' }}
    >
      {title}
    </h4>
    {badge && (
      <span
        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
        style={{ background: '#F1F5F9', color: '#64748B' }}
      >
        {badge}
      </span>
    )}
  </div>
);

export const BboFormModal: React.FC<BboFormModalProps> = ({
  isOpen,
  record,
  existingRecords,
  employeeRecords = [],
  authorName,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(record);
  const [openDropdown, setOpenDropdown] = useState<BboDropdownKey | null>(null);
  const toggleDropdown = (id: BboDropdownKey) =>
    setOpenDropdown((prev) => (prev === id ? null : id));
  const closeDropdown = () => setOpenDropdown(null);
  const autoReportId = useMemo(
    () => (record ? String(record.observationId || record.reportId || '') : nextReportId(existingRecords)),
    [record, existingRecords]
  );

  const [dateTime, setDateTime] = useState('');
  const [site, setSite] = useState('');
  const [observerName, setObserverName] = useState('');
  const [location, setLocation] = useState('');
  const [observationType, setObservationType] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [selectedObserver, setSelectedObserver] = useState<EsgRecord | null>(null);
  const [imageName, setImageName] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState<BboAnalysisResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const captureInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const imageUrlRef = useRef('');
  const aiFileRef = useRef<File | null>(null);
  const aiRequestIdRef = useRef(0);

  useEffect(() => {
    if (!isOpen) {
      aiRequestIdRef.current += 1;
      return;
    }
    setIsSubmitting(false);
    setAiLoading(false);
    setErrorMsg(null);
    setSelectedObserver(null);
    const existingAttachment = String(record?.attachmentData || record?.documentData || '');
    if (imageUrlRef.current && imageUrlRef.current !== existingAttachment) {
      URL.revokeObjectURL(imageUrlRef.current);
    }
    imageUrlRef.current = '';
    setImageName(record?.document ? String(record.document) : '');
    setImageDataUrl(existingAttachment);
    if (record && existingAttachment) {
      setImageUrl(existingAttachment);
    } else {
      setImageUrl('');
    }
    aiFileRef.current = null;
    aiRequestIdRef.current += 1;
    setAiAnalysis(null);
    setAiError(null);
    if (record) {
      const datePart = String(record.observationDate || '').slice(0, 10);
      const timePart = String(record.observationTime || '').slice(0, 5);
      setDateTime(datePart && timePart ? `${datePart}T${timePart}` : toLocalInputValue(new Date()));
      setSite(String(record.siteLocation || ''));
      setObserverName(String(record.observerName || authorName || ''));
      setLocation(String(record.workArea || ''));
      setObservationType(normalizeType(record.observationType));
      setCategory(normalizeCategory(record.behaviorCategory));
      setDescription(String(record.observationDescription || ''));
    } else {
      setDateTime(toLocalInputValue(new Date()));
      setSite('');
      setObserverName(authorName || '');
      setLocation('');
      setObservationType('');
      setCategory('');
      setDescription('');
    }
  }, [isOpen, record, authorName]);

  useEffect(
    () => () => {
      aiRequestIdRef.current += 1;
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    },
    []
  );

  if (!isOpen) return null;

  const handleImageFile = async (file: File | null | undefined) => {
    if (!file) return;
    if (!isValidBboImage(file)) {
      setAiError('Unsupported image format. Please upload JPG, JPEG, or PNG images only.');
      return;
    }
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    const url = URL.createObjectURL(file);
    imageUrlRef.current = url;
    setImageUrl(url);
    setImageName(file.name);
    void createThumbnailDataUrl(url).then((dataUrl) => setImageDataUrl(dataUrl));
    aiFileRef.current = file;
    setAiError(null);
    setAiAnalysis(null);
    await runAiAnalysis(file, url);
  };

  const clearImage = () => {
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    imageUrlRef.current = '';
    setImageUrl('');
    setImageName('');
    setImageDataUrl('');
    aiFileRef.current = null;
    aiRequestIdRef.current += 1;
    setAiAnalysis(null);
    setAiLoading(false);
    setAiError(null);
    setObservationType('');
  };

  const runAiAnalysis = async (file: File, previewUrl: string) => {
    const requestId = ++aiRequestIdRef.current;
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await analyzeSafetyObservationImage(file);
      if (requestId !== aiRequestIdRef.current) return;
      setAiAnalysis(result);
      setObservationType(normalizeType(result.observationType));
      setCategory(normalizeCategory(result.behaviorCategory));
      const mappedLocation = locationForCategory(result.behaviorCategory);
      if (mappedLocation) setLocation(mappedLocation);
      setDescription(result.observationDescription);
      if (result.previewUrl.startsWith('blob:') && result.previewUrl !== previewUrl) {
        URL.revokeObjectURL(result.previewUrl);
      }
    } catch (err) {
      if (requestId !== aiRequestIdRef.current) return;
      setAiError(err instanceof Error ? err.message : 'Failed to analyze safety image.');
    } finally {
      if (requestId === aiRequestIdRef.current) setAiLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const missing: string[] = [];
    if (!dateTime) missing.push('Observation Date & Time');
    if (!site.trim()) missing.push('Site');
    if (!observerName.trim()) missing.push('Observer Name');
    if (!location.trim()) missing.push('Location');
    if (!observationType) missing.push('Observation Type (AI analysis required)');
    if (!category) missing.push('Category');
    if (!description.trim()) missing.push('Detailed Description of Observation');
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
    // Status is no longer collected in the form: new observations default silently to "Open";
    // editing preserves the record's existing status. Corrective Action is likewise preserved on edit.
    const effectiveStatus = record
      ? ['closed', 'completed'].includes(String(record.actionStatus || record.status || '').trim().toLowerCase())
        ? 'Closed'
        : 'Open'
      : 'Open';
    const linkedObserver = selectedObserver || resolveObserverEmployee(observerName, employeeRecords);
    const observerUnchanged = record
      ? observerName.trim() === String(record.observerName || '').trim()
      : false;
    const linkedEmployeeId = linkedObserver
      ? String(linkedObserver.employeeId || '').trim()
      : observerUnchanged
        ? String(record?.employeeId || '')
        : '';
    const linkedDepartment = linkedObserver
      ? String(linkedObserver.department || '').trim()
      : observerUnchanged
        ? String(record?.department || '')
        : '';
    const saved: EsgRecord = {
      ...(record || {}),
      id: record ? record.id : `safety-${Date.now()}`,
      createdAt: record ? record.createdAt : now.toISOString(),
      entryTime: record?.entryTime || now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      subModuleCode: 'SAF.B',
      observationId: autoReportId,
      reportId: autoReportId,
      observationDate: datePart,
      observationTime: timePart ? timePart.slice(0, 5) : '',
      siteLocation: site,
      observerName: observerName.trim(),
      employeeId: linkedEmployeeId,
      department: linkedDepartment,
      workArea: location.trim(),
      observationType,
      behaviorCategory: category,
      observationDescription: description.trim(),
      immediateAction: record ? String(record.immediateAction || '') : '',
      document: imageName,
      attachmentData,
      status: effectiveStatus,
      actionStatus: effectiveStatus,
      followUpRequired: effectiveStatus === 'Open' ? 'Yes' : 'No',
      aiFinding: aiAnalysis ? summarizeFinding(aiAnalysis.observationDescription) : String(record?.aiFinding || ''),
      aiConfidence: aiAnalysis ? String(aiAnalysis.confidence) : String(record?.aiConfidence || ''),
      aiRiskLevel: aiAnalysis?.riskLevel || record?.aiRiskLevel,
      aiAnalysisEngine: aiAnalysis?.analysisEngine || record?.aiAnalysisEngine,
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
        style={{
          background: '#FFFFFF',
          border: '1px solid #CBD5E1',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.18), 0 4px 16px rgba(15, 23, 42, 0.08)',
          animation: 'fadeSlideUp 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards',
        }}
      >
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Header */}
          <div
            className="flex shrink-0 items-center justify-between gap-3"
            style={{
              background: '#063626',
              padding: '16px 24px',
              borderTopLeftRadius: 14,
              borderTopRightRadius: 14,
            }}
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
                <h3 className="truncate text-[16.5px] font-bold text-white">
                  Behavior Based Observation (BBO)
                </h3>
                <p className="truncate text-[12px]" style={{ color: '#CBD5E1' }}>
                  Record and report safety observations, unsafe acts, or unsafe conditions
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
                    Observation Date &amp; Time <span className="text-[#EF4444]">*</span>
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

            {/* Section 2 — Observation Details */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={ClipboardList} title="Observation Details" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label className={labelCls}>
                    Observer Name <span className="text-[#EF4444]">*</span>
                  </label>
                  <ObserverNameInput
                    value={observerName}
                    employees={employeeRecords}
                    onTextChange={(text) => {
                      setObserverName(text);
                      setSelectedObserver(null);
                    }}
                    onSelectEmployee={(emp) => setSelectedObserver(emp)}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Location <span className="text-[#EF4444]">*</span>
                  </label>
                  <BboSelect
                    id="location"
                    value={location}
                    onChange={setLocation}
                    options={LOCATION_OPTIONS}
                    placeholder="Select location"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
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
                    options={CATEGORIES}
                    placeholder="Select category of observation"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
              </div>
              <p className="mt-3 text-[11.5px] leading-relaxed text-slate-500">
                Observation Type is auto-detected by the AI HSE Inspection Assistant when an image is
                analyzed below. New observations require an AI analysis to set the type.
              </p>
            </section>

            {/* Section 3 — AI HSE Inspection Assistant */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={Sparkles} title="AI HSE Inspection Assistant" badge={isEditing ? 'EDIT MODE' : 'AI REQUIRED'} />
              <p className="mb-3.5 text-[12px] text-slate-500">
                Upload an image and the AI will automatically detect the Observation Type
                (Safe Act / Unsafe Act / Unsafe Condition), category, location, and write a finding.
                New observations require an AI analysis to set the Observation Type.
              </p>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex flex-col items-center rounded-lg border border-dashed border-[#CBD5E1] bg-white p-5 text-center">
                  <div className="mb-2.5 flex items-center gap-3 text-slate-500">
                    <Camera className="h-6 w-6" />
                    <Upload className="h-6 w-6" />
                  </div>
                  <p className="mb-3.5 text-[13px] font-semibold text-slate-800">
                    Capture with Camera or Upload from Gallery
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => captureInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-4 text-[12.5px] font-semibold text-[#063626] transition hover:bg-emerald-50"
                    >
                      <Camera className="h-3.5 w-3.5" /> Capture (Camera)
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#CBD5E1] bg-white px-4 text-[12.5px] font-semibold text-[#063626] transition hover:bg-emerald-50"
                    >
                      <Upload className="h-3.5 w-3.5" /> Upload (Gallery)
                    </button>
                  </div>
                  <input
                    ref={captureInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      void handleImageFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleImageFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  {imageUrl && (
                    <div className="relative mt-3.5">
                      <img
                        src={imageUrl}
                        alt="Observation evidence"
                        className="h-24 w-auto rounded-lg border border-[#E2E8F0] object-cover"
                      />
                      <button
                        type="button"
                        onClick={clearImage}
                        aria-label="Remove image"
                        title="Remove image"
                        className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-slate-500 shadow transition hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                  {imageName && (
                    <p className="mt-2 max-w-full truncate text-[11.5px] text-slate-400">{imageName}</p>
                  )}
                </div>

                <div className="flex flex-col rounded-xl bg-slate-50/70 p-4">
                  {aiLoading ? (
                    <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
                      <div className="relative mb-3.5 flex h-12 w-12 items-center justify-center">
                        <div className="absolute inset-0 animate-ping rounded-full bg-emerald-100" />
                        <Loader2 className="h-6 w-6 animate-spin text-[#063626]" />
                      </div>
                      <p className="text-[13px] font-bold text-slate-800">
                        Analyzing image for safety compliance...
                      </p>
                      <p className="mt-1.5 max-w-xs text-[11.5px] leading-relaxed text-slate-500">
                        The AI is inspecting the photo for PPE, hazards, and safe work practices.
                      </p>
                    </div>
                  ) : aiError ? (
                    <div className="flex flex-1 flex-col items-center justify-center py-4 text-center">
                      <AlertCircle className="mb-2.5 h-7 w-7 text-rose-500" />
                      <p className="text-[12.5px] font-semibold text-slate-800">AI analysis failed</p>
                      <p className="mt-1 max-w-xs text-[11.5px] leading-relaxed text-slate-500">{aiError}</p>
                      {aiFileRef.current && (
                        <button
                          type="button"
                          onClick={() => {
                            const file = aiFileRef.current;
                            if (file) void runAiAnalysis(file, imageUrl);
                          }}
                          disabled={aiLoading}
                          className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-[12px] font-semibold text-[#063626] transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Try Again
                        </button>
                      )}
                    </div>
                  ) : aiAnalysis ? (
                    <div className="flex flex-1 flex-col">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-flex rounded-full px-2.5 py-1 text-[12px] font-bold"
                          style={
                            observationType === 'Safe Act'
                              ? { background: '#DCFCE7', color: '#047857' }
                              : observationType === 'Unsafe Condition'
                                ? { background: '#FEE2E2', color: '#991B1B' }
                                : { background: '#FEF3C7', color: '#92400E' }
                          }
                        >
                          {observationType || 'Detected'}
                        </span>
                        <span className="rounded-full border border-[#E2E8F0] bg-white px-2 py-1 text-[11.5px] font-semibold text-slate-600">
                          {aiAnalysis.confidence}% confidence
                        </span>
                        {aiAnalysis.riskLevel && (
                          <span
                            className="rounded-full px-2 py-1 text-[11.5px] font-bold"
                            style={
                              aiAnalysis.riskLevel === 'High'
                                ? { background: '#FEE2E2', color: '#991B1B' }
                                : aiAnalysis.riskLevel === 'Medium'
                                  ? { background: '#FEF3C7', color: '#92400E' }
                                  : { background: '#ECFDF5', color: '#047857' }
                            }
                          >
                            Risk: {aiAnalysis.riskLevel}
                          </span>
                        )}
                      </div>
                      <p className="mt-2.5 text-[12px] leading-relaxed text-slate-700">
                        {summarizeFinding(aiAnalysis.observationDescription) || aiAnalysis.analysisSummary}
                      </p>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                        <span className="text-[11px] text-slate-400">
                          {aiAnalysis.analysisEngine || 'AI Vision'} · auto-filled on the form
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const file = aiFileRef.current;
                            if (file) void runAiAnalysis(file, imageUrl);
                          }}
                          disabled={aiLoading || !aiFileRef.current}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[11.5px] font-semibold text-[#063626] transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Re-analyze
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
                      <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#063626] shadow-sm">
                        <Sparkles className="h-5 w-5" />
                      </div>
                      <p className="text-[13px] font-semibold text-slate-800">
                        {isEditing && imageName
                          ? 'Existing observation'
                          : 'Upload an image to auto-detect the Observation Type'}
                      </p>
                      {isEditing && imageName && observationType && (
                        <span
                          className="mt-2 inline-flex rounded-full px-2.5 py-1 text-[11.5px] font-bold"
                          style={
                            observationType === 'Safe Act'
                              ? { background: '#DCFCE7', color: '#047857' }
                              : observationType === 'Unsafe Condition'
                                ? { background: '#FEE2E2', color: '#991B1B' }
                                : { background: '#FEF3C7', color: '#92400E' }
                          }
                        >
                          {observationType}
                        </span>
                      )}
                      <p className="mt-1.5 max-w-xs text-[11.5px] leading-relaxed text-slate-500">
                        {isEditing && imageName
                          ? 'Type loaded from this existing observation. Replace or upload a new image to re-run AI detection.'
                          : 'The AI identifies Safe Act, Unsafe Act, or Unsafe Condition from the photo and fills the type, category, location, and description automatically.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Section 4 — Description & Evidence */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={FileText} title="Description & Evidence" />
              <div>
                <label className={labelCls}>
                  Detailed Description of Observation <span className="text-[#EF4444]">*</span>
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detail exactly what was observed..."
                  className="w-full resize-y rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-[16px] text-slate-800 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] sm:text-[13px]"
                />
              </div>
            </section>
          </div>

          {/* Sticky footer */}
          <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#E2E8F0] bg-white px-6 py-[14px]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#CBD5E1] bg-white px-[18px] py-[9px] text-[13px] font-semibold text-[#334155] transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#063626] px-5 py-[9px] text-[13px] font-bold text-white shadow-sm transition hover:bg-[#0A3C2D] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              {isSubmitting ? 'Saving...' : 'Save BBO'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BboFormModal;
