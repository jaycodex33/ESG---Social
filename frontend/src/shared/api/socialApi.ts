import { EsgRecord, ModuleId } from '../types/esg';

const API_ROOT = ((import.meta.env.VITE_API_URL as string | undefined) || '').replace(/\/+$/, '');
const API_BASE_URL = `${API_ROOT}/api`;

// Modules that belong strictly to the Social pillar
export const SOCIAL_MODULE_IDS: ModuleId[] = ['employeeWelfare', 'safety', 'sustainability'];

export function isSocialModule(moduleId: ModuleId): boolean {
  return SOCIAL_MODULE_IDS.includes(moduleId);
}

// 1. Fetch records from FastAPI PostgreSQL backend
export async function fetchSocialRecordsApi(moduleId: ModuleId): Promise<EsgRecord[]> {
  const res = await fetch(`${API_BASE_URL}/social/${moduleId}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${moduleId} records: ${res.statusText}`);
  }
  return await res.json();
}

// 2. Upsert record (Create or Update) in FastAPI PostgreSQL backend
export async function upsertSocialRecordApi(
  moduleId: ModuleId,
  record: EsgRecord,
  isEdit: boolean
): Promise<EsgRecord> {
  const url = isEdit
    ? `${API_BASE_URL}/social/${moduleId}/${encodeURIComponent(record.id)}`
    : `${API_BASE_URL}/social/${moduleId}`;
  const method = isEdit ? 'PUT' : 'POST';

  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(record),
  });

  if (!res.ok) {
    throw new Error(`Failed to save record to ${moduleId}: ${res.statusText}`);
  }
  return await res.json();
}

// 3. Delete record from FastAPI PostgreSQL backend
export async function deleteSocialRecordApi(moduleId: ModuleId, recordId: string): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/social/${moduleId}/${encodeURIComponent(recordId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(`Failed to delete record ${recordId}: ${res.statusText}`);
  }
  return true;
}

// 4. Bulk seed initial records into FastAPI PostgreSQL backend
export async function bulkSeedSocialRecordsApi(moduleId: ModuleId, records: EsgRecord[]): Promise<void> {
  await fetch(`${API_BASE_URL}/social/${moduleId}/bulk`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(records),
  });
}

// 5. Bulk Import Employees from Excel (.xlsx, .xls, .csv)
export async function importEmployeesExcelApi(
  file: File
): Promise<{ status: string; imported_count: number; records: EsgRecord[]; message: string }> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${API_BASE_URL}/social/employee/import-excel`, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.detail || `Excel import failed with status ${res.status}`);
  }

  return await res.json();
}

// 6. Search Employee Details (EMP.D) records from FastAPI PostgreSQL backend
export async function searchSocialEmployeesApi(
  query: string,
  signal?: AbortSignal
): Promise<EsgRecord[]> {
  const params = new URLSearchParams({
    subModuleCode: 'EMP.D',
    search: query.trim(),
  });
  const res = await fetch(`${API_BASE_URL}/social/employee?${params.toString()}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Failed to search employees: ${res.statusText}`);
  }
  return await res.json();
}
