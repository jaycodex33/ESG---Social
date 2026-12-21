import * as XLSX from 'xlsx';
import { EsgRecord } from '../../shared/types/esg';
import { downloadStyledExcelReport } from '../../shared/utils/styledExcelExport';

export const EMPLOYEE_TEMPLATE_HEADERS = [
  'Employee ID',
  'Employee Name',
  'Gender',
  'Phone Number',
  'Department',
  'Site / Plant',
  'Date of Joining',
  'Employment Status',
] as const;

const EMPLOYEE_TEMPLATE_SAMPLE_ROWS = [
  [
    'EMP-2026-0001',
    'Priya Sharma',
    'Female',
    '+91 98765 43210',
    'Operations',
    'North Warehouse Site A',
    '2026-01-12',
    'Active',
  ],
  [
    'EMP-2026-0002',
    'Karthik Raja',
    'Male',
    '+91 99887 76655',
    'HSE & Safety',
    'Central Terminal Yard',
    '2026-03-04',
    'Active',
  ],
];

export interface EmployeeBulkParseResult {
  records: EsgRecord[];
  skipped: number;
}

type EmployeeFieldKey =
  | 'employeeId'
  | 'fullName'
  | 'gender'
  | 'phone'
  | 'department'
  | 'sitePlant'
  | 'dateOfJoining'
  | 'employmentStatus';

const normalizeHeader = (value: unknown): string =>
  String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const HEADER_ALIASES: Record<string, EmployeeFieldKey> = {
  employeeid: 'employeeId',
  empid: 'employeeId',
  id: 'employeeId',
  employeename: 'fullName',
  fullname: 'fullName',
  name: 'fullName',
  employee: 'fullName',
  gender: 'gender',
  sex: 'gender',
  phonenumber: 'phone',
  mobilenumber: 'phone',
  mobileno: 'phone',
  phone: 'phone',
  mobile: 'phone',
  contactnumber: 'phone',
  department: 'department',
  dept: 'department',
  siteplant: 'sitePlant',
  site: 'sitePlant',
  plant: 'sitePlant',
  worklocation: 'sitePlant',
  location: 'sitePlant',
  dateofjoining: 'dateOfJoining',
  joiningdate: 'dateOfJoining',
  doj: 'dateOfJoining',
  date: 'dateOfJoining',
  employmentstatus: 'employmentStatus',
  employeestatus: 'employmentStatus',
  status: 'employmentStatus',
};

const toIsoDate = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

const todayIso = (): string => toIsoDate(new Date());

export function normalizeJoiningDate(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : toIsoDate(value);
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return '';
    const date = new Date(Math.round((value - 25569) * 86400 * 1000));
    if (Number.isNaN(date.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
  }

  const raw = String(value).trim();
  if (!raw) return '';

  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const date = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return Number.isNaN(date.getTime()) ? '' : toIsoDate(date);
  }

  const dmyMatch = raw.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (dmyMatch) {
    const year = Number(dmyMatch[3]) < 100 ? 2000 + Number(dmyMatch[3]) : Number(dmyMatch[3]);
    const date = new Date(year, Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    return Number.isNaN(date.getTime()) ? '' : toIsoDate(date);
  }

  if (/^\d{4,6}$/.test(raw)) {
    return normalizeJoiningDate(Number(raw));
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? '' : toIsoDate(parsed);
}

export function normalizeEmploymentStatus(value: unknown): string {
  const key = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (!key) return 'Active';
  if (key === 'active' || key === 'working' || key === 'employed' || key === 'confirmed') return 'Active';
  if (key === 'onleave' || key === 'leave' || key === 'onabsence' || key === 'absence') return 'On Leave';
  if (key === 'inactive' || key === 'resigned' || key === 'relieved' || key === 'terminated' || key === 'suspended') {
    return 'Inactive';
  }
  if (key === 'probation' || key === 'probationary') return 'Probation';
  return 'Active';
}

export function normalizeGender(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const key = raw.toLowerCase().replace(/[^a-z]/g, '');
  if (key === 'male' || key === 'm') return 'Male';
  if (key === 'female' || key === 'f' || key === 'woman') return 'Female';
  if (key === 'other') return 'Other';
  if (key.startsWith('prefer')) return 'Prefer not to say';
  return raw;
}

const cellText = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return toIsoDate(value);
  if (typeof value === 'number') {
    return Number.isInteger(value) ? String(value) : String(value).trim();
  }
  return String(value).trim();
};

export function nextEmployeeBulkId(taken: Set<string>): string {
  let max = 0;
  taken.forEach((id) => {
    const match = String(id).match(/^EMP-2026-(\d+)$/i) || String(id).match(/^EMP-(\d+)$/i);
    if (match) max = Math.max(max, parseInt(match[1], 10));
  });
  let candidate = `EMP-2026-${String(max + 1).padStart(4, '0')}`;
  let guard = 0;
  while (taken.has(candidate) && guard < 10000) {
    max += 1;
    candidate = `EMP-2026-${String(max + 1).padStart(4, '0')}`;
    guard += 1;
  }
  return candidate;
}

export async function downloadEmployeeTemplate(): Promise<void> {
  await downloadStyledExcelReport({
    moduleName: 'Employee Details',
    sheetName: 'Employee Details Report',
    headers: [...EMPLOYEE_TEMPLATE_HEADERS],
    rows: EMPLOYEE_TEMPLATE_SAMPLE_ROWS,
    fileName: 'SUSTAIN_360_Employee_Details_Demo.xlsx',
  });
}

function parseCsvText(text: string): string[][] {
  const source = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (inQuotes) {
      if (ch === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export async function parseEmployeeFile(
  file: File,
  existingRecords: EsgRecord[]
): Promise<EmployeeBulkParseResult> {
  let rows: unknown[][];
  if (/\.csv$/i.test(file.name) || file.type === 'text/csv') {
    rows = parseCsvText(await file.text());
  } else {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    if (!workbook.SheetNames.length) {
      throw new Error('No worksheet found in the selected file.');
    }
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      raw: true,
    }) as unknown[][];
  }

  const headerRowIndex = rows.findIndex((row) =>
    (row || []).some((cell) => HEADER_ALIASES[normalizeHeader(cell)] === 'fullName')
  );
  if (headerRowIndex < 0) {
    throw new Error(
      'Could not find an "Employee Name" column. Please use the sample template headers.'
    );
  }

  const columnField = new Map<number, EmployeeFieldKey>();
  (rows[headerRowIndex] || []).forEach((cell, index) => {
    const field = HEADER_ALIASES[normalizeHeader(cell)];
    if (field && ![...columnField.values()].includes(field)) {
      columnField.set(index, field);
    }
  });

  const takenIds = new Set(
    (existingRecords || []).map((r) => String(r.employeeId || '').trim()).filter(Boolean)
  );
  const now = new Date();
  const records: EsgRecord[] = [];
  let skipped = 0;

  for (let rowIndex = headerRowIndex + 1; rowIndex < rows.length; rowIndex += 1) {
    const row = rows[rowIndex] || [];
    const raw: Partial<Record<EmployeeFieldKey, unknown>> = {};
    columnField.forEach((field, colIndex) => {
      raw[field] = row[colIndex];
    });

    const isBlankRow = [...columnField.values()].every((field) => cellText(raw[field]) === '');
    if (isBlankRow) continue;

    const fullName = cellText(raw.fullName);
    if (!fullName) {
      skipped += 1;
      continue;
    }

    const providedId = cellText(raw.employeeId);
    let employeeId = providedId;
    if (!employeeId || takenIds.has(employeeId)) {
      employeeId = nextEmployeeBulkId(takenIds);
    }
    takenIds.add(employeeId);

    const employmentStatus = normalizeEmploymentStatus(raw.employmentStatus);
    const sitePlant = cellText(raw.sitePlant);

    records.push({
      id: `employeeDetails-${Date.now()}-${rowIndex}`,
      createdAt: now.toISOString(),
      entryTime: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      subModuleCode: 'EMP.D',
      employeeId,
      fullName,
      employeeName: fullName,
      gender: normalizeGender(raw.gender),
      phone: cellText(raw.phone),
      department: cellText(raw.department),
      sitePlant,
      workLocation: sitePlant,
      dateOfJoining: normalizeJoiningDate(raw.dateOfJoining) || todayIso(),
      employmentStatus,
      status: employmentStatus,
    });
  }

  return { records, skipped };
}
