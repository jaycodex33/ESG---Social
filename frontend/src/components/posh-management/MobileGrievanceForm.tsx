import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, MessageSquare } from 'lucide-react';
import { EsgRecord } from '../../shared/types/esg';

interface MobileGrievanceFormProps {
  poshRecords: EsgRecord[];
  employeeRecords: EsgRecord[];
  onSubmitGrievance: (record: EsgRecord) => void;
}

const CATEGORIES = [
  'Workplace Behaviour',
  'Workload & Pressure',
  'Compensation & Benefits',
  'Leave & Attendance',
  'Manager Conduct',
  'Workplace Facilities',
  'Career Growth',
  'Other',
];
const ASSIGNEES = ['HR Manager', 'HR Executive', 'Grievance Officer', 'Department Head', 'Senior Management'];

const employeeNameOf = (emp: EsgRecord): string =>
  String(emp.fullName || emp.employeeName || '').trim();

export const MobileGrievanceForm: React.FC<MobileGrievanceFormProps> = ({
  poshRecords,
  employeeRecords,
  onSubmitGrievance,
}) => {
  const [employeeName, setEmployeeName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState('');
  const [remoteEmployeeRecords, setRemoteEmployeeRecords] = useState<EsgRecord[]>([]);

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

  const availableEmployees = useMemo(
    () => {
      const seen = new Set<string>();
      return [...employeeRecords, ...remoteEmployeeRecords].filter((employee) => {
        const name = employeeNameOf(employee);
        const id = String(employee.employeeId || '').trim();
        const key = `${name.toLowerCase()}|${id.toLowerCase()}`;
        if ((!name && !id) || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    },
    [employeeRecords, remoteEmployeeRecords]
  );

  const grievanceId = useMemo(() => {
    let max = 0;
    poshRecords.forEach((record) => {
      const id = String(record.grievanceId || '').match(/(\d+)$/)?.[1];
      if (id) max = Math.max(max, Number(id));
    });
    return `GRV-${String(max + 1).padStart(4, '0')}`;
  }, [poshRecords]);

  const selectEmployee = (name: string) => {
    setEmployeeName(name);
    const employee = availableEmployees.find(
      (record) => employeeNameOf(record).toLowerCase() === name.trim().toLowerCase()
    );
    if (employee) {
      setEmployeeId(String(employee.employeeId || '').trim());
      setDepartment(String(employee.department || '').trim());
      setDesignation(String(employee.designation || '').trim());
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const missing: string[] = [];
    if (!employeeName.trim()) missing.push('Employee Name');
    if (!category) missing.push('Category');
    if (!description.trim()) missing.push('Grievance Description');
    if (!priority) missing.push('Priority');
    if (!assignedTo) missing.push('Assigned To');
    if (!dueDate) missing.push('Due Date');
    if (missing.length) {
      setErrorMsg(`Please fill required fields: ${missing.join(', ')}`);
      return;
    }

    setIsSubmitting(true);
    const now = new Date();
    const record: EsgRecord = {
      id: `posh-grievance-${Date.now()}`,
      createdAt: now.toISOString(),
      subModuleCode: 'POSH.G',
      grievanceId,
      grievanceDate: now.toISOString().slice(0, 10),
      employeeName: employeeName.trim(),
      employeeId,
      department,
      designation,
      grievanceCategory: category,
      grievanceDescription: description.trim(),
      priority,
      assignedTo,
      grievanceStatus: 'Open',
      dueDate,
    };

    window.setTimeout(() => {
      onSubmitGrievance(record);
      void fetch('/api/grievance-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      }).catch(() => undefined);
      setSubmittedId(grievanceId);
      setIsSubmitting(false);
    }, 500);
  };

  const inputCls =
    'h-12 w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-[16px] text-slate-900 outline-none focus:border-[#063626] focus:ring-2 focus:ring-[#063626]/15';

  if (submittedId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7FA] p-5">
        <div className="w-full max-w-md rounded-[18px] border border-[#CBD5E1] bg-white p-7 text-center shadow-lg">
          <CheckCircle2 className="mx-auto h-14 w-14 text-[#0D9488]" />
          <h1 className="mt-4 text-xl font-bold text-[#0F172A]">Grievance Submitted</h1>
          <p className="mt-2 text-sm text-[#64748B]">Reference ID</p>
          <p className="mt-1 font-mono text-lg font-bold text-[#063626]">{submittedId}</p>
          <button
            type="button"
            onClick={() => {
              setSubmittedId('');
              setEmployeeName('');
              setEmployeeId('');
              setDepartment('');
              setDesignation('');
              setCategory('');
              setDescription('');
              setPriority('Medium');
              setAssignedTo('');
              setDueDate('');
              setErrorMsg('');
            }}
            className="mt-6 h-11 w-full rounded-xl bg-[#063626] text-sm font-bold text-white"
          >
            Submit Another Grievance
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-[#F4F7FA]">
      <header className="sticky top-0 z-40 flex items-center gap-3 bg-[#063626] px-5 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-white/10 text-white">
          <MessageSquare className="h-5 w-5" />
        </div>
        <div>
          <p className="text-[16px] font-bold leading-tight text-white">SUSTAIN 360</p>
          <p className="text-[12px] text-[#CBD5E1]">Employee Grievance Submission</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="mx-auto w-full max-w-xl space-y-4 p-4 pb-8">
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            {errorMsg}
          </div>
        )}

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-[#334155]">Employee Name *</span>
          <input
            list="grievance-employees"
            value={employeeName}
            onChange={(event) => selectEmployee(event.target.value)}
            className={inputCls}
            placeholder="Enter or select employee name"
          />
          <datalist id="grievance-employees">
            {availableEmployees.map((employee, index) => {
              const name = employeeNameOf(employee);
              return name ? <option key={`${name}-${index}`} value={name} /> : null;
            })}
          </datalist>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="mb-1.5 block text-[13px] font-semibold text-[#334155]">Employee ID</span>
            <input value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} className={inputCls} />
          </label>
          <label>
            <span className="mb-1.5 block text-[13px] font-semibold text-[#334155]">Department</span>
            <input value={department} onChange={(event) => setDepartment(event.target.value)} className={inputCls} />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-[#334155]">Designation</span>
          <input value={designation} onChange={(event) => setDesignation(event.target.value)} className={inputCls} />
        </label>

        <label className="relative block">
          <span className="mb-1.5 block text-[13px] font-semibold text-[#334155]">Grievance Category *</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)} className={`${inputCls} appearance-none pr-10`}>
            <option value="">Select category</option>
            {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute bottom-3.5 right-3 h-5 w-5 text-slate-500" />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-[#334155]">Grievance Description *</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="min-h-32 w-full resize-y rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-3 text-[16px] text-slate-900 outline-none focus:border-[#063626] focus:ring-2 focus:ring-[#063626]/15"
            placeholder="Describe the grievance in detail"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="relative">
            <span className="mb-1.5 block text-[13px] font-semibold text-[#334155]">Priority *</span>
            <select value={priority} onChange={(event) => setPriority(event.target.value)} className={`${inputCls} appearance-none pr-10`}>
              {['Low', 'Medium', 'High', 'Critical'].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute bottom-3.5 right-3 h-5 w-5 text-slate-500" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold text-[#334155]">Due Date *</span>
            <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={inputCls} />
          </label>
        </div>

        <label className="relative block">
          <span className="mb-1.5 block text-[13px] font-semibold text-[#334155]">Assigned To *</span>
          <select value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} className={`${inputCls} appearance-none pr-10`}>
            <option value="">Select assignee</option>
            {ASSIGNEES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute bottom-3.5 right-3 h-5 w-5 text-slate-500" />
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          className="h-12 w-full rounded-xl bg-[#063626] text-[15px] font-bold text-white disabled:opacity-60"
        >
          {isSubmitting ? 'Submitting…' : 'Submit Grievance'}
        </button>
      </form>
    </div>
  );
};
