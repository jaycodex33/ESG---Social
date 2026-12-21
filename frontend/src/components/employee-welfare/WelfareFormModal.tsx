import React, { useEffect, useMemo, useState } from 'react';
import { HeartHandshake } from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';
import { MODULE_CONFIGS } from '../../shared/config/modulesRegistry';
import { EmployeeSearchInput } from './EmployeeSearchInput';
import {
  FieldControl,
  FormFieldShell,
  SpaciousFormModal,
} from '../../shared/components/modals/SpaciousFormModal';

export type WelfareFormMode = 'create' | 'edit' | 'view';

interface WelfareFormModalProps {
  isOpen: boolean;
  mode: WelfareFormMode;
  record: EsgRecord | null;
  employees: EsgRecord[];
  existingRecords: EsgRecord[];
  onClose: () => void;
  onSave: (record: EsgRecord, isEdit: boolean) => void;
}

const WEL_PREFIX = 'WEL-2026-';

const nextWelfareId = (records: EsgRecord[]): string => {
  let max = 0;
  records.forEach((r) => {
    const match = String(r.welfareRecordId || '').match(/^WEL-2026-(\d+)$/i);
    if (match) max = Math.max(max, parseInt(match[1], 10));
  });
  return `${WEL_PREFIX}${String(max + 1).padStart(4, '0')}`;
};

const todayIso = () => new Date().toISOString().slice(0, 10);
const plusOneYear = () => {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
};

const emptyValues = (): Record<string, string> => ({
  welfareRecordId: '',
  employeeNameOrId: '',
  welfareCategory: '',
  benefitType: '',
  policyNumber: '',
  amount: '',
  startDate: todayIso(),
  endDate: plusOneYear(),
  status: 'Active',
});

/** "Priya Sharma (EMP-2026-0001)" → employee record match. */
function resolveEmployee(
  value: string,
  employees: EsgRecord[]
): EsgRecord | undefined {
  const clean = value.trim();
  if (!clean) return undefined;
  return employees.find((emp) => {
    const name = String(emp.fullName || emp.employeeName || '').trim();
    const id = String(emp.employeeId || '').trim();
    const label = name && id ? `${name} (${id})` : name || id;
    return label.toLowerCase() === clean.toLowerCase() || id.toLowerCase() === clean.toLowerCase() || name.toLowerCase() === clean.toLowerCase();
  });
}

export const WelfareFormModal: React.FC<WelfareFormModalProps> = ({
  isOpen,
  mode,
  record,
  employees,
  existingRecords,
  onClose,
  onSave,
}) => {
  const config = MODULE_CONFIGS.employeeWelfare;
  const [values, setValues] = useState<Record<string, string>>(emptyValues);
  const [selectedEmployee, setSelectedEmployee] = useState<EsgRecord | null>(null);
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
        if (raw !== undefined && raw !== null) prefilled[key] = String(raw);
      });
      const recordName = String(record.employeeName || record.fullName || '').trim();
      if (recordName) prefilled.employeeNameOrId = recordName;
      setSelectedEmployee(record.employeeId ? record : null);
      setValues(prefilled);
      return;
    }

    setSelectedEmployee(null);
    setValues({ ...emptyValues(), welfareRecordId: nextWelfareId(existingRecords) });
  }, [isOpen, record, existingRecords]);

  const uniqueAutoId = useMemo(() => {
    if (mode !== 'create') return values.welfareRecordId;
    const taken = new Set(
      existingRecords.map((r) => String(r.welfareRecordId || '').trim()).filter(Boolean)
    );
    return values.welfareRecordId && !taken.has(values.welfareRecordId)
      ? values.welfareRecordId
      : nextWelfareId(existingRecords);
  }, [mode, values.welfareRecordId, existingRecords]);

  const isViewMode = mode === 'view';
  const isAutoIdField = (key: string) => key === 'welfareRecordId';

  const setField = (key: string, next: string) => {
    setValues((prev) => ({ ...prev, [key]: next }));
    if (errorMsg) setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isViewMode || isSubmitting) return;

    const missing = config.fields.filter(
      (f) => f.required && !isAutoIdField(f.key) && String(values[f.key] ?? '').trim() === ''
    );
    if (missing.length > 0) {
      setErrorMsg(`Please fill required fields: ${missing.map((m) => m.label).join(', ')}`);
      return;
    }
    const matched = selectedEmployee || resolveEmployee(values.employeeNameOrId, employees);
    if (values.employeeNameOrId.trim() && !matched) {
      setErrorMsg('Please select an employee from the Employee Details directory.');
      return;
    }

    const now = new Date();
    const amountValue = Number(values.amount);
    const saved: EsgRecord = {
      ...(record || {}),
      id: record ? record.id : `employeeWelfare-${Date.now()}`,
      createdAt: record ? record.createdAt : now.toISOString(),
      entryTime: record?.entryTime || now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      subModuleCode: 'WEL',
      welfareRecordId: mode === 'create' ? uniqueAutoId : values.welfareRecordId,
      employeeNameOrId: values.employeeNameOrId.trim(),
      employeeId: matched ? String(matched.employeeId || '') : String(record?.employeeId || ''),
      employeeName: matched
        ? String(matched.fullName || matched.employeeName || values.employeeNameOrId)
        : String(record?.employeeName || values.employeeNameOrId),
      welfareCategory: values.welfareCategory,
      benefitType: values.benefitType,
      policyNumber: values.policyNumber.trim(),
      amount: Number.isFinite(amountValue) ? amountValue : 0,
      startDate: values.startDate,
      endDate: values.endDate,
      status: values.status,
      benefitStatus: values.status,
    };
    delete saved.remarks;
    delete saved.department;

    setIsSubmitting(true);
    window.setTimeout(() => {
      onSave(saved, Boolean(record));
      onClose();
    }, 400);
  };

  const title =
    mode === 'view'
      ? 'View Welfare Benefit'
      : mode === 'edit'
        ? 'Edit Welfare Benefit'
        : 'Create Welfare Record';

  return (
    <SpaciousFormModal
      isOpen={isOpen}
      moduleName="Employee Welfare"
      sectionTitle="WELFARE BENEFITS"
      title={title}
      subtitle="Employee welfare benefit enrolment, policy coverage & validity"
      icon={HeartHandshake}
      isEditing={mode === 'edit'}
      isViewMode={isViewMode}
      errorMsg={errorMsg}
      isSubmitting={isSubmitting}
      wide
      widthClass="max-w-4xl"
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
        {config.fields.map((field) => {
          if (field.key === 'employeeNameOrId') {
            return (
              <FormFieldShell key={field.key} field={field}>
                <EmployeeSearchInput
                  value={values.employeeNameOrId}
                  employees={employees}
                  placeholder={field.placeholder}
                  disabled={isViewMode}
                  onTextChange={(next) => {
                    setValues((prev) => ({ ...prev, employeeNameOrId: next }));
                    setSelectedEmployee(null);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  onSelectEmployee={(emp) => setSelectedEmployee(emp)}
                />
                {field.hint && <p className="mt-1.5 text-[12px] text-slate-500">{field.hint}</p>}
              </FormFieldShell>
            );
          }
          return (
            <FormFieldShell key={field.key} field={field} isAutoId={isAutoIdField(field.key)}>
              <FieldControl
                field={field}
                value={values[field.key] ?? ''}
                displayValue={isAutoIdField(field.key) ? uniqueAutoId : undefined}
                disabled={isViewMode || isAutoIdField(field.key)}
                onChange={(next) => setField(field.key, next)}
              />
            </FormFieldShell>
          );
        })}
      </div>
    </SpaciousFormModal>
  );
};

export default WelfareFormModal;
