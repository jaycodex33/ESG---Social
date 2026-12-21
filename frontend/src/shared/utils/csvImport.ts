import { EsgRecord } from '../types/esg';

export function parseEmployeeCsv(csvText: string, filename: string): EsgRecord[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length < 2) return [];

  // Parse CSV row respecting double quotes
  const parseRow = (rowStr: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < rowStr.length; i++) {
      const char = rowStr[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const headers = parseRow(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findCol = (row: string[], candidates: string[], fallback = ''): string => {
    for (const cand of candidates) {
      const target = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
      const idx = headers.indexOf(target);
      if (idx !== -1 && row[idx] !== undefined && row[idx].trim() !== '') {
        return row[idx].trim().replace(/^"|"$/g, '');
      }
    }
    return fallback;
  };

  const records: EsgRecord[] = [];
  const now = new Date().toISOString();

  for (let i = 1; i < lines.length; i++) {
    const row = parseRow(lines[i]);
    if (row.length === 0 || (row.length === 1 && !row[0])) continue;

    const empId = findCol(row, ['employeeid', 'employeecode', 'empid', 'id', 'code'], `EMP-${1000 + i}`);
    const fullName = findCol(row, ['fullname', 'employeename', 'name', 'workername'], `Employee ${i}`);
    let gender = findCol(row, ['gender', 'sex'], 'Male');
    if (gender.toLowerCase().startsWith('f')) gender = 'Female';
    else if (gender.toLowerCase().startsWith('m')) gender = 'Male';
    else gender = 'Other';

    const dob = findCol(row, ['dateofbirth', 'dob', 'birthdate'], '1994-06-18');
    const dept = findCol(row, ['department', 'dept'], 'Warehouse Operations');
    const workLocation = findCol(row, ['worklocation', 'location', 'site', 'plant'], 'North Warehouse Site A');
    const doj = findCol(row, ['dateofjoining', 'doj', 'joiningdate'], now.slice(0, 10));
    const status = findCol(row, ['status'], 'Active');
    const phone = findCol(row, ['phone', 'phonenumber', 'mobile', 'contact'], '+91 98401 00000');

    records.push({
      id: `emp-${empId.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      subModuleCode: 'EMP.D',
      employeeId: empId,
      fullName,
      employeeName: fullName,
      gender,
      dateOfBirth: dob,
      department: dept,
      workLocation,
      dateOfJoining: doj,
      status,
      phone,
      document: filename,
      createdAt: now,
      entryTime: '09:00',
    });
  }

  return records;
}
