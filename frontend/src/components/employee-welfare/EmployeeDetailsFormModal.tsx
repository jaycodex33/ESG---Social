import React, { useEffect, useMemo, useState } from 'react';
import { BriefcaseBusiness } from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import { MODULE_CONFIGS } from '../../shared/config/modulesRegistry';
import { nextEmployeeBulkId } from './employeeBulkImport';
import { BulkEmployeeUpload } from './BulkEmployeeUpload';
import {
  FieldControl,
  FormFieldShell,
  SpaciousFormModal,
} from '../../shared/components/modals/SpaciousFormModal';

export type EmployeeDetailsFormMode = 'create' | 'edit' | 'view';

interface EmployeeDetailsFormModalProps {
  isOpen: boolean;
  mode: EmployeeDetailsFormMode;
  record: EsgRecord | null;
  existingRecords: EsgRecord[];
  onClose: () => void;
  onSave: (record: EsgRecord, isEdit: boolean) => void;
  onImportMany?: (records: EsgRecord[]) => void;
}

const takenEmployeeIds = (records: EsgRecord[]): Set<string> =>
  new Set(records.map((r) => String(r.employeeId || '').trim()).filter(Boolean));

const todayIso = () => new Date().toISOString().slice(0, 10);

const emptyValues = (): Record<string, string> => ({
  employeeId: '',
  fullName: '',
  gender: '',
  phone: '',
  department: '',
  designation: '',
  sitePlant: '',
  dateOfJoining: todayIso(),
  employmentStatus: 'Active',
});

const isAutoIdField = (key: string) => key === 'employeeId';

export const EmployeeDetailsFormModal: React.FC<EmployeeDetailsFormModalProps> = ({
  isOpen,
  mode,
  record,
  existingRecords,
  onClose,
  onSave,
  onImportMany,
}) => {
  const config = MODULE_CONFIGS.employeeDetails;
  const [values, setValues] = useState<Record<string, string>>(emptyValues);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsSubmitting(false);
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(false);

    if (record) {
      const prefilled = emptyValues();
      Object.keys(prefilled).forEach((key) => {
        const raw = record[key];
        prefilled[key] = raw === undefined || raw === null ? prefilled[key] : String(raw);
      });
      // Preserve existing Employee ID across Edit / View
      if (!prefilled.employeeId) {
        prefilled.employeeId = nextEmployeeBulkId(takenEmployeeIds(existingRecords));
      }
      setValues(prefilled);
      return;
    }

    // Fresh create: seed an auto id so the pill always shows a value
    const generated = nextEmployeeBulkId(takenEmployeeIds(existingRecords));
    setValues({ ...emptyValues(), employeeId: generated });
  }, [isOpen, record]);

  // Make sure a create-mode id never collides with an existing employee
  const uniqueAutoId = useMemo(() => {
    if (mode !== 'create') return values.employeeId;
    const taken = takenEmployeeIds(existingRecords);
    return values.employeeId && !taken.has(values.employeeId)
      ? values.employeeId
      : nextEmployeeBulkId(taken);
  }, [mode, values.employeeId, existingRecords]);

  const isViewMode = mode === 'view';

  const setField = (key: string, next: string) => {
    setValues((prev) => ({ ...prev, [key]: next }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewMode || isSubmitting) return;

    const fields = config.fields;
    const missing = fields.filter(
      (f) =>
        f.required &&
        !isAutoIdField(f.key) &&
        String(values[f.key] ?? '').trim() === ''
    );
    if (missing.length > 0) {
      setErrorMsg(`Please fill required fields: ${missing.map((m) => m.label).join(', ')}`);
      return;
    }
    const now = new Date();
    const employeeId = mode === 'create' ? uniqueAutoId : values.employeeId;
    const saved: EsgRecord = {
      ...(record || {}),
      id: record ? record.id : `employeeDetails-${Date.now()}`,
      createdAt: record ? record.createdAt : now.toISOString(),
      entryTime: record?.entryTime || now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      subModuleCode: 'EMP.D',
      employeeId,
      fullName: values.fullName.trim(),
      employeeName: values.fullName.trim(),
      gender: values.gender,
      phone: values.phone.trim(),
      department: values.department,
      designation: values.designation,
      sitePlant: values.sitePlant,
      workLocation: values.sitePlant,
      dateOfJoining: values.dateOfJoining,
      employmentStatus: values.employmentStatus,
      status: values.employmentStatus,
    };
    delete saved.remarks;
    delete saved.email;
    delete saved.employmentType;
    delete saved.reportingManager;
    delete saved.bloodGroup;
    delete saved.emergencyContact;

    setIsSubmitting(true);
    window.setTimeout(() => {
      onSave(saved, Boolean(record));
      onClose();
    }, 400);
  };

  const displayValue = (key: string): string | undefined =>
    isAutoIdField(key) ? uniqueAutoId : undefined;

  const title =
    mode === 'view'
      ? 'View Employee Details'
      : mode === 'edit'
        ? 'Edit Employee Details'
        : 'Add Employee Details';

  return (
    <SpaciousFormModal
      isOpen={isOpen}
      moduleName="Employee Details"
      sectionTitle="EMPLOYEE DETAILS"
      title={title}
      subtitle="Workforce master profile, job assignment & contact information"
      icon={BriefcaseBusiness}
      isEditing={mode === 'edit'}
      isViewMode={isViewMode}
      errorMsg={errorMsg}
      isSubmitting={isSubmitting}
      wide
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      {mode === 'create' && (
        <div className="mb-6">
          <BulkEmployeeUpload
            existingRecords={existingRecords}
            onImport={(records) => {
              if (onImportMany) {
                onImportMany(records);
              } else {
                records.forEach((record) => onSave(record, false));
              }
              onClose();
            }}
          />
        </div>
      )}
      <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
        {config.fields.map((field) => (
          <FormFieldShell key={field.key} field={field} isAutoId={isAutoIdField(field.key)}>
            <FieldControl
              field={field}
              value={values[field.key] ?? ''}
              displayValue={displayValue(field.key)}
              disabled={isViewMode || isAutoIdField(field.key)}
              onChange={(next) => setField(field.key, next)}
            />
          </FormFieldShell>
        ))}
      </div>
    </SpaciousFormModal>
  );
};

export default EmployeeDetailsFormModal;
