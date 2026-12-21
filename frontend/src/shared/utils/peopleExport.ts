import { EsgRecord, ModuleConfig } from '../types/esg';
import { PdfAuthorInfo, PdfColumn, exportModulePdf } from './pdfExport';
import { CsvColumn, exportCustomCsv } from './csvExport';
import { COMMON_SUGGESTIONS } from '../../social/config/helpers';
import { exportToSustain360Excel } from './styledExcelExport';

/** Value shown in a table / export cell, matching the on-screen table columns. */
const cell = (value: unknown, fallback = '—'): string => {
  const str = String(value ?? '').trim();
  return str === '' ? fallback : str;
};

const shortDate = (value: unknown): string => {
  const raw = String(value ?? '').trim();
  if (!raw) return '—';
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return raw;
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export function buildEmployeeDetailColumns(
  _employees: EsgRecord[]
): { csv: CsvColumn[]; pdf: PdfColumn[] } {
  const rows = [
    {
      header: 'Employee ID',
      get: (r: EsgRecord) => cell(r.employeeId),
    },
    {
      header: 'Employee Name',
      get: (r: EsgRecord) => cell(r.fullName || r.employeeName),
    },
    {
      header: 'Gender',
      get: (r: EsgRecord) => cell(r.gender),
    },
    {
      header: 'Mobile Number',
      get: (r: EsgRecord) => cell(r.phone),
    },
    {
      header: 'Department',
      get: (r: EsgRecord) => cell(r.department),
    },
    {
      header: 'Site / Plant',
      get: (r: EsgRecord) => cell(r.sitePlant || r.workLocation || r.siteLocation),
    },
    {
      header: 'Date of Joining',
      get: (r: EsgRecord) => shortDate(r.dateOfJoining),
    },
    {
      header: 'Status',
      get: (r: EsgRecord) => cell(r.employmentStatus || r.status),
    },
  ];

  void _employees;
  return {
    csv: rows.map(({ header, get }) => ({ header, accessor: get })),
    pdf: rows.map(({ header, get }) => ({
      header,
      accessor: get,
      widthRatio:
        header === 'Employee Name' ? 1.4 : header === 'Department' ? 1.2 : 1,
    })),
  };
}

export function buildWelfareColumns(
  _records: EsgRecord[]
): { csv: CsvColumn[]; pdf: PdfColumn[] } {
  const rows = [
    { header: 'Welfare Record ID', get: (r: EsgRecord) => cell(r.welfareRecordId) },
    { header: 'Employee ID', get: (r: EsgRecord) => cell(r.employeeId) },
    { header: 'Employee Name', get: (r: EsgRecord) => cell(r.employeeName || r.fullName) },
    { header: 'Welfare Category', get: (r: EsgRecord) => cell(r.welfareCategory) },
    { header: 'Benefit Type', get: (r: EsgRecord) => cell(r.benefitType) },
    {
      header: 'Amount (INR)',
      get: (r: EsgRecord) => {
        const amount = Number(r.amount || r.coverageAmount || 0);
        return amount > 0 ? amount.toLocaleString('en-IN') : '—';
      },
    },
    { header: 'Start Date', get: (r: EsgRecord) => shortDate(r.startDate || r.enrollmentDate) },
    { header: 'End Date', get: (r: EsgRecord) => shortDate(r.endDate || r.validTillDate) },
    { header: 'Status', get: (r: EsgRecord) => cell(r.benefitStatus || r.status) },
  ];

  void _records;
  return {
    csv: rows.map(({ header, get }) => ({ header, accessor: get })),
    pdf: rows.map(({ header, get }) => ({
      header,
      accessor: get,
      widthRatio:
        header === 'Employee Name' || header === 'Welfare Category' ? 1.4 : header === 'Benefit Type' ? 1.3 : 1,
    })),
  };
}

export interface PeopleExportOptions {
  moduleId: 'employeeDetails' | 'employeeWelfare';
  config: ModuleConfig;
  records: EsgRecord[];
  author?: PdfAuthorInfo | null;
  fileNameBase: string;
}

export function exportPeopleCsv({ moduleId, records }: PeopleExportOptions): void {
  const { csv } =
    moduleId === 'employeeDetails' ? buildEmployeeDetailColumns(records) : buildWelfareColumns(records);
  exportCustomCsv(moduleId === 'employeeDetails' ? 'SUSTAIN_360_Employee_Details_Report' : 'SUSTAIN_360_Employee_Welfare_Report', csv, records);
}

const excelDate = (value: unknown): string => {
  const raw = String(value ?? '').trim();
  if (!raw) return '—';
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : raw;
};

export async function exportEmployeeDetailsExcel(records: EsgRecord[]): Promise<void> {
  const headers = [
    'Employee ID',
    'Employee Name',
    'Gender',
    'Phone Number',
    'Department',
    'Site / Plant',
    'Date of Joining',
    'Employment Status',
  ];
  const rows = records.map((r) => [
    cell(r.employeeId),
    cell(r.fullName || r.employeeName),
    cell(r.gender),
    cell(r.phone),
    cell(r.department),
    cell(r.sitePlant || r.workLocation || r.siteLocation),
    excelDate(r.dateOfJoining),
    cell(r.employmentStatus || r.status),
  ]);
  await exportToSustain360Excel('Employee Details', 'Employee_Details', headers, rows);
}

export async function exportEmployeeWelfareExcel(records: EsgRecord[]): Promise<void> {
  const headers = [
    'Welfare Record ID',
    'Employee ID',
    'Employee Name',
    'Welfare Category',
    'Benefit Type',
    'Amount (INR)',
    'Start Date',
    'End Date',
    'Status',
  ];
  const rows = records.map((r) => {
    const amount = Number(r.amount || r.coverageAmount || 0);
    return [
      cell(r.welfareRecordId),
      cell(r.employeeId),
      cell(r.employeeName || r.fullName),
      cell(r.welfareCategory),
      cell(r.benefitType),
      amount > 0 ? amount.toLocaleString('en-IN') : '—',
      excelDate(r.startDate || r.enrollmentDate),
      excelDate(r.endDate || r.validTillDate),
      cell(r.benefitStatus || r.status),
    ];
  });
  await exportToSustain360Excel('Employee Welfare', 'Employee_Welfare', headers, rows);
}

export function exportPeoplePdf(options: PeopleExportOptions): void {
  const { moduleId, config, records, author, fileNameBase } = options;
  const isDetails = moduleId === 'employeeDetails';
  const { pdf } = isDetails ? buildEmployeeDetailColumns(records) : buildWelfareColumns(records);

  exportModulePdf({
    fileName: fileNameBase,
    title: config.name,
    subtitle: config.subtitle,
    columns: pdf,
    records,
    filterInfo: `Records: ${records.length}`,
    moduleId: 'employeeDetails',
    pillar: 'social',
    author,
  });
}

/** Full dropdown option list for filters / forms. */
export const PEOPLE_DROPDOWN_OPTIONS = {
  departments: [
    'Operations',
    'HSE & Safety',
    'Production',
    'HR & Admin',
    'Quality',
    'Maintenance',
    'IT & Systems',
  ],
  sites: COMMON_SUGGESTIONS.sites,
  genders: ['Male', 'Female', 'Other', 'Prefer not to say'],
  employmentStatuses: ['Active', 'Probation', 'On Leave', 'Inactive'],
};
