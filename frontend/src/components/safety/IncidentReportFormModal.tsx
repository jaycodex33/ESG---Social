import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  FileText,
  HeartPulse,
  Info,
  Loader2,
  Paperclip,
  ShieldCheck,
  Siren,
  Sparkles,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import {
  BboDropdownKey,
  BboSelect,
  ObserverNameInput,
  SITE_OPTIONS,
  createThumbnailDataUrl,
} from './BboFormModal';
import { SEVERITY_OPTIONS, polishIncidentText } from './NearMissFormModal';

interface IncidentReportFormModalProps {
  isOpen: boolean;
  record?: EsgRecord | null;
  existingRecords: EsgRecord[];
  employeeRecords?: EsgRecord[];
  authorName?: string;
  onClose: () => void;
  onSave: (record: EsgRecord, isEdit: boolean) => void;
}

export const PERSON_TYPE_OPTIONS = ['Employee', 'Contractor', 'Visitor', 'Trainee / Intern'];

export const IMMEDIATE_CAUSE_OPTIONS = [
  'Unsafe Act',
  'Unsafe Condition',
  'Equipment Failure',
  'Environmental Condition',
  'Lack of PPE',
  'SOP Non-Compliance',
  'Poor Housekeeping',
];

export const ENV_IMPACT_OPTIONS = [
  'None',
  'Water Contamination',
  'Air Emission',
  'Soil / Chemical Spill',
  'Noise / Waste',
];

export const INCIDENT_TYPE_OPTIONS = [
  'First Aid Case (FAC)',
  'Medical Treatment Case (MTC)',
  'Restricted Work Case (RWC)',
  'Lost Time Injury (LTI)',
  'Property / Equipment Damage',
  'Dangerous Occurrence',
];

export const INJURY_TYPE_OPTIONS = [
  'None / No Injury',
  'Laceration / Cut',
  'Fracture / Sprain',
  'Burn / Thermal',
  'Electric Shock',
  'Bruise / Contusion',
  'Eye / Dust Irritation',
];

export const BODY_PART_OPTIONS = [
  'Not Applicable',
  'Head / Face',
  'Eye',
  'Hand / Fingers',
  'Arm / Shoulder',
  'Lower Back / Spine',
  'Leg / Foot',
];

const labelCls = 'mb-1.5 block text-[12px] font-semibold text-[#334155]';
const inputCls =
  'h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-[16px] text-slate-800 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] sm:text-[13px]';
const textareaCls =
  'w-full resize-y rounded-lg border border-[#CBD5E1] bg-white px-3 py-2.5 text-[16px] text-slate-800 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] sm:text-[13px]';

const pad2 = (n: number): string => String(n).padStart(2, '0');

const toLocalInputValue = (d: Date): string =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

const nextIncidentId = (records: EsgRecord[]): string => {
  let max = 0;
  records.forEach((r) => {
    const match = String(r.incidentId || r.reportId || '').match(/S360-IR-26\/12-(\d+)/);
    if (match) max = Math.max(max, parseInt(match[1], 10));
  });
  return `S360-IR-26/12-${pad2(max + 1)}`;
};

const employeeNameOf = (emp: EsgRecord): string => String(emp.fullName || emp.employeeName || '').trim();

const resolveEmployee = (text: string, employees: EsgRecord[]): EsgRecord | null => {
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

type IncidentStatus = 'Open' | 'Pending Verification' | 'Returned' | 'Closed';

const statusOfRecord = (rec: EsgRecord): IncidentStatus => {
  const raw = String(rec.investigationStatus || rec.capaStatus || rec.status || rec.actionStatus || '').trim();
  if (/closed|completed/i.test(raw)) return 'Closed';
  if (/returned/i.test(raw)) return 'Returned';
  if (/pending|verification|review|investigation/i.test(raw)) return 'Pending Verification';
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

const YesNoRadio: React.FC<{
  title: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ title, value, onChange }) => (
  <div className="rounded-lg border border-[#CBD5E1] bg-white p-3.5">
    <p className="mb-2.5 text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#334155]">
      {title} <span className="text-[#EF4444]">*</span>
    </p>
    <div className="flex items-center gap-6">
      {['Yes', 'No'].map((option) => (
        <label key={option} className="flex cursor-pointer items-center gap-2 text-[13.5px] font-medium text-slate-800">
          <input
            type="radio"
            name={title}
            value={option}
            checked={value === option}
            onChange={() => onChange(option)}
            className="h-4 w-4 accent-[#063626]"
          />
          {option}
        </label>
      ))}
    </div>
  </div>
);

export const IncidentReportFormModal: React.FC<IncidentReportFormModalProps> = ({
  isOpen,
  record,
  existingRecords,
  employeeRecords = [],
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(record);
  const [dateTime, setDateTime] = useState(() => toLocalInputValue(new Date()));
  const [site, setSite] = useState('');
  const [description, setDescription] = useState('');
  const [personsInvolved, setPersonsInvolved] = useState('');
  const [selectedPerson, setSelectedPerson] = useState<EsgRecord | null>(null);
  const [personType, setPersonType] = useState('');
  const [location, setLocation] = useState('');
  const [immediateCause, setImmediateCause] = useState('');
  const [severity, setSeverity] = useState('');
  const [envImpact, setEnvImpact] = useState('');
  const [incidentType, setIncidentType] = useState('');
  const [injuryType, setInjuryType] = useState('');
  const [bodyPart, setBodyPart] = useState('');
  const [propertyDamage, setPropertyDamage] = useState('');
  const [medicalRequired, setMedicalRequired] = useState('');
  const [emergencyInvolved, setEmergencyInvolved] = useState('');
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
        ? String(record.incidentId || record.reportId || nextIncidentId(existingRecords))
        : nextIncidentId(existingRecords),
    [record, existingRecords]
  );

  useEffect(() => {
    if (!isOpen) return;
    setIsSubmitting(false);
    setErrorMsg(null);
    setSelectedPerson(null);
    setOpenDropdown(null);
    setImageName(record?.document ? String(record.document) : '');
    setImageDataUrl(String(record?.attachmentData || record?.documentData || ''));
    setImageUrl('');
    imageUrlRef.current = '';
    if (record) {
      const datePart = String(record.incidentDate || record.occurrenceDate || record.observationDate || '').slice(0, 10);
      const timePart = String(record.incidentTime || record.occurrenceTime || record.observationTime || '').slice(0, 5);
      setDateTime(datePart && timePart ? `${datePart}T${timePart}` : toLocalInputValue(new Date()));
      setSite(String(record.siteLocation || ''));
      setDescription(String(record.incidentDescription || record.description || ''));
      setPersonsInvolved(String(record.personsInvolved || record.affectedPerson || ''));
      setPersonType(String(record.personType || ''));
      setLocation(String(record.location || record.zone || record.exactLocation || record.workArea || ''));
      setImmediateCause(String(record.immediateCause || record.immediateCauseText || ''));
      setSeverity(String(record.severityLevel || record.potentialSeverity || record.severity || ''));
      setEnvImpact(String(record.environmentalImpact || ''));
      setIncidentType(String(record.incidentType || record.incidentClassification || ''));
      setInjuryType(String(record.injuryType || record.natureOfInjury || ''));
      setBodyPart(String(record.affectedBodyPart || record.bodyPartAffected || ''));
      setPropertyDamage(String(record.propertyDamage || ''));
      setMedicalRequired(String(record.medicalTreatmentRequired || ''));
      setEmergencyInvolved(String(record.emergencyServicesInvolved || ''));
      setImmediateAction(String(record.immediateAction || record.immediateActionTaken || ''));
    } else {
      setDateTime(toLocalInputValue(new Date()));
      setSite('');
      setDescription('');
      setPersonsInvolved('');
      setPersonType('');
      setLocation('');
      setImmediateCause('');
      setSeverity('');
      setEnvImpact('');
      setIncidentType('');
      setInjuryType('');
      setBodyPart('');
      setPropertyDamage('');
      setMedicalRequired('');
      setEmergencyInvolved('');
      setImmediateAction('');
    }
  }, [isOpen, record]);

  useEffect(
    () => () => {
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    },
    []
  );

  if (!isOpen) return null;

  const handleEvidenceFile = (file: File | null | undefined) => {
    if (!file) return;
    const isImage = /^image\/(png|jpe?g)$/i.test(file.type) || /\.(png|jpe?g)$/i.test(file.name);
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (!isImage && !isPdf) {
      setErrorMsg('Only PNG, JPG or PDF evidence files are supported (up to 5MB).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Evidence file exceeds the 5MB limit. Please choose a smaller file.');
      return;
    }
    setErrorMsg(null);
    if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
    imageUrlRef.current = '';
    setImageUrl('');
    setImageDataUrl('');
    setImageName(file.name);
    if (isImage) {
      const url = URL.createObjectURL(file);
      imageUrlRef.current = url;
      setImageUrl(url);
      void createThumbnailDataUrl(url).then((dataUrl) => setImageDataUrl(dataUrl));
    }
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
    if (!description.trim()) missing.push('Incident Description');
    if (!personType) missing.push('Person Type');
    if (!location.trim()) missing.push('Location');
    if (!immediateCause) missing.push('Immediate Cause');
    if (!severity) missing.push('Severity Level');
    if (!incidentType) missing.push('Incident Type');
    if (!injuryType) missing.push('Injury Type');
    if (!medicalRequired) missing.push('Medical Treatment Required');
    if (!emergencyInvolved) missing.push('Emergency Services Involved');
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
    const effectiveStatus: IncidentStatus = record ? statusOfRecord(record) : 'Open';
    const linkedPerson = selectedPerson || resolveEmployee(personsInvolved, employeeRecords);
    const personUnchanged = record
      ? personsInvolved.trim() === String(record.personsInvolved || record.affectedPerson || '').trim()
      : false;
    const linkedEmployeeId = linkedPerson
      ? String(linkedPerson.employeeId || '').trim()
      : personUnchanged
        ? String(record?.employeeId || '')
        : '';
    const linkedDepartment = linkedPerson
      ? String(linkedPerson.department || '').trim()
      : personUnchanged
        ? String(record?.department || '')
        : '';

    const saved: EsgRecord = {
      ...(record || {}),
      id: record ? record.id : `safety-${Date.now()}`,
      createdAt: record ? record.createdAt : now.toISOString(),
      entryTime: record?.entryTime || now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      subModuleCode: 'SAF.A',
      incidentId: autoReportId,
      reportId: autoReportId,
      incidentDate: datePart,
      incidentTime: timePart ? timePart.slice(0, 5) : '',
      siteLocation: site,
      incidentDescription: description.trim(),
      personsInvolved: personsInvolved.trim(),
      affectedPerson: personsInvolved.trim(),
      employeeId: linkedEmployeeId,
      department: linkedDepartment,
      personType,
      location: location.trim(),
      zone: location.trim(),
      workArea: location.trim(),
      immediateCause,
      severityLevel: severity,
      potentialSeverity: severity,
      severity,
      environmentalImpact: envImpact,
      incidentType,
      incidentClassification: incidentType,
      injuryType,
      natureOfInjury: injuryType,
      affectedBodyPart: bodyPart,
      bodyPartAffected: bodyPart,
      propertyDamage: propertyDamage.trim(),
      medicalTreatmentRequired: medicalRequired,
      emergencyServicesInvolved: emergencyInvolved,
      immediateAction: immediateAction.trim(),
      immediateActionTaken: immediateAction.trim(),
      document: imageName,
      attachmentData,
      investigationStatus: effectiveStatus,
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
                <h3 className="truncate text-[16.5px] font-bold text-white">New Incident &amp; Injury Report</h3>
                <p className="truncate text-[12px]" style={{ color: '#CBD5E1' }}>
                  Record workplace incidents, injuries and investigations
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

            {/* Section 2 — Incident Description */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={FileText} title="Incident Description" />
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-[12px] font-semibold text-[#334155]">
                  Incident Description <span className="text-[#EF4444]">*</span>
                </label>
                <button
                  type="button"
                  disabled={!description.trim()}
                  onClick={() => setDescription((prev) => polishIncidentText(prev))}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#063626]/25 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#063626] transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.98] transition-transform duration-150"
                  title="Polishes rough notes into a formal sequence-of-events report"
                >
                  <Sparkles className="h-3.5 w-3.5" /> AI Enhance
                </button>
              </div>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detail the sequence of events, conditions, and what actually occurred..."
                className={textareaCls}
              />
            </section>

            {/* Section 3 — People Involved */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={Users} title="People Involved" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelCls}>Persons Involved (Optional)</label>
                  <ObserverNameInput
                    value={personsInvolved}
                    employees={employeeRecords}
                    placeholder="Enter persons involved"
                    onTextChange={(text) => {
                      setPersonsInvolved(text);
                      setSelectedPerson(null);
                    }}
                    onSelectEmployee={(emp) => setSelectedPerson(emp)}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Person Type <span className="text-[#EF4444]">*</span>
                  </label>
                  <BboSelect
                    id="person-type"
                    value={personType}
                    onChange={setPersonType}
                    options={PERSON_TYPE_OPTIONS}
                    placeholder="Select type"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className={labelCls}>
                  Location <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Site, plant or area"
                  className={inputCls}
                />
              </div>
            </section>

            {/* Section 4 — Incident Classification */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={AlertTriangle} title="Incident Classification" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelCls}>
                    Immediate Cause <span className="text-[#EF4444]">*</span>
                  </label>
                  <BboSelect
                    id="cause"
                    value={immediateCause}
                    onChange={setImmediateCause}
                    options={IMMEDIATE_CAUSE_OPTIONS}
                    placeholder="Select cause"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Severity Level <span className="text-[#EF4444]">*</span>
                  </label>
                  <BboSelect
                    id="severity"
                    value={severity}
                    onChange={setSeverity}
                    options={SEVERITY_OPTIONS}
                    placeholder="Select severity"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
                <div>
                  <label className={labelCls}>Environmental Impact</label>
                  <BboSelect
                    id="env-impact"
                    value={envImpact}
                    onChange={setEnvImpact}
                    options={ENV_IMPACT_OPTIONS}
                    placeholder="Optional"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
                <div>
                  <label className={labelCls}>
                    Incident Type <span className="text-[#EF4444]">*</span>
                  </label>
                  <BboSelect
                    id="incident-type"
                    value={incidentType}
                    onChange={setIncidentType}
                    options={INCIDENT_TYPE_OPTIONS}
                    placeholder="Select type"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
              </div>
            </section>

            {/* Section 5 — Injury & Damage Details */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={HeartPulse} title="Injury & Damage Details" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelCls}>
                    Injury Type <span className="text-[#EF4444]">*</span>
                  </label>
                  <BboSelect
                    id="injury-type"
                    value={injuryType}
                    onChange={setInjuryType}
                    options={INJURY_TYPE_OPTIONS}
                    placeholder="e.g. Laceration, Fracture"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
                <div>
                  <label className={labelCls}>Affected Body Part</label>
                  <BboSelect
                    id="body-part"
                    value={bodyPart}
                    onChange={setBodyPart}
                    options={BODY_PART_OPTIONS}
                    placeholder="e.g. Right Hand, Lower Back"
                    open={openDropdown}
                    onToggle={toggleDropdown}
                    onClose={closeDropdown}
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className={labelCls}>Property / Equipment Damage</label>
                <input
                  type="text"
                  value={propertyDamage}
                  onChange={(e) => setPropertyDamage(e.target.value)}
                  placeholder="Optional"
                  className={inputCls}
                />
              </div>
            </section>

            {/* Section 6 — Response & Emergencies */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={Siren} title="Response & Emergencies" />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <YesNoRadio
                  title="Medical Treatment Required"
                  value={medicalRequired}
                  onChange={setMedicalRequired}
                />
                <YesNoRadio
                  title="Emergency Services Involved"
                  value={emergencyInvolved}
                  onChange={setEmergencyInvolved}
                />
              </div>
            </section>

            {/* Section 7 — Attachments */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={Paperclip} title="Attachments" />
              <label
                className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#CBD5E1] bg-white px-4 py-6 text-center transition hover:bg-emerald-50"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleEvidenceFile(e.dataTransfer.files?.[0]);
                }}
              >
                <Upload className="h-6 w-6 text-[#0D9488]" />
                <span className="text-[13px] font-semibold text-slate-700">
                  Click to upload evidence — PNG, JPG, PDF up to 5MB
                </span>
                <span className="text-[11.5px] text-slate-400">or drag &amp; drop the file here</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                  className="hidden"
                  onChange={(e) => handleEvidenceFile(e.target.files?.[0])}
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
                  {imageName && <p className="truncate px-3 py-2 text-[12px] text-slate-500">{imageName}</p>}
                </div>
              )}
              {!imageUrl && imageName && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2">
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
            </section>

            {/* Section 8 — Immediate Action */}
            <section className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
              <SectionHeader icon={Zap} title="Immediate Action" />
              <label className={labelCls}>Immediate Action Taken (Optional)</label>
              <textarea
                rows={3}
                value={immediateAction}
                onChange={(e) => setImmediateAction(e.target.value)}
                placeholder="Actions taken immediately after the incident..."
                className={textareaCls}
              />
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

export default IncidentReportFormModal;
