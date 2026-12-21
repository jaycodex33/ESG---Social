import React, { useState, useEffect, useMemo } from 'react';
import { X, Save, Loader2, Sparkles, Upload, Image as ImageIcon, CheckCircle2, AlertCircle, ClipboardList, Eye, Brain, FileText } from 'lucide-react';
import { EsgRecord, FieldDefinition, ModuleConfig, SubModuleTag } from '../../types/esg';
import { SUBMODULE_ICONS } from '../../constants/moduleIcons';
import { MultiAutocomplete, SmartAutocomplete } from '../common/SmartAutocomplete';
import { DateTimePickerField } from '../common/DateTimePickerField';
import { AnimatedSelect } from '../common/AnimatedSelect';
import { AiPolishTextarea } from '../common/AiPolishTextarea';
import { EmployeeSearchInput } from '../../../components/employee-welfare/EmployeeSearchInput';
import {
  FileParseResult,
  parseModuleFile,
} from '../../utils/universalFileAutomation';
import { esgApi } from '../../api/esgApi';
import { BulkEmployeeUpload } from '../../../components/employee-welfare/BulkEmployeeUpload';
import { nextEmployeeBulkId } from '../../../components/employee-welfare/employeeBulkImport';
import {
  analyzeSafetyObservationImage,
  BboAnalysisResult,
  isValidBboImage,
  analyzeNearMissImage,
  NearMissAnalysisResult,
  isValidNearMissImage,
  analyzeIncidentEvidence,
  IncidentAnalysisResult,
  isValidIncidentEvidence,
} from '../../utils/safetyAiVision';

interface AddDataModalProps {
  isOpen: boolean;
  config: ModuleConfig;
  selectedSubModule: SubModuleTag | null;
  editingRecord?: EsgRecord | null;
  employeeRecords?: EsgRecord[];
  welfareRecords?: EsgRecord[];
  /** Dashboard-synced Site / Plant options (derived from all records in App). */
  siteOptions?: string[];
  onClose: () => void;
  onSave: (record: EsgRecord, isEdit: boolean) => void;
  onBulkSave?: (records: EsgRecord[]) => void;
}

export const AddDataModal: React.FC<AddDataModalProps> = ({
  isOpen,
  config,
  selectedSubModule,
  editingRecord,
  employeeRecords = [],
  welfareRecords = [],
  siteOptions,
  onClose,
  onSave,
  onBulkSave,
}) => {
  const [values, setValues] = useState<Record<string, string | number>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [autoFillMsg, setAutoFillMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Safety AI Vision States
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
  const [bboAiAnalysis, setBboAiAnalysis] = useState<BboAnalysisResult | null>(null);

  // Universal Real-Time File Automation States for Social modules
  const [fileUploadInfo, setFileUploadInfo] = useState<FileParseResult | null>(null);
  const [forceManualEntry, setForceManualEntry] = useState(false);
  const [nearMissAiAnalysis, setNearMissAiAnalysis] = useState<NearMissAnalysisResult | null>(null);
  const [incidentAiAnalysis, setIncidentAiAnalysis] = useState<IncidentAnalysisResult | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [selectedWelfareEmployee, setSelectedWelfareEmployee] = useState<EsgRecord | null>(null);

  const handleNearMissPhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    if (!isValidNearMissImage(file)) {
      setErrorMsg('Unsupported image format. Please upload JPG, JPEG, or PNG images only for Near Miss reporting.');
      return;
    }

    try {
      setIsAnalyzingImage(true);
      setErrorMsg(null);
      setAutoFillMsg('AI Vision analyzing hazard photo for unsafe conditions & potential severity...');

      const result = await analyzeNearMissImage(file);
      setNearMissAiAnalysis(result);
      setImagePreviewUrl(result.previewUrl);

      const autoNmId =
        values.nearMissId && String(values.nearMissId).trim() !== ''
          ? String(values.nearMissId)
          : result.nearMissId || `NM-2026-${String(Math.floor(100 + Math.random() * 900))}`;

      setValues((prev) => ({
        ...prev,
        document: file.name,
        photoUrl: result.previewUrl,
        nearMissId: autoNmId,
        hazardCategory: result.hazardCategory,
        potentialSeverity: result.potentialSeverity,
        nearMissDescription: result.nearMissDescription,
        capaAction: result.capaAction,
        capaStatus: result.capaStatus || 'Open',
        targetClosureDate: prev.targetClosureDate || result.targetClosureDate,
        occurrenceDate: result.occurrenceDate || prev.occurrenceDate || '',
        occurrenceTime: result.occurrenceTime || prev.occurrenceTime || '',
        siteLocation: result.siteLocation || prev.siteLocation || '',
        exactLocation: result.exactLocation || prev.exactLocation || '',
        reportedBy: prev.reportedBy || '',
        actionOwner: prev.actionOwner || '',
      }));

      setAutoFillMsg(
        `✓ AI Near Miss complete: Category (${result.hazardCategory}), Severity (${result.potentialSeverity}), CAPA suggestion generated. Please verify and fill manual fields.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to analyze near miss hazard image.');
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const handleIncidentEvidenceUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    if (!isValidIncidentEvidence(file)) {
      setErrorMsg('Unsupported format. Please upload JPG, JPEG, PNG images or PDF documents for Incident investigation.');
      return;
    }

    try {
      setIsAnalyzingImage(true);
      setErrorMsg(null);
      setAutoFillMsg('AI analyzing incident evidence and medical findings...');

      const result = await analyzeIncidentEvidence(file);
      setIncidentAiAnalysis(result);
      setImagePreviewUrl(result.previewUrl);

      const autoIncId =
        values.incidentId && String(values.incidentId).trim() !== ''
          ? String(values.incidentId)
          : result.incidentId || `INC-2026-${String(Math.floor(100 + Math.random() * 900))}`;

      setValues((prev) => ({
        ...prev,
        document: file.name,
        photoUrl: result.previewUrl,
        incidentId: autoIncId,
        incidentClassification: result.incidentClassification,
        natureOfInjury: result.natureOfInjury,
        bodyPartAffected: result.bodyPartAffected,
        lostDays: result.lostDays !== undefined ? result.lostDays : (prev.lostDays || 0),
        incidentDescription: result.incidentDescription,
        rootCausePreventive: result.rootCausePreventive,
        investigationStatus: result.investigationStatus || 'Reported',
        incidentDate: result.incidentDate || prev.incidentDate || '',
        incidentTime: result.incidentTime || prev.incidentTime || '',
        affectedPerson: result.affectedPerson || prev.affectedPerson || '',
        siteLocation: result.siteLocation || prev.siteLocation || '',
        zone: result.zone || prev.zone || '',
      }));

      setAutoFillMsg(
        `✓ AI Incident complete: Classification (${result.incidentClassification}), Injury (${result.natureOfInjury} - ${result.bodyPartAffected}). Please verify and complete manual fields.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to analyze incident evidence.');
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const handleBboPhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    if (!isValidBboImage(file)) {
      setErrorMsg('Unsupported image format. Please upload JPG, JPEG, or PNG images only.');
      return;
    }

    try {
      setIsAnalyzingImage(true);
      setErrorMsg(null);
      setAutoFillMsg('AI Vision analyzing safety photo for worker behaviors & hazards...');

      const result = await analyzeSafetyObservationImage(file);
      setBboAiAnalysis(result);
      setImagePreviewUrl(result.previewUrl);

      // Auto-generate Observation ID if not set
      const autoBboId =
        values.observationId && String(values.observationId).trim() !== ''
          ? String(values.observationId)
          : `BBO-2026-${String(Math.floor(100 + Math.random() * 900))}`;

      // Automatically fill the 5 required fields:
      // 1. Observation Type – Safe Act / At-Risk Behavior
      // 2. Behavior Category – PPE Usage / Housekeeping / Material Handling / Electrical Safety / Working at Height / Tool & Equipment Use
      // 3. Observation Description – Describe the worker's visible safety behavior.
      // 4. Immediate Action / Feedback Given – Suggest suitable feedback or corrective action.
      // 5. Follow-up Required – Yes / No
      // DO NOT GUESS Observation Date, Time, Site / Plant, Zone / Area, or Observer Name & Role!
      setValues((prev) => ({
        ...prev,
        document: file.name,
        photoUrl: result.previewUrl,
        observationId: prev.observationId && String(prev.observationId).trim() !== '' ? prev.observationId : autoBboId,
        observationType: result.observationType,
        behaviorCategory: result.behaviorCategory,
        observationDescription: result.observationDescription,
        immediateAction: result.immediateAction,
        followUpRequired: result.followUpRequired,
        targetClosureDate:
          result.followUpRequired === 'Yes'
            ? prev.targetClosureDate || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
            : '',
      }));

      setAutoFillMsg(
        `✓ AI Vision complete: 5 fields auto-filled (${result.observationType} | ${result.behaviorCategory}). Please verify below and enter Date, Time, Site, Area & Observer manually.`
      );
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to analyze safety image.');
    } finally {
      setIsAnalyzingImage(false);
    }
  };

  const targetSection = useMemo(() => {
    if (selectedSubModule) {
      const hasMatchingSection = config.fields.some((f) => f.section === selectedSubModule.section);
      if (hasMatchingSection) return selectedSubModule.section;
    }
    if (editingRecord?.subModuleCode) {
      const match = config.subModules.find((s) => s.code === editingRecord.subModuleCode);
      if (match) return match.section;
    }
    return config.sections[0];
  }, [selectedSubModule, editingRecord, config]);

  const isEmployeeWelfare =
    config.id === 'employeeWelfare';

  const isPoshComplaintRegistration =
    config.id === 'posh' &&
    (selectedSubModule?.code === 'POSH.C' ||
      editingRecord?.subModuleCode === 'POSH.C' ||
      targetSection === 'Complaint Registration');

  const isPoshComplaintTracking =
    config.id === 'posh' &&
    (selectedSubModule?.code === 'POSH.T' ||
      editingRecord?.subModuleCode === 'POSH.T' ||
      targetSection === 'Complaint Tracking');

  const isEmployeeDetails =
    config.id === 'employeeWelfare' &&
    (selectedSubModule?.code === 'EMP.D' ||
      editingRecord?.subModuleCode === 'EMP.D' ||
      targetSection === 'EMPLOYEE DETAILS');

  const isEmployeeDetailsForm = config.id === 'employeeDetails' || isEmployeeDetails;

  const isBboObservation =
    config.id === 'safety' &&
    (selectedSubModule?.code === 'SAF.B' ||
      editingRecord?.subModuleCode === 'SAF.B' ||
      targetSection === 'BBO');

  const isNearMissObservation =
    config.id === 'safety' &&
    (selectedSubModule?.code === 'SAF.N' ||
      editingRecord?.subModuleCode === 'SAF.N' ||
      targetSection === 'Near Miss');

  const isIncidentObservation =
    config.id === 'safety' &&
    (selectedSubModule?.code === 'SAF.A' ||
      selectedSubModule?.code === 'SAF.I' ||
      editingRecord?.subModuleCode === 'SAF.A' ||
      editingRecord?.subModuleCode === 'SAF.I' ||
      targetSection === 'Incident Report');

  const activeSubMeta = useMemo(() => {
    return (
      selectedSubModule ||
      config.subModules.find((s) => s.section === targetSection) ||
      config.subModules[0]
    );
  }, [selectedSubModule, config.subModules, targetSection]);

  const visibleFields = useMemo(() => {
    if (config.id === 'employeeWelfare') {
      // Employee Details form shows only master fields; welfare benefit form excludes them
      return isEmployeeDetails
        ? config.fields.filter((f) => f.section === 'EMPLOYEE DETAILS')
        : config.fields.filter((f) => f.section !== 'EMPLOYEE DETAILS');
    }
    if (config.subModules.length === 0) {
      return config.fields;
    }
    return config.fields.filter((f) => f.section === targetSection);
  }, [config.id, config.fields, targetSection, config.subModules, isEmployeeDetails]);

  const bboFieldSections = useMemo(() => {
    if (!isBboObservation) return null;
    const sections: Record<string, FieldDefinition[]> = {
      'GENERAL INFORMATION': [],
      'OBSERVATION DETAILS': [],
      'AI HSE INSPECTION ASSISTANT': [],
      'DESCRIPTION & EVIDENCE': [],
    };
    visibleFields.forEach((f) => {
      switch (f.key) {
        case 'observationId':
        case 'observationDate':
        case 'observationTime':
        case 'siteLocation':
        case 'workArea':
        case 'observerName':
          sections['GENERAL INFORMATION'].push(f);
          break;
        case 'observationType':
        case 'behaviorCategory':
          sections['OBSERVATION DETAILS'].push(f);
          break;
        case 'document':
          sections['AI HSE INSPECTION ASSISTANT'].push(f);
          break;
        case 'observationDescription':
        case 'immediateAction':
        case 'followUpRequired':
        case 'targetClosureDate':
          sections['DESCRIPTION & EVIDENCE'].push(f);
          break;
        default:
          sections['GENERAL INFORMATION'].push(f);
      }
    });
    return sections;
  }, [visibleFields, isBboObservation]);

  useEffect(() => {
    if (!isOpen) {
      setBboAiAnalysis(null);
      setNearMissAiAnalysis(null);
      setIncidentAiAnalysis(null);
      setImagePreviewUrl(null);
      setIsAnalyzingImage(false);
      return;
    }
    setIsSubmitting(false);

    if (editingRecord) {
      const prefilled: Record<string, string | number> = {};
      config.fields.forEach((f) => {
        prefilled[f.key] = editingRecord[f.key] ?? '';
      });
      if (config.id === 'employeeWelfare' && editingRecord.employeeName) {
        prefilled.employeeNameOrId = String(editingRecord.employeeName);
      }
      setSelectedWelfareEmployee(editingRecord.employeeId ? editingRecord : null);
      setValues(prefilled);
      setErrorMsg(null);
      setBboAiAnalysis(null);
      setNearMissAiAnalysis(null);
      setIncidentAiAnalysis(null);
      setImagePreviewUrl(typeof editingRecord.photoUrl === 'string' ? editingRecord.photoUrl : null);
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const initial: Record<string, string | number> = {};
    const BBO_MANUAL_KEYS = ['observationDate', 'observationTime', 'siteLocation', 'workArea', 'observerName'];
    const NM_MANUAL_KEYS = ['siteLocation', 'exactLocation', 'reportedBy', 'actionOwner', 'occurrenceDate', 'occurrenceTime'];
    const INC_MANUAL_KEYS = ['siteLocation', 'zone', 'affectedPerson', 'incidentDate', 'incidentTime'];

    visibleFields.forEach((f) => {
      // Do not guess required manual keys unless extracted!
      if (isBboObservation && BBO_MANUAL_KEYS.includes(f.key)) {
        initial[f.key] = '';
      } else if (isNearMissObservation && NM_MANUAL_KEYS.includes(f.key)) {
        initial[f.key] = '';
      } else if (isIncidentObservation && INC_MANUAL_KEYS.includes(f.key)) {
        initial[f.key] = '';
      } else if (f.type === 'date') {
        initial[f.key] = today;
      } else if (f.type === 'datetime-local') {
        initial[f.key] = nowLocal;
      } else if (f.type === 'time') {
        initial[f.key] = nowTime;
      } else if (f.type === 'select' && f.options && f.options.length > 0) {
        initial[f.key] = (isBboObservation || isNearMissObservation || isIncidentObservation) ? '' : f.options[0];
      } else {
        initial[f.key] = '';
      }
    });

    if (isBboObservation) {
      initial.observationId = `BBO-2026-${String(Math.floor(100 + Math.random() * 900))}`;
    } else if (isNearMissObservation) {
      initial.nearMissId = `NM-2026-${String(Math.floor(100 + Math.random() * 900))}`;
      initial.capaStatus = 'Open';
    } else if (isIncidentObservation) {
      initial.incidentId = `INC-2026-${String(Math.floor(100 + Math.random() * 900))}`;
      initial.investigationStatus = 'Reported';
      initial.lostDays = 0;
    }

    setValues(initial);
    setSelectedWelfareEmployee(null);
    setErrorMsg(null);
    setAutoFillMsg(null);
    setFileUploadInfo(null);
    setForceManualEntry(false);
    setBboAiAnalysis(null);
    setNearMissAiAnalysis(null);
    setIncidentAiAnalysis(null);
    setImagePreviewUrl(null);
  }, [isOpen, config.fields, visibleFields, editingRecord, isBboObservation, isNearMissObservation, isIncidentObservation]);

  const useSpecializedSocialUploader =
    isEmployeeWelfare ||
    isBboObservation ||
    isNearMissObservation ||
    isIncidentObservation;

  const sectionHasRemarks = useMemo(
    () => visibleFields.some((f) => f.type === 'textarea' && f.key.toLowerCase().includes('remark')),
    [visibleFields]
  );

  const hideManualFields =
    !useSpecializedSocialUploader &&
    !forceManualEntry &&
    Boolean(fileUploadInfo?.hasAllRequired);

  const autoValues = useMemo(
    () => config.computeAutoFields(values, { subCode: activeSubMeta?.code }),
    [config, values, activeSubMeta]
  );

  // Employee Details: next sequential read-only EMP-2026-XXXX ID,
  // derived from existing employee records (preserved when editing).
  const effectiveAutoValues = useMemo(() => {
    if (config.id === 'employeeDetails' && !editingRecord) {
      const taken = new Set(
        employeeRecords.map((r) => String(r.employeeId || '').trim()).filter(Boolean)
      );
      return { ...autoValues, employeeId: nextEmployeeBulkId(taken) };
    }
    if (config.id === 'employeeWelfare' && !isEmployeeDetails) {
      if (editingRecord) {
        return {
          ...autoValues,
          welfareRecordId: String(editingRecord.welfareRecordId || autoValues.welfareRecordId || ''),
        };
      }
      let max = 0;
      welfareRecords.forEach((r) => {
        const match = String(r.welfareRecordId || '').match(/^WEL-2026-(\d+)$/i);
        if (match) max = Math.max(max, parseInt(match[1], 10));
      });
      return { ...autoValues, welfareRecordId: `WEL-2026-${String(max + 1).padStart(4, '0')}` };
    }
    return autoValues;
  }, [autoValues, config.id, editingRecord, employeeRecords, welfareRecords, isEmployeeDetails]);

  // POSH Complaint Tracking: Fetch complaint IDs from registered complaints
  const complaintOptions = useMemo(() => {
    if (!isPoshComplaintTracking) return [];
    const poshComplaints = employeeRecords.filter(
      (rec) => rec.subModuleCode === 'POSH.C' && rec.complaintId
    );
    return poshComplaints.map((rec) => ({
      value: String(rec.complaintId),
      meta: `${rec.employeeName || rec.complainantName || 'Unknown'} • ${rec.incidentDate || ''}`,
    }));
  }, [employeeRecords, isPoshComplaintTracking]);

  if (!isOpen) return null;

  const handleFieldChange = (key: string, val: string) => {
    // Auto-flag Expired for Employee Welfare when Valid Till / Renewal Date is past due
    if (key === 'validTillDate' && isEmployeeWelfare) {
      const today = new Date().toISOString().slice(0, 10);
      const isPast = val && String(val) < today;
      setValues((prev) => ({
        ...prev,
        [key]: val,
        status: isPast ? 'Expired' : prev.status === 'Expired' ? 'Active' : prev.status || 'Active',
      }));
      if (errorMsg) setErrorMsg(null);
      return;
    }

    if (key === 'employeeNameOrId' && isEmployeeWelfare && !isEmployeeDetails) {
      setValues((prev) => ({ ...prev, [key]: val }));
      setSelectedWelfareEmployee(null);
      if (errorMsg) setErrorMsg(null);
      return;
    }

    // POSH Complaint Registration & Grievance Management: Auto-fetch employee details when Employee Name is selected
    if (
      key === 'employeeName' &&
      (isPoshComplaintRegistration ||
        selectedSubModule?.code === 'POSH.G' ||
        editingRecord?.subModuleCode === 'POSH.G' ||
        targetSection === 'Grievance Management')
    ) {
      const selectedEmployee = employeeRecords.find(
        (rec) => String(rec.fullName || rec.employeeName || '').trim() === val.trim()
      );
      if (selectedEmployee) {
        setValues((prev) => ({
          ...prev,
          [key]: val,
          employeeId: selectedEmployee.employeeId || '',
          department: selectedEmployee.department || '',
          designation: selectedEmployee.designation || '',
        }));
        if (errorMsg) setErrorMsg(null);
        return;
      }
    }

    setValues((prev) => ({ ...prev, [key]: val }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleFileChange = async (key: string, files: FileList | null) => {
    if (files && files.length > 0) {
      const file = files[0];
      const fileName = file.name;

      setValues((prev) => ({ ...prev, [key]: fileName }));
      esgApi.uploadFile(file, config.id).catch(() => undefined);

      if (!useSpecializedSocialUploader) {
        const parsed = await parseModuleFile(file, config, visibleFields, activeSubMeta?.code);
        setFileUploadInfo(parsed);
        setForceManualEntry(!parsed.hasAllRequired);
        setValues((prev) => ({
          ...prev,
          [key]: fileName,
          ...parsed.extracted,
        }));
        setErrorMsg(null);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const missing = visibleFields.filter(
      (f) =>
        (f.required || (f.requiredWhen && f.requiredWhen(values))) &&
        (values[f.key] === undefined ||
          values[f.key] === null ||
          String(values[f.key]).trim() === '')
    );

    if (missing.length > 0) {
      setErrorMsg(`Please fill required fields: ${missing.map((m) => m.label).join(', ')}`);
      return;
    }

    const badEmail = visibleFields.find(
      (f) =>
        f.type === 'email' &&
        String(values[f.key] || '').trim() !== '' &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values[f.key]).trim())
    );
    if (badEmail) {
      setErrorMsg(`Please enter a valid ${badEmail.label} (e.g., name@company.com).`);
      return;
    }

    const merged: Record<string, string | number | undefined> = { ...values };
    visibleFields.forEach((f) => {
      if (f.type === 'number' && merged[f.key] !== '' && merged[f.key] !== undefined) {
        const parsed = Number(merged[f.key]);
        if (Number.isFinite(parsed)) merged[f.key] = parsed;
      }
    });

    const now = new Date();
    const savedRecord: EsgRecord = {
      id: editingRecord ? editingRecord.id : `${config.id}-${Date.now()}`,
      createdAt: editingRecord ? editingRecord.createdAt : now.toISOString(),
      entryTime:
        editingRecord?.entryTime ||
        now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      subModuleCode: isBboObservation
        ? 'SAF.B'
        : isNearMissObservation
        ? 'SAF.N'
        : isIncidentObservation
        ? 'SAF.A'
        : activeSubMeta.code,
      photoUrl: imagePreviewUrl || (editingRecord?.photoUrl as string) || (merged.photoUrl as string) || undefined,
      ...merged,
      ...effectiveAutoValues,
    };

    if (isEmployeeDetailsForm) {
      delete savedRecord.remarks;
      delete savedRecord.email;
      delete savedRecord.employmentType;
      delete savedRecord.reportingManager;
      delete savedRecord.bloodGroup;
      delete savedRecord.emergencyContact;
      if (merged.fullName) {
        savedRecord.fullName = merged.fullName;
        savedRecord.employeeName = merged.fullName;
      }
      if (merged.sitePlant) savedRecord.workLocation = merged.sitePlant;
      if (merged.employmentStatus) savedRecord.status = merged.employmentStatus;
    }

    if (isEmployeeWelfare && !isEmployeeDetails) {
      delete savedRecord.remarks;
      delete savedRecord.department;
      const wanted = String(merged.employeeNameOrId || '').trim().toLowerCase();
      const matchedEmp =
        selectedWelfareEmployee ||
        employeeRecords.find((emp) => {
          const name = String(emp.fullName || emp.employeeName || '').trim().toLowerCase();
          const empId = String(emp.employeeId || '').trim().toLowerCase();
          const label = name && empId ? `${name} (${empId})` : name || empId;
          return label === wanted || name === wanted || empId === wanted;
        });
      if (matchedEmp) {
        const empName = String(matchedEmp.fullName || matchedEmp.employeeName || '').trim();
        savedRecord.employeeId = String(matchedEmp.employeeId || '');
        savedRecord.employeeName = empName;
        savedRecord.employeeNameOrId = empName;
      }
    }

    setIsSubmitting(true);
    window.setTimeout(() => {
      onSave(savedRecord, Boolean(editingRecord));
      onClose();
    }, 400);
  };

  const SubIcon = SUBMODULE_ICONS[activeSubMeta?.iconKey || ''] || Sparkles;

  const getBboFieldBadge = (fieldKey: string) => {
    if (isBboObservation) {
      const aiFields = ['observationType', 'behaviorCategory', 'observationDescription', 'immediateAction', 'followUpRequired'];
      const manualFields = ['observationDate', 'observationTime', 'siteLocation', 'workArea', 'observerName'];

      if (aiFields.includes(fieldKey)) {
        return (
          <span className="inline-flex items-center gap-1 rounded bg-sky-100 px-1.5 py-0.5 text-[12px] font-bold text-sky-800">
            <Sparkles className="h-2.5 w-2.5 text-[#EF4444]" /> AI-Filled (Verify)
          </span>
        );
      }
      if (manualFields.includes(fieldKey)) {
        return (
          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[12px] font-semibold text-amber-800">
            Manual Entry
          </span>
        );
      }
      if (fieldKey === 'observationId') {
        return (
          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[12px] font-semibold text-slate-700">
            Auto-Generated
          </span>
        );
      }
    }

    if (isNearMissObservation) {
      const aiFields = ['hazardCategory', 'potentialSeverity', 'nearMissDescription', 'capaAction', 'capaStatus', 'targetClosureDate'];
      const manualFields = ['reportedBy', 'actionOwner', 'siteLocation', 'exactLocation', 'occurrenceDate', 'occurrenceTime'];

      if (aiFields.includes(fieldKey)) {
        return (
          <span className="inline-flex items-center gap-1 rounded bg-[#E8F8EF] px-1.5 py-0.5 text-[12px] font-bold text-[#0A3C2D]">
            <Sparkles className="h-2.5 w-2.5 text-[#0A3C2D]" /> AI-Filled (Verify)
          </span>
        );
      }
      if (manualFields.includes(fieldKey)) {
        return (
          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[12px] font-semibold text-amber-800">
            Manual Entry
          </span>
        );
      }
      if (fieldKey === 'nearMissId') {
        return (
          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[12px] font-semibold text-slate-700">
            Auto-Generated
          </span>
        );
      }
    }

    if (isIncidentObservation) {
      const aiFields = ['incidentClassification', 'natureOfInjury', 'bodyPartAffected', 'lostDays', 'incidentDescription', 'rootCausePreventive', 'investigationStatus'];
      const manualFields = ['affectedPerson', 'siteLocation', 'zone', 'incidentDate', 'incidentTime'];

      if (aiFields.includes(fieldKey)) {
        return (
          <span className="inline-flex items-center gap-1 rounded bg-[#E8F8EF] px-1.5 py-0.5 text-[12px] font-bold text-[#0A3C2D]">
            <Sparkles className="h-2.5 w-2.5 text-[#0A3C2D]" /> AI-Filled (Verify)
          </span>
        );
      }
      if (manualFields.includes(fieldKey)) {
        return (
          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[12px] font-semibold text-amber-800">
            Manual Entry
          </span>
        );
      }
      if (fieldKey === 'incidentId') {
        return (
          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[12px] font-semibold text-slate-700">
            Auto-Generated
          </span>
        );
      }
    }

    return null;
  };

  const renderField = (field: FieldDefinition) => {
    const isManualInputField =
      field.type !== 'auto' &&
      field.type !== 'file' &&
      field.type !== 'image' &&
      !field.key.toLowerCase().includes('remark');

    if (hideManualFields && isManualInputField) {
      return null;
    }

    if (field.key === 'activityTitleOther' && String(values.activityTitle) !== 'Other') {
      return null;
    }

    const val = field.type === 'auto' ? effectiveAutoValues[field.key] ?? '—' : values[field.key] ?? '';

    if (field.type === 'auto') {
      const autoLabel =
        field.autoKind === 'generated'
          ? 'AUTO-ID'
          : field.autoKind === 'filled'
            ? 'AUTO-FILLED'
            : field.autoKind === 'date'
              ? 'AUTO-DATE'
              : field.autoKind === 'time'
                ? 'AUTO-TIME'
                : field.autoKind === 'status'
                  ? 'AUTO-STATUS'
                  : 'AUTO';
      return (
        <div key={field.key} className="rounded-xl bg-transparent">
          <div className="flex items-center justify-between gap-2 mb-2">
            <label className="text-[14px] font-semibold text-slate-700">{field.label}</label>
            <span className="inline-flex items-center gap-0.5 rounded bg-sky-600 px-1.5 py-0.5  text-[12px] font-bold text-white">
              <Sparkles className="h-2.5 w-2.5" /> {autoLabel}
            </span>
          </div>
          <div className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm font-bold text-slate-700 flex items-center">
            {String(val)}
            {field.unit ? <span className="ml-1 text-[14px] text-slate-500">{field.unit}</span> : null}
          </div>
          {field.hint && <p className="mt-1 text-[13px] text-sky-700/80">{field.hint}</p>}
        </div>
      );
    }

    if (field.type === 'autocomplete') {
      const isWelfareEmployeeSearch =
        isEmployeeWelfare && !isEmployeeDetails && field.key === 'employeeNameOrId';
      const isPoshComplaintRefSearch = isPoshComplaintTracking && field.key === 'complaintRef';
      const baseSuggestions = field.getSuggestions ? field.getSuggestions(values) : field.options || [];
      const suggestions = isPoshComplaintRefSearch
        ? [...complaintOptions, ...baseSuggestions]
        : baseSuggestions;

      if (isWelfareEmployeeSearch) {
        return (
          <div key={field.key}>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-[14px] font-semibold text-slate-700">
                {field.label}
                {field.required && <span className="ml-0.5 text-[#EF4444]">*</span>}
              </label>
              {getBboFieldBadge(field.key)}
            </div>
            <EmployeeSearchInput
              value={String(val)}
              employees={employeeRecords}
              placeholder={field.placeholder}
              onTextChange={(next) => handleFieldChange(field.key, next)}
              onSelectEmployee={(emp) => setSelectedWelfareEmployee(emp)}
            />
            {field.hint && <p className="mt-1 text-[13px] text-slate-500">{field.hint}</p>}
          </div>
        );
      }

      return (
        <div key={field.key}>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-[14px] font-semibold text-slate-700">
              {field.label}
              {field.required && <span className="ml-0.5 text-[#EF4444]">*</span>}
            </label>
            {getBboFieldBadge(field.key)}
          </div>
          <SmartAutocomplete
            value={String(val)}
            suggestions={suggestions}
            placeholder={field.placeholder}
            minChars={field.minSearchChars}
            emptyMessage={
              isPoshComplaintRefSearch
                ? 'No registered complaints found. Register a complaint first.'
                : undefined
            }
            onChange={(next) => handleFieldChange(field.key, next)}
          />
          {field.hint && <p className="mt-1 text-[13px] text-slate-500">{field.hint}</p>}
        </div>
      );
    }

    if (field.type === 'multiautocomplete') {
      const suggestions = field.getSuggestions ? field.getSuggestions(values) : field.options || [];
      return (
        <div key={field.key} className="sm:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-[14px] font-semibold text-slate-700">
              {field.label}
              {field.required && <span className="ml-0.5 text-[#EF4444]">*</span>}
            </label>
            {getBboFieldBadge(field.key)}
          </div>
          <MultiAutocomplete
            value={String(val)}
            suggestions={suggestions}
            placeholder={field.placeholder}
            onChange={(next) => handleFieldChange(field.key, next)}
          />
        </div>
      );
    }

    if (field.type === 'textarea') {
      const isComplaintDescription = field.key === 'complaintDescription';
      const isRemarksField = field.key.toLowerCase().includes('remark');
      const textareaClassName = `w-full rounded-lg border border-[#CBD5E1] bg-white px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)] ${isComplaintDescription ? 'min-h-[138px]' : 'min-h-[100px]'}`;
      return (
        <div key={field.key} className="sm:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-[14px] font-semibold text-slate-700">
              {field.label}
              {field.required && <span className="ml-0.5 text-[#EF4444]">*</span>}
            </label>
            {getBboFieldBadge(field.key)}
          </div>
          {isRemarksField ? (
            <AiPolishTextarea
              rows={isComplaintDescription ? 4 : 2}
              value={String(val)}
              onChange={(v) => handleFieldChange(field.key, v)}
              placeholder={field.placeholder || 'Enter details...'}
              ariaLabel={field.label}
              className={textareaClassName}
            />
          ) : (
            <textarea
              rows={isComplaintDescription ? 4 : 2}
              value={String(val)}
              onChange={(e) => handleFieldChange(field.key, e.target.value)}
              placeholder={field.placeholder || 'Enter details...'}
              className={textareaClassName}
            />
          )}
          {field.hint && <p className="mt-1 text-[13px] text-slate-500">{field.hint}</p>}
        </div>
      );
    }

    if (field.type === 'file' || field.type === 'image') {
      const isImage = field.type === 'image';
      return (
        <div key={field.key}>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-[14px] font-semibold text-slate-700">
              {field.label}
            </label>
            {getBboFieldBadge(field.key)}
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-[#CBD5E1] bg-white px-3 py-2 text-xs text-slate-700 transition hover:bg-slate-50">
            <span className="flex items-center gap-1.5 truncate">
              {isImage ? (
                <ImageIcon className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              ) : (
                <Upload className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              )}
              <span className="truncate">
                {val ? String(val) : isImage ? 'Upload Photo / Image' : 'Upload Document'}
              </span>
            </span>
            {val && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#EF4444]" />}
            <input
              type="file"
              accept={isImage ? 'image/*' : '.pdf,.png,.jpg,.jpeg,.csv,.xlsx,.doc,.docx'}
              className="hidden"
              onChange={(e) => handleFileChange(field.key, e.target.files)}
            />
          </label>
        </div>
      );
    }

    if (field.type === 'select') {
      return (
        <div key={field.key}>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-[14px] font-semibold text-slate-700">
              {field.label}
              {field.required && <span className="ml-0.5 text-[#EF4444]">*</span>}
            </label>
            {getBboFieldBadge(field.key)}
          </div>
          <AnimatedSelect
            value={String(val)}
            onChange={(next) => handleFieldChange(field.key, next)}
            options={
              field.key === 'sitePlant' && siteOptions && siteOptions.length > 0
                ? siteOptions
                : field.options || []
            }
            placeholder={field.placeholder || 'Select...'}
            className="flex h-[42px] w-full items-center rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
          />
        </div>
      );
    }

    if (field.type === 'datetime-local') {
      return (
        <div key={field.key}>
          <div className="mb-2 flex items-center justify-between">
            <label className="flex items-center text-[14px] font-semibold text-slate-700">
              <span>
                {field.label}
                {field.required && <span className="ml-0.5 text-[#EF4444]">*</span>}
              </span>
              {field.unit && (
                <span className="ml-1  text-[13px] text-slate-500">{field.unit}</span>
              )}
            </label>
            {getBboFieldBadge(field.key)}
          </div>
          <DateTimePickerField
            value={String(val)}
            onChange={(next) => handleFieldChange(field.key, next)}
            placeholder={field.placeholder}
          />
        </div>
      );
    }

    return (
      <div key={field.key}>
        <div className="mb-2 flex items-center justify-between">
          <label className="flex items-center text-[14px] font-semibold text-slate-700">
            <span>
              {field.label}
              {field.required && <span className="ml-0.5 text-[#EF4444]">*</span>}
            </span>
            {field.unit && (
              <span className="ml-1  text-[13px] text-slate-500">{field.unit}</span>
            )}
          </label>
          {getBboFieldBadge(field.key)}
        </div>
        <input
          type={
            field.type === 'number'
              ? 'number'
              : field.type === 'date'
                ? 'date'
                : field.type === 'time'
                  ? 'time'
                  : field.type === 'email'
                    ? 'email'
                    : 'text'
          }
          step={field.step || 'any'}
          value={String(val)}
          onChange={(e) => handleFieldChange(field.key, e.target.value)}
          placeholder={field.placeholder || ''}
          className="h-[42px] w-full rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
        />
        {field.hint && <p className="mt-1 text-[13px] text-slate-500">{field.hint}</p>}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(255, 255, 255, 0.15)', backdropFilter: 'blur(3px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="animate-fade-slide-up relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden bg-white"
        style={{
          border: '1px solid #CBD5E1',
          borderRadius: 16,
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.18), 0 4px 16px rgba(15, 23, 42, 0.08)',
        }}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 bg-[#063626] px-6 py-4 text-white">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center text-white"
              style={{
                background: 'rgba(255, 255, 255, 0.14)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                borderRadius: 10,
              }}
            >
              <SubIcon className="h-5 w-5 text-white" />
            </span>
            <div className="min-w-0">
              <h2 id="modal-title" className="truncate text-[16.5px] font-bold leading-tight text-white">
                {editingRecord ? `Edit ${activeSubMeta.label}` : activeSubMeta.label}
              </h2>
              <p className="truncate text-[12px] text-[#CBD5E1]">{config.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-[rgba(255,255,255,0.12)] text-white transition hover:bg-[rgba(255,255,255,0.22)]"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto bg-white px-6 py-5">
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-lg  bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {autoFillMsg && (
              <div className="flex items-start justify-between gap-2 rounded-xl  bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 shadow-sm animate-fade-slide-up">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
                  <div>
                    <span className="font-bold text-emerald-800">Auto-Fill Activated! </span>
                    <span>{autoFillMsg}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAutoFillMsg(null)}
                  className="text-emerald-700 hover:text-emerald-900 font-bold"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {isEmployeeDetailsForm && !editingRecord && (
              <BulkEmployeeUpload
                existingRecords={employeeRecords}
                onImport={(records) => {
                  if (onBulkSave) {
                    onBulkSave(records);
                  } else {
                    records.forEach((record) => onSave(record, false));
                  }
                  onClose();
                }}
              />
            )}

            {isBboObservation && (
              <div className="rounded-xl  bg-gradient-to-br from-[#F0F7FF] via-sky-50/60 to-sky-100/70 p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-sky-900">
                      <Sparkles className="h-4 w-4 text-[#EF4444] animate-pulse" />
                      <span>AI HSE Inspection Assistant (BBO)</span>
                      <span className="rounded bg-sky-600 px-1.5 py-0.5 text-[12px] font-bold text-white uppercase tracking-wider">
                        AI-Powered
                      </span>
                    </div>
                    <p className="mt-1 text-[14px] text-slate-600 max-w-lg leading-relaxed">
                      Upload a safety observation photo (JPG, JPEG, PNG). AI analyzes worker actions and automatically auto-fills Observation Type, Behavior Category, Description, Immediate Action, and Follow-up requirement for user verification.
                    </p>
                  </div>

                  <label className="shrink-0 cursor-pointer rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-sky-700 flex items-center gap-2">
                    {isAnalyzingImage ? (
                      <>
                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        <span>Analyzing Image...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Safety Photo</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      className="hidden"
                      disabled={isAnalyzingImage}
                      onChange={(e) => handleBboPhotoUpload(e.target.files)}
                    />
                  </label>
                </div>

                {/* AI Verification Panel when photo is uploaded or analyzed */}
                {(imagePreviewUrl || values.photoUrl || bboAiAnalysis) && (
                  <div className="mt-3.5 rounded-lg  bg-white/95 p-3.5 shadow-sm">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start">
                      {/* Photo Thumbnail */}
                      {(imagePreviewUrl || values.photoUrl) && (
                        <div className="relative shrink-0">
                          <img
                            src={String(imagePreviewUrl || values.photoUrl)}
                            alt="BBO Observation Evidence"
                            className="h-28 w-28 rounded-lg object-cover  shadow-sm"
                          />
                          <span className="absolute bottom-1 left-1 right-1 rounded bg-black/70 px-1 py-0.5 text-center text-[12px] font-bold text-white truncate">
                            {String(values.document || 'Photo Attached')}
                          </span>
                        </div>
                      )}

                      {/* AI Analysis Breakdown & Values for Verification */}
                      <div className="flex-1 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-800 flex items-center gap-1.5">
                              <CheckCircle2 className="h-4 w-4 text-[#EF4444]" />
                              AI-Filled Values for Verification
                            </span>
                            <span className="rounded bg-sky-100 px-2 py-0.5 text-[13px] font-bold text-sky-800">
                              {bboAiAnalysis?.confidence || 88}% Confidence
                            </span>
                            {bboAiAnalysis?.riskLevel && (
                              <span
                                className={`rounded px-2 py-0.5 text-[13px] font-bold ${
                                  bboAiAnalysis.riskLevel === 'High'
                                    ? 'bg-rose-100 text-rose-800'
                                    : bboAiAnalysis.riskLevel === 'Medium'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-sky-100 text-sky-800'
                                }`}
                              >
                                Risk: {bboAiAnalysis.riskLevel}
                              </span>
                            )}
                            {bboAiAnalysis?.analysisEngine && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5  text-[12px] font-semibold text-slate-600">
                                {bboAiAnalysis.analysisEngine}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const nextType =
                                values.observationType === 'At-Risk Behavior'
                                  ? 'Safe Act'
                                  : 'At-Risk Behavior';
                              const nextFollowUp = nextType === 'At-Risk Behavior' ? 'Yes' : 'No';
                              setValues((prev) => ({
                                ...prev,
                                observationType: nextType,
                                followUpRequired: nextFollowUp,
                                targetClosureDate:
                                  nextFollowUp === 'Yes'
                                    ? prev.targetClosureDate ||
                                      new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)
                                    : '',
                              }));
                            }}
                            className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[13px] font-bold text-[#0A3C2D] transition hover:bg-emerald-100"
                          >
                            Switch to {values.observationType === 'At-Risk Behavior' ? 'Safe Act' : 'At-Risk'}
                          </button>
                        </div>

                        {bboAiAnalysis?.analysisSummary && (
                          <p className="rounded-md bg-[#ECFDF5] px-2.5 py-1.5 text-[14px] leading-relaxed text-[#0A3C2D]">
                            {bboAiAnalysis.analysisSummary}
                          </p>
                        )}

                        {/* Visual Signal Metrics */}
                        {bboAiAnalysis?.visualMetrics && (
                          <div className="grid grid-cols-2 gap-2 rounded-lg  bg-slate-50/70 p-2 sm:grid-cols-4">
                            {[
                              {
                                label: 'High-Vis PPE',
                                val: bboAiAnalysis.visualMetrics.highVisPct,
                                bar: 'bg-emerald-500',
                              },
                              {
                                label: 'Hazard Red',
                                val: bboAiAnalysis.visualMetrics.hazardRedPct,
                                bar: 'bg-rose-500',
                              },
                              {
                                label: 'Floor Variance',
                                val: bboAiAnalysis.visualMetrics.floorClutterPct,
                                bar: 'bg-amber-500',
                              },
                              {
                                label: 'Edge Structure',
                                val: bboAiAnalysis.visualMetrics.edgeDensityPct,
                                bar: 'bg-[#0A3C2D]',
                              },
                            ].map((sig) => (
                              <div key={sig.label}>
                                <div className="flex items-center justify-between text-[12px] font-semibold text-slate-600">
                                  <span>{sig.label}</span>
                                  <span className="">{sig.val}%</span>
                                </div>
                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${sig.bar}`}
                                    style={{ width: `${Math.min(100, Math.max(4, sig.val))}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Top Category Scores (clickable to switch category) */}
                        {bboAiAnalysis?.categoryScores && bboAiAnalysis.categoryScores.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[12px] font-bold uppercase tracking-wider text-slate-400">
                              Top Predictions:
                            </span>
                            {bboAiAnalysis.categoryScores.map((cs) => {
                              const active = values.behaviorCategory === cs.category;
                              return (
                                <button
                                  key={cs.category}
                                  type="button"
                                  onClick={() => handleFieldChange('behaviorCategory', cs.category)}
                                  className={`rounded-full border px-2 py-0.5 text-[13px] font-semibold transition ${
                                    active
                                      ? 'border-[#0A3C2D] bg-[#0A3C2D] text-white'
                                      : 'border-slate-200 bg-white text-slate-700 hover:border-[#0A3C2D]/40 hover:bg-[#ECFDF5]'
                                  }`}
                                >
                                  {cs.category} ({cs.score})
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Feature tags */}
                        {bboAiAnalysis?.detectedFeatures && bboAiAnalysis.detectedFeatures.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {bboAiAnalysis.detectedFeatures.map((tag, idx) => (
                              <span
                                key={idx}
                                className="rounded-full bg-slate-100  px-2 py-0.5 text-[13px] font-medium text-slate-700"
                              >
                                • {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* 5-Field Verification Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[14px]">
                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">1. Observation Type</span>
                            <span
                              className={`inline-block mt-0.5 font-bold px-2 py-0.5 rounded text-xs ${
                                values.observationType === 'At-Risk Behavior'
                                  ? 'bg-rose-100 text-rose-800 '
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {String(values.observationType || 'Safe Act')}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">2. Behavior Category</span>
                            <span className="font-semibold text-slate-900 block mt-0.5">
                              {String(values.behaviorCategory || 'PPE Usage')}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2 sm:col-span-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">3. Observation Description</span>
                            <p className="text-slate-700 mt-0.5 line-clamp-2">
                              {String(values.observationDescription || '—')}
                            </p>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">4. Immediate Action / Feedback</span>
                            <p className="text-slate-700 mt-0.5 line-clamp-2">
                              {String(values.immediateAction || '—')}
                            </p>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">5. Follow-up Required</span>
                            <span
                              className={`inline-block mt-0.5 font-bold px-2 py-0.5 rounded text-xs ${
                                values.followUpRequired === 'Yes'
                                  ? 'bg-amber-100 text-amber-800 '
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {String(values.followUpRequired || 'No')}
                            </span>
                          </div>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 text-[13px] text-amber-800 bg-amber-50  rounded px-2.5 py-1">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>
                            <strong>Manual Entry Fields:</strong> Observation Date, Time, Site / Plant, Zone / Area, and Observer Name &amp; Role are left blank as required. Please complete them manually in the form below.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {isNearMissObservation && (
              <div className="rounded-xl  bg-gradient-to-br from-amber-50/90 via-orange-50/60 to-yellow-50/70 p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-amber-950">
                      <Sparkles className="h-4 w-4 text-amber-600 animate-pulse" />
                      <span>AI Hazard Vision: Near Miss &amp; Unsafe Condition Analysis (SAF.N)</span>
                      <span className="rounded bg-amber-600 px-1.5 py-0.5 text-[12px] font-bold text-white uppercase tracking-wider">
                        AI-Powered
                      </span>
                    </div>
                    <p className="mt-1 text-[14px] text-slate-600 max-w-lg leading-relaxed">
                      Upload an unsafe condition or hazard photo (JPG, JPEG, PNG). AI automatically detects the Hazard Category, Potential Severity, generates an accurate Hazard Description and Root Cause / CAPA preventive actions.
                    </p>
                  </div>

                  <label className="shrink-0 cursor-pointer rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700 flex items-center gap-2">
                    {isAnalyzingImage ? (
                      <>
                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        <span>Analyzing Hazard...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Hazard Photo</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                      className="hidden"
                      disabled={isAnalyzingImage}
                      onChange={(e) => handleNearMissPhotoUpload(e.target.files)}
                    />
                  </label>
                </div>

                {/* AI Verification Panel for Near Miss */}
                {(imagePreviewUrl || values.photoUrl || nearMissAiAnalysis) && (
                  <div className="mt-3.5 rounded-lg  bg-white/95 p-3.5 shadow-sm">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start">
                      {/* Photo Thumbnail */}
                      {(imagePreviewUrl || values.photoUrl) && (
                        <div className="relative shrink-0">
                          <img
                            src={String(imagePreviewUrl || values.photoUrl)}
                            alt="Near Miss Hazard Evidence"
                            className="h-28 w-28 rounded-lg object-cover  shadow-sm"
                          />
                          <span className="absolute bottom-1 left-1 right-1 rounded bg-black/70 px-1 py-0.5 text-center text-[12px] font-bold text-white truncate">
                            {String(values.document || 'Hazard Photo')}
                          </span>
                        </div>
                      )}

                      {/* AI Analysis Breakdown & Values for Verification */}
                      <div className="flex-1 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800 flex items-center gap-1.5">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              AI Extracted Near Miss Values (Review &amp; Edit Below):
                            </span>
                            <span className="rounded bg-emerald-100 px-2 py-0.5 text-[13px] font-bold text-emerald-800">
                              {nearMissAiAnalysis?.confidence || 93}% AI Confidence
                            </span>
                          </div>
                          <span className="text-[13px] text-slate-500 italic">
                            * Auto-filled fields can be edited directly
                          </span>
                        </div>

                        {/* Feature tags */}
                        {nearMissAiAnalysis?.detectedFeatures && nearMissAiAnalysis.detectedFeatures.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {nearMissAiAnalysis.detectedFeatures.map((tag, idx) => (
                              <span
                                key={idx}
                                className="rounded-full bg-amber-50  px-2 py-0.5 text-[13px] font-medium text-amber-900"
                              >
                                ⚠ {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Verification Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[14px]">
                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">1. Near Miss ID</span>
                            <span className=" font-bold text-[#0A3C2D] block mt-0.5">
                              {String(values.nearMissId || 'NM-2026-###')}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">2. Hazard Category</span>
                            <span className="font-semibold text-slate-900 block mt-0.5">
                              {String(values.hazardCategory || '—')}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">3. Potential Severity</span>
                            <span
                              className={`inline-block mt-0.5 font-bold px-2 py-0.5 rounded text-xs ${
                                values.potentialSeverity === 'Critical'
                                  ? 'bg-rose-600 text-white'
                                  : values.potentialSeverity === 'High'
                                  ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                  : 'bg-amber-100 text-amber-800 '
                              }`}
                            >
                              {String(values.potentialSeverity || 'Medium')}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">4. CAPA Status &amp; Target</span>
                            <span className="font-semibold text-slate-800 block mt-0.5">
                              {String(values.capaStatus || 'Open')} • Target: {String(values.targetClosureDate || '—')}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2 sm:col-span-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">5. Near Miss Description</span>
                            <p className="text-slate-700 mt-0.5 line-clamp-2">
                              {String(values.nearMissDescription || '—')}
                            </p>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2 sm:col-span-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">6. Root Cause &amp; CAPA Plan</span>
                            <p className="text-slate-700 mt-0.5 line-clamp-2">
                              {String(values.capaAction || '—')}
                            </p>
                          </div>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 text-[13px] text-amber-800 bg-amber-50  rounded px-2.5 py-1">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>
                            <strong>Manual Entry Fields:</strong> Site / Plant, Exact Location, Reported By (Employee / Role), and Action Owner are required. Please complete them in the form fields below before saving.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {isIncidentObservation && (
              <div className="rounded-xl  bg-gradient-to-br from-rose-50/90 via-red-50/60 to-orange-50/70 p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-rose-950">
                      <Sparkles className="h-4 w-4 text-rose-600 animate-pulse" />
                      <span>AI Document &amp; Vision: Incident &amp; Injury Investigation (SAF.A)</span>
                      <span className="rounded bg-rose-600 px-1.5 py-0.5 text-[12px] font-bold text-white uppercase tracking-wider">
                        AI-Powered
                      </span>
                    </div>
                    <p className="mt-1 text-[14px] text-slate-600 max-w-lg leading-relaxed">
                      Upload an incident site photo, injury photo, first-aid report, or medical report (JPG, JPEG, PNG, PDF). AI identifies Incident Classification, Nature of Injury, Body Part Affected, and suggests Root Cause &amp; Preventive Action.
                    </p>
                  </div>

                  <label className="shrink-0 cursor-pointer rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700 flex items-center gap-2">
                    {isAnalyzingImage ? (
                      <>
                        <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        <span>Analyzing Evidence...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Evidence / Report</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,image/jpeg,image/png,application/pdf"
                      className="hidden"
                      disabled={isAnalyzingImage}
                      onChange={(e) => handleIncidentEvidenceUpload(e.target.files)}
                    />
                  </label>
                </div>

                {/* AI Verification Panel for Incident & Injury */}
                {(imagePreviewUrl || values.photoUrl || incidentAiAnalysis) && (
                  <div className="mt-3.5 rounded-lg  bg-white/95 p-3.5 shadow-sm">
                    <div className="flex flex-col gap-3 md:flex-row md:items-start">
                      {/* Evidence Preview / PDF Icon */}
                      {(imagePreviewUrl || values.photoUrl) && (
                        <div className="relative shrink-0">
                          {String(values.document || '').toLowerCase().endsWith('.pdf') ? (
                            <div className="flex h-28 w-28 flex-col items-center justify-center rounded-lg  bg-rose-50 text-rose-700 shadow-sm p-2 text-center">
                              <span className=" text-xs font-bold uppercase tracking-wider">PDF DOC</span>
                              <span className="mt-1 text-[13px] line-clamp-2">{String(values.document)}</span>
                            </div>
                          ) : (
                            <img
                              src={String(imagePreviewUrl || values.photoUrl)}
                              alt="Incident Evidence"
                              className="h-28 w-28 rounded-lg object-cover  shadow-sm"
                            />
                          )}
                          <span className="absolute bottom-1 left-1 right-1 rounded bg-black/70 px-1 py-0.5 text-center text-[12px] font-bold text-white truncate">
                            {String(values.document || 'Evidence Attached')}
                          </span>
                        </div>
                      )}

                      {/* AI Analysis Breakdown & Values for Verification */}
                      <div className="flex-1 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800 flex items-center gap-1.5">
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                              AI Extracted Incident Values (Review &amp; Edit Below):
                            </span>
                            <span className="rounded bg-emerald-100 px-2 py-0.5 text-[13px] font-bold text-emerald-800">
                              {incidentAiAnalysis?.confidence || 92}% AI Confidence
                            </span>
                          </div>
                          <span className="text-[13px] text-slate-500 italic">
                            * Confirm medical findings before submission
                          </span>
                        </div>

                        {/* Feature tags */}
                        {incidentAiAnalysis?.detectedFeatures && incidentAiAnalysis.detectedFeatures.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {incidentAiAnalysis.detectedFeatures.map((tag, idx) => (
                              <span
                                key={idx}
                                className="rounded-full bg-rose-50  px-2 py-0.5 text-[13px] font-medium text-rose-900"
                              >
                                • {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Verification Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[14px]">
                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">1. Incident ID</span>
                            <span className=" font-bold text-rose-900 block mt-0.5">
                              {String(values.incidentId || 'INC-2026-###')}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">2. Incident Classification</span>
                            <span
                              className={`inline-block mt-0.5 font-bold px-2 py-0.5 rounded text-xs ${
                                String(values.incidentClassification || '').includes('LTI') || String(values.incidentClassification || '').includes('Fatality')
                                  ? 'bg-rose-600 text-white'
                                  : String(values.incidentClassification || '').includes('MTC')
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : 'bg-[#E8F8EF] text-[#0A3C2D] border border-emerald-200'
                              }`}
                            >
                              {String(values.incidentClassification || 'First Aid Case (FAC)')}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">3. Nature of Injury</span>
                            <span className="font-semibold text-slate-900 block mt-0.5">
                              {String(values.natureOfInjury || '—')}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">4. Body Part &amp; Lost Workdays</span>
                            <span className="font-semibold text-slate-900 block mt-0.5">
                              {String(values.bodyPartAffected || '—')} • Lost Days: {String(values.lostDays || 0)}
                            </span>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2 sm:col-span-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">5. Incident Description &amp; Immediate Aid</span>
                            <p className="text-slate-700 mt-0.5 line-clamp-2">
                              {String(values.incidentDescription || '—')}
                            </p>
                          </div>

                          <div className="rounded  bg-slate-50/70 p-2 sm:col-span-2">
                            <span className="text-[13px] uppercase font-bold text-slate-500 block">6. Root Cause &amp; Preventive Action</span>
                            <p className="text-slate-700 mt-0.5 line-clamp-2">
                              {String(values.rootCausePreventive || '—')}
                            </p>
                          </div>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5 text-[13px] text-amber-800 bg-amber-50  rounded px-2.5 py-1">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          <span>
                            <strong>Manual Entry Fields:</strong> Affected Person Name &amp; Worker ID, Site / Plant, and Zone / Work Area must be confirmed manually. Never guess unconfirmed medical severity.
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* BBO Sectioned Form Rendering */}
            {isBboObservation && bboFieldSections && (
              <>
                <div className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
                  <div className="mb-4 flex items-center gap-2">
                    <span className="inline-block shrink-0 bg-[#063626]" style={{ width: 3, height: 14, borderRadius: 2 }} />
                    <ClipboardList className="h-3.5 w-3.5 text-[#063626]" />
                    <span className="text-[11px] font-bold uppercase text-[#063626]" style={{ letterSpacing: '0.05em' }}>GENERAL INFORMATION</span>
                  </div>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {bboFieldSections['GENERAL INFORMATION'].map(renderField)}
                  </div>
                </div>

                <div className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
                  <div className="mb-4 flex items-center gap-2">
                    <span className="inline-block shrink-0 bg-[#063626]" style={{ width: 3, height: 14, borderRadius: 2 }} />
                    <Eye className="h-3.5 w-3.5 text-[#063626]" />
                    <span className="text-[11px] font-bold uppercase text-[#063626]" style={{ letterSpacing: '0.05em' }}>OBSERVATION DETAILS</span>
                  </div>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {bboFieldSections['OBSERVATION DETAILS'].map(renderField)}
                  </div>
                </div>

                <div className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
                  <div className="mb-4 flex items-center gap-2">
                    <span className="inline-block shrink-0 bg-[#063626]" style={{ width: 3, height: 14, borderRadius: 2 }} />
                    <Brain className="h-3.5 w-3.5 text-[#063626]" />
                    <span className="text-[11px] font-bold uppercase text-[#063626]" style={{ letterSpacing: '0.05em' }}>AI HSE INSPECTION ASSISTANT</span>
                  </div>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {bboFieldSections['AI HSE INSPECTION ASSISTANT'].map(renderField)}
                  </div>
                </div>

                <div className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
                  <div className="mb-4 flex items-center gap-2">
                    <span className="inline-block shrink-0 bg-[#063626]" style={{ width: 3, height: 14, borderRadius: 2 }} />
                    <FileText className="h-3.5 w-3.5 text-[#063626]" />
                    <span className="text-[11px] font-bold uppercase text-[#063626]" style={{ letterSpacing: '0.05em' }}>DESCRIPTION &amp; EVIDENCE</span>
                  </div>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    {bboFieldSections['DESCRIPTION & EVIDENCE'].map(renderField)}
                  </div>
                </div>
              </>
            )}

            {/* Standard Form Rendering for non-BBO modules */}
            {!isBboObservation && (
              <div className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
                <div className="mb-4 flex items-center gap-2">
                  <span className="inline-block shrink-0 bg-[#063626]" style={{ width: 3, height: 14, borderRadius: 2 }} />
                  <SubIcon className="h-3.5 w-3.5 text-[#063626]" />
                  <span className="text-[11px] font-bold uppercase text-[#063626]" style={{ letterSpacing: '0.05em' }}>{targetSection}</span>
                </div>
                <div className={`grid grid-cols-1 sm:grid-cols-2 ${isEmployeeWelfare && !isEmployeeDetails ? 'gap-x-6 gap-y-5' : 'gap-5'}`}>
                  {visibleFields
                    .filter(
                      (f) =>
                        !((isNearMissObservation || isIncidentObservation) && f.key === 'document')
                    )
                    .map(renderField)}
                </div>
              </div>
            )}

            {/* Universal Data Entry Remarks Section for Every Module Sub-Topic */}
            {!sectionHasRemarks && !isEmployeeDetailsForm && !isEmployeeWelfare && (
              <div className="rounded-xl border border-[#D5E5DC] bg-[#F3F8F5] px-5 py-4">
                <label className="mb-2 block text-[12px] font-semibold text-[#334155]">
                  Data Entry Remarks (Optional)
                </label>
                <AiPolishTextarea
                  rows={3}
                  value={String(values.remarks ?? '')}
                  onChange={(v) => handleFieldChange('remarks', v)}
                  placeholder={`Add remarks or verification notes for ${activeSubMeta.label}...`}
                  ariaLabel="Data Entry Remarks (Optional)"
                  className="w-full min-h-[138px] rounded-lg border border-[#CBD5E1] bg-white px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-[#063626] focus:shadow-[0_0_0_3px_rgba(6,54,38,0.12)]"
                />
              </div>
            )}
          </div>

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
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isSubmitting ? 'Saving...' : editingRecord ? 'Update' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
