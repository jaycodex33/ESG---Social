import { useCallback, useEffect, useState } from 'react';
import { EsgRecord, ModuleId } from '../types/esg';

/**
 * Frontend-only persistence for the two standalone Social Main Modules
 * (Employee Details & Employee Welfare).
 *
 * Records live in browser localStorage only — there is no backend,
 * FastAPI endpoint or SQL write involved anywhere in this hook.
 */
const STORAGE_KEY = 'sustain360_social_people_records_v1';
const LEGACY_STORAGE_KEY = 'ecopulse_social_people_records_v1';

/** Read the current key, migrating any pre-rebrand payload on first load. */
function readMigrated(key: string, legacyKey: string): string | null {
  const current = localStorage.getItem(key);
  if (current !== null) return current;
  const legacy = localStorage.getItem(legacyKey);
  if (legacy !== null) {
    try {
      localStorage.setItem(key, legacy);
      localStorage.removeItem(legacyKey);
    } catch {
      // Ignore quota errors; legacy value still returned for this load
    }
    return legacy;
  }
  return null;
}

export type PeopleModuleId = Extract<ModuleId, 'employeeDetails' | 'employeeWelfare'>;

export type PeopleRecordsByModule = Record<PeopleModuleId, EsgRecord[]>;

const EMPTY: PeopleRecordsByModule = { employeeDetails: [], employeeWelfare: [] };

function loadRecords(): PeopleRecordsByModule {
  try {
    const saved = readMigrated(STORAGE_KEY, LEGACY_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<PeopleRecordsByModule>;
      return {
        employeeDetails: Array.isArray(parsed.employeeDetails) ? parsed.employeeDetails : [],
        employeeWelfare: Array.isArray(parsed.employeeWelfare) ? parsed.employeeWelfare : [],
      };
    }
  } catch {
    // Corrupt payload — start clean rather than seeding dummy data
  }
  return { employeeDetails: [...EMPTY.employeeDetails], employeeWelfare: [...EMPTY.employeeWelfare] };
}

export function usePeopleRecords() {
  const [recordsByModule, setRecordsByModule] = useState<PeopleRecordsByModule>(loadRecords);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(recordsByModule));
    } catch {
      // Ignore storage quota errors (records stay in React state)
    }
  }, [recordsByModule]);

  const upsertRecord = useCallback(
    (moduleId: PeopleModuleId, record: EsgRecord, isEdit: boolean) => {
      setRecordsByModule((prev) => {
        const current = prev[moduleId];
        const updated = isEdit
          ? current.map((r) => (r.id === record.id ? record : r))
          : [record, ...current];
        return { ...prev, [moduleId]: updated };
      });
    },
    []
  );

  const deleteRecord = useCallback((moduleId: PeopleModuleId, id: string) => {
    setRecordsByModule((prev) => ({
      ...prev,
      [moduleId]: prev[moduleId].filter((r) => r.id !== id),
    }));
  }, []);

  return { recordsByModule, upsertRecord, deleteRecord };
}
