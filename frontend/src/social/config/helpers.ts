export const num = (v: unknown): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string' && v.trim() !== '') {
    const parsed = Number(v);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

export const hasValue = (v: unknown): boolean =>
  v !== undefined && v !== null && String(v).trim() !== '';

export const todayIso = (): string => new Date().toISOString().slice(0, 10);

export const nowTimeShort = (): string =>
  new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

export const makeAutoId = (prefix: string, existing?: string | number): string => {
  if (existing && String(existing).trim() !== '') return String(existing);
  const stamp = String(Date.now()).slice(-4);
  return `${prefix}-2026-${stamp}`;
};

export const COMMON_SUGGESTIONS = {
  companies: ['SUSTAIN 360 Industries Ltd.', 'SUSTAIN 360 Logistics Hub', 'SUSTAIN 360 Energy Corp'],
  industries: ['Warehouse', 'Oil & Gas', 'Mining', 'Manufacturing', 'Logistics'],
  sites: ['North Warehouse Site A', 'Plant B — Process Wing', 'Central Terminal Yard', 'Coastal Refinery Unit 2'],
  departments: [
    'Warehouse Operations',
    'Warehouse Safety',
    'Warehouse Maintenance',
    'Production & Assembly',
    'EHS & Sustainability',
    'Quality Assurance',
    'Human Resources',
    'Maintenance & Utilities',
  ],
  employees: [] as string[],
  reportingPeriods: ['Q4 2026', 'Q3 2026', 'FY 2026-27', 'Nov 2026', 'Oct 2026'],
};
