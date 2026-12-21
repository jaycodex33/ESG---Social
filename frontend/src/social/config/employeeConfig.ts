import { ModuleConfig } from '../../shared/types/esg';
import { COMMON_SUGGESTIONS } from './helpers';

const AUTO_ID_FIELDS = new Set(['employeeId', 'welfareRecordId']);

/** Existing generated id for a field (prefers the dedicated auto-id field). */
const existingAutoId = (values: Record<string, string | number>, key: string): string => {
  const current = values[key];
  if (current !== undefined && String(current).trim() !== '') return String(current);
  const keys = Object.keys(values).filter((k) => AUTO_ID_FIELDS.has(k));
  for (const k of keys) {
    const v = values[k];
    if (v !== undefined && String(v).trim() !== '') return String(v);
  }
  return '';
};

/**
 * Employee Details — standalone Main Module.
 * Master workforce directory with the core employee fields. Employee ID is
 * a read-only auto-generated EMP-2026-XXXX code; the Add form computes the
 * next number from existing records, this fallback keeps the first ID sane.
 */
export const employeeDetailsConfig: ModuleConfig = {
  id: 'employeeDetails',
  pillar: 'social',
  name: 'Employee Details',
  shortName: 'Employees',
  subtitle: 'Workforce Master Directory — Employee Profiles, Departments & Employment Status',
  badgeLabel: 'EMPLOYEES',
  subModules: [],
  sections: ['EMPLOYEE DETAILS'],
  fields: [
    {
      key: 'employeeId',
      label: 'Employee ID',
      type: 'auto',
      autoKind: 'generated',
      section: 'EMPLOYEE DETAILS',
      placeholder: 'EMP-2026-0001',
      hint: 'Auto-generated EMP-2026-XXXX ID',
    },
    {
      key: 'fullName',
      label: 'Employee Name',
      type: 'text',
      section: 'EMPLOYEE DETAILS',
      placeholder: 'e.g., Priya Sharma',
      required: true,
      hint: 'Full name of the employee',
    },
    {
      key: 'gender',
      label: 'Gender',
      type: 'select',
      section: 'EMPLOYEE DETAILS',
      options: ['Male', 'Female', 'Other', 'Prefer not to say'],
      required: true,
    },
    {
      key: 'phone',
      label: 'Phone Number',
      type: 'text',
      section: 'EMPLOYEE DETAILS',
      placeholder: 'e.g., +91 98765 43210',
    },
    {
      key: 'department',
      label: 'Department',
      type: 'select',
      section: 'EMPLOYEE DETAILS',
      required: true,
      options: [
        'Operations',
        'HSE & Safety',
        'Production',
        'HR & Admin',
        'Quality',
        'Maintenance',
        'IT & Systems',
      ],
    },
    {
      key: 'designation',
      label: 'Designation',
      type: 'select',
      section: 'EMPLOYEE DETAILS',
      options: [
        'Manager',
        'Team Lead',
        'Warehouse Supervisor',
        'Safety Officer',
        'Quality Inspector',
        'Maintenance Technician',
        'Production Operator',
        'HR Executive',
        'IT Support Engineer',
        'Operations Staff',
      ],
    },
    {
      key: 'sitePlant',
      label: 'Site / Plant',
      type: 'select',
      section: 'EMPLOYEE DETAILS',
      // Base options; the form overrides these with the Dashboard-synced
      // site list derived from records (see siteOptions in App/AddDataModal).
      options: COMMON_SUGGESTIONS.sites,
    },
    {
      key: 'dateOfJoining',
      label: 'Date of Joining',
      type: 'date',
      section: 'EMPLOYEE DETAILS',
    },
    {
      key: 'employmentStatus',
      label: 'Employment Status',
      type: 'select',
      section: 'EMPLOYEE DETAILS',
      options: ['Active', 'Probation', 'On Leave', 'Inactive'],
      defaultValue: 'Active',
      required: true,
    },
  ],
  computeAutoFields: (values) => ({
    employeeId: existingAutoId(values, 'employeeId') || 'EMP-2026-0001',
  }),
};

/** Welfare Benefits / welfare programme records (standalone Employee Welfare Main Module). */
export const employeeWelfareConfig: ModuleConfig = {
  id: 'employeeWelfare',
  pillar: 'social',
  name: 'Employee Welfare',
  shortName: 'Welfare',
  subtitle: 'Employee Welfare Benefits, Statutory Benefits & Facilities Management',
  badgeLabel: 'WELFARE',
  subModules: [],
  sections: ['WELFARE DETAILS', 'BENEFIT INFORMATION'],
  fields: [
    // A. WELFARE DETAILS
    {
      key: 'employeeNameOrId',
      label: 'Select Employee',
      type: 'autocomplete',
      section: 'WELFARE DETAILS',
      options: COMMON_SUGGESTIONS.employees,
      placeholder: 'Search by employee name or ID...',
      required: true,
      hint: 'Select from Employee Details directory',
    },
    {
      key: 'welfareCategory',
      label: 'Welfare / Benefit Category',
      type: 'select',
      section: 'WELFARE DETAILS',
      options: [
        'Health Insurance',
        'Provident Fund (PF)',
        'ESIC',
        'Term Life / Accident Cover',
        'Maternity / Paternity Welfare',
        'Employee Wellness & Wellbeing',
        'Canteen & Transport Facility',
      ],
      required: true,
    },
    {
      key: 'benefitType',
      label: 'Benefit Type',
      type: 'select',
      section: 'WELFARE DETAILS',
      options: [
        'Group Medical Cover',
        'Employer Contribution',
        'Statutory Social Security',
        'Insurance Cover',
        'Maternity Benefit',
        'Wellness Allowance',
        'Facility Provision',
        'Education Assistance',
      ],
      required: true,
    },
    {
      key: 'policyNumber',
      label: 'Policy / UAN / ESIC Number',
      type: 'text',
      section: 'WELFARE DETAILS',
      placeholder: 'Enter Policy / UAN / ESIC Number...',
      required: true,
    },

    // B. BENEFIT INFORMATION
    {
      key: 'amount',
      label: 'Amount',
      type: 'number',
      section: 'BENEFIT INFORMATION',
      step: '0.01',
      placeholder: 'e.g., 500000',
      unit: 'INR',
      required: true,
    },
    {
      key: 'startDate',
      label: 'Start Date',
      type: 'date',
      section: 'BENEFIT INFORMATION',
      required: true,
    },
    {
      key: 'endDate',
      label: 'End Date',
      type: 'date',
      section: 'BENEFIT INFORMATION',
      required: true,
    },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      section: 'BENEFIT INFORMATION',
      options: ['Active', 'Pending', 'Expired'],
      defaultValue: 'Active',
      required: true,
    },
  ],
  computeAutoFields: (values) => ({
    welfareRecordId: existingAutoId(values, 'welfareRecordId'),
  }),
};
