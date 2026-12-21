import { useState, useEffect, useCallback, useRef } from 'react';
import { EsgRecord, ModuleId } from '../types/esg';
import { DEFAULT_RECORDS } from '../data/defaultRecords';
import { esgApi } from '../api/esgApi';

const STORAGE_KEY = 'sustain360_esg_unified_records_v3';
const LEGACY_STORAGE_KEY = 'ecopulse_esg_unified_records_v3';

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

export type DbSyncMode = 'connecting' | 'postgres' | 'local';

// Fields that never contribute to a record's business identity.
const NON_IDENTITY_KEYS = new Set(['id', 'createdAt', 'entryTime']);

/** Stable business signature for a record (ignores volatile meta fields). */
function recordSignature(record: EsgRecord): string {
  return Object.keys(record)
    .filter((k) => !NON_IDENTITY_KEYS.has(k))
    .sort()
    .map((k) => `${k}=${record[k] ?? ''}`)
    .join('|');
}

/** Remove duplicate records (same business signature), keeping the first/original. */
function dedupeRecords(records: EsgRecord[]): EsgRecord[] {
  const seen = new Set<string>();
  const out: EsgRecord[] = [];
  for (const r of records) {
    const sig = recordSignature(r);
    if (seen.has(sig)) continue;
    seen.add(sig);
    out.push(r);
  }
  return out;
}

function dedupeAll(byModule: Record<ModuleId, EsgRecord[]>): Record<ModuleId, EsgRecord[]> {
  const out = {} as Record<ModuleId, EsgRecord[]>;
  (Object.keys(byModule) as ModuleId[]).forEach((m) => {
    out[m] = dedupeRecords(byModule[m] || []);
  });
  return out;
}

export function useEsgStorage() {
  const [syncMode, setSyncMode] = useState<DbSyncMode>('connecting');
  const lastWrittenRef = useRef<string>('');
  const [recordsByModule, setRecordsByModule] = useState<Record<ModuleId, EsgRecord[]>>(() => {
    try {
      const saved = readMigrated(STORAGE_KEY, LEGACY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return dedupeAll({ ...DEFAULT_RECORDS, ...parsed });
      }
    } catch {
      // Fallback to default seed records
    }
    return dedupeAll(DEFAULT_RECORDS);
  });

  useEffect(() => {
    let active = true;
    esgApi
      .fetchAllModules()
      .then((serverData) => {
        if (!active) return;
        setRecordsByModule((prev) => dedupeAll({
          ...prev,
          ...serverData,
        }));
        setSyncMode('postgres');
      })
      .catch(() => {
        if (!active) return;
        setSyncMode('local');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      const serialized = JSON.stringify(recordsByModule);
      lastWrittenRef.current = serialized;
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch {
      // Ignore storage quota errors
    }
  }, [recordsByModule]);

  // Cross-tab live sync (e.g. mobile QR BBO submission in another tab/window):
  // re-read localStorage on `storage` events and on window focus, merging by
  // record id so new records appear without a manual reload.
  const syncFromStorage = useCallback((raw: string | null) => {
    if (!raw || raw === lastWrittenRef.current) return;
    try {
      const parsed = JSON.parse(raw) as Partial<Record<ModuleId, EsgRecord[]>>;
      setRecordsByModule((prev) => {
        const merged = {} as Record<ModuleId, EsgRecord[]>;
        const moduleIds = new Set<ModuleId>([
          ...(Object.keys(DEFAULT_RECORDS) as ModuleId[]),
          ...(Object.keys(parsed) as ModuleId[]),
          ...(Object.keys(prev) as ModuleId[]),
        ]);
        moduleIds.forEach((m) => {
          const fromStorage = parsed[m] || [];
          const ids = new Set(fromStorage.map((r) => r.id));
          const extras = (prev[m] || []).filter((r) => !ids.has(r.id));
          merged[m] = [...fromStorage, ...extras];
        });
        const deduped = dedupeAll({ ...DEFAULT_RECORDS, ...merged });
        return JSON.stringify(deduped) === raw ? prev : deduped;
      });
    } catch {
      // Ignore malformed payloads from other tabs
    }
  }, []);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === LEGACY_STORAGE_KEY) {
        syncFromStorage(e.newValue ?? localStorage.getItem(STORAGE_KEY));
      }
    };
    const onFocus = () => {
      try {
        syncFromStorage(localStorage.getItem(STORAGE_KEY));
      } catch {
        // localStorage unavailable
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocus);
    };
  }, [syncFromStorage]);

  const upsertRecord = useCallback((moduleId: ModuleId, record: EsgRecord, isEdit: boolean) => {
    let duplicate = false;
    setRecordsByModule((prev) => {
      const current = prev[moduleId];
      if (!isEdit) {
        const sig = recordSignature(record);
        if (current.some((r) => recordSignature(r) === sig)) {
          duplicate = true;
          return prev;
        }
      }
      const updated = isEdit
        ? current.map((r) => (r.id === record.id ? record : r))
        : [record, ...current];
      return { ...prev, [moduleId]: updated };
    });

    if (duplicate) {
      return;
    }

    const req = isEdit
      ? esgApi.updateRecord(moduleId, record)
      : esgApi.createRecord(moduleId, record);

    req
      .then((savedFromDb) => {
        setSyncMode('postgres');
        setRecordsByModule((prev) => ({
          ...prev,
          [moduleId]: prev[moduleId].map((r) => (r.id === record.id ? savedFromDb : r)),
        }));
      })
      .catch(() => {
        setSyncMode('local');
      });
  }, []);

  const bulkUpsertRecords = useCallback((moduleId: ModuleId, newRecords: EsgRecord[]) => {
    setRecordsByModule((prev) => {
      const current = prev[moduleId];
      const existingIds = new Set(current.map((r) => r.id));
      const existingSigs = new Set(current.map((r) => recordSignature(r)));
      const uniqueNew = newRecords.filter((r) => {
        if (existingIds.has(r.id)) return false;
        const sig = recordSignature(r);
        if (existingSigs.has(sig)) return false;
        existingSigs.add(sig);
        return true;
      });
      const updatedExisting = current.map((r) => {
        const match = newRecords.find((n) => n.id === r.id);
        return match || r;
      });
      return { ...prev, [moduleId]: [...uniqueNew, ...updatedExisting] };
    });

    esgApi
      .bulkUpsert(moduleId, newRecords)
      .then(() => setSyncMode('postgres'))
      .catch(() => setSyncMode('local'));
  }, []);

  const bulkInsertLocal = useCallback((moduleId: ModuleId, newRecords: EsgRecord[]) => {
    setRecordsByModule((prev) => {
      const current = prev[moduleId];
      const existingIds = new Set(current.map((r) => r.id));
      const existingEmployeeIds = new Set(
        current.map((r) => String(r.employeeId || '').trim()).filter(Boolean)
      );
      const existingSigs = new Set(current.map((r) => recordSignature(r)));
      const uniqueNew = newRecords.filter((r) => {
        if (existingIds.has(r.id)) return false;
        const empId = String(r.employeeId || '').trim();
        if (empId && existingEmployeeIds.has(empId)) return false;
        const sig = recordSignature(r);
        if (existingSigs.has(sig)) return false;
        existingSigs.add(sig);
        if (empId) existingEmployeeIds.add(empId);
        return true;
      });
      return { ...prev, [moduleId]: [...uniqueNew, ...current] };
    });
  }, []);

  const deleteRecord = useCallback((moduleId: ModuleId, id: string) => {
    setRecordsByModule((prev) => ({
      ...prev,
      [moduleId]: prev[moduleId].filter((r) => r.id !== id),
    }));

    esgApi
      .deleteRecord(moduleId, id)
      .then(() => setSyncMode('postgres'))
      .catch(() => setSyncMode('local'));
  }, []);

  return {
    recordsByModule,
    upsertRecord,
    bulkUpsertRecords,
    bulkInsertLocal,
    deleteRecord,
    syncMode,
  };
}
