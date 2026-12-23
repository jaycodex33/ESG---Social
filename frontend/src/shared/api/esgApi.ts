import { EsgRecord, ModuleId } from '../types/esg';

const API_BASE = ((import.meta.env.VITE_API_URL as string | undefined) || '').replace(/\/+$/, '');

const TOKEN_KEY = 'sustain360_esg_token_v2';
const TOKEN_KEY_SESSION = 'sustain360_esg_token_v2_session';
const SESSION_ONLY_KEY = 'sustain360_esg_session_only_v2';

function getStoredToken(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    if (localStorage.getItem(SESSION_ONLY_KEY) === '1') {
      return sessionStorage.getItem(TOKEN_KEY_SESSION);
    }
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export interface AuthUserDto {
  id: string;
  fullName: string;
  email: string;
  company: string;
  role: string;
  sector: string;
  joinedAt: string;
  lastLoginAt?: string | null;
}

export interface AuthPayloadDto {
  user: AuthUserDto;
  accessToken: string;
  tokenType: string;
  database: string;
}

export class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function moduleBasePath(moduleId: ModuleId): string {
  return `/api/social/${moduleId}`;
}

export function pillarUploadPath(moduleId?: ModuleId): string {
  const base = '/api/upload';
  return moduleId ? `${base}?module=${encodeURIComponent(moduleId)}` : base;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
    ...init,
  });

  if (!res.ok) {
    const raw = await res.text().catch(() => '');
    let message = raw || res.statusText;
    try {
      const parsed = JSON.parse(raw) as { detail?: string; message?: string };
      if (parsed.detail) message = parsed.detail;
      else if (parsed.message) message = parsed.message;
    } catch {
      // Keep raw text
    }
    if (res.status === 401) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem(TOKEN_KEY);
          sessionStorage.removeItem(TOKEN_KEY_SESSION);
          localStorage.removeItem(SESSION_ONLY_KEY);
        }
      } catch {
        // Ignore
      }
    }
    throw new ApiHttpError(res.status, message);
  }
  return res.json() as Promise<T>;
}

export const authApi = {
  signUp(payload: {
    fullName: string;
    email: string;
    password: string;
    company: string;
    role: string;
    sector: string;
  }): Promise<AuthPayloadDto> {
    return requestJson<AuthPayloadDto>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  signIn(email: string, password: string): Promise<AuthPayloadDto> {
    return requestJson<AuthPayloadDto>('/api/auth/signin', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  demoSignIn(): Promise<AuthPayloadDto> {
    return requestJson<AuthPayloadDto>('/api/auth/demo', {
      method: 'POST',
    });
  },

  getMe(token: string): Promise<AuthUserDto> {
    return requestJson<AuthUserDto>('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  getStatus(): Promise<{ database: string; registeredUsers: number }> {
    return requestJson<{ database: string; registeredUsers: number }>('/api/auth/status');
  },
};

export const esgApi = {
  async fetchAllModules(): Promise<Partial<Record<ModuleId, EsgRecord[]>>> {
    const socialRecords = await requestJson<Record<string, EsgRecord[]>>('/api/social/all');
    return socialRecords as Partial<Record<ModuleId, EsgRecord[]>>;
  },

  createRecord(moduleId: ModuleId, record: EsgRecord): Promise<EsgRecord> {
    return requestJson<EsgRecord>(moduleBasePath(moduleId), {
      method: 'POST',
      body: JSON.stringify(record),
    });
  },

  updateRecord(moduleId: ModuleId, record: EsgRecord): Promise<EsgRecord> {
    return requestJson<EsgRecord>(`${moduleBasePath(moduleId)}/${encodeURIComponent(record.id)}`, {
      method: 'PUT',
      body: JSON.stringify(record),
    });
  },

  deleteRecord(moduleId: ModuleId, id: string): Promise<unknown> {
    return requestJson<unknown>(`${moduleBasePath(moduleId)}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  bulkUpsert(moduleId: ModuleId, records: EsgRecord[]): Promise<unknown> {
    return requestJson<unknown>(`/api/social/${moduleId}/bulk`, {
      method: 'POST',
      body: JSON.stringify(records),
    });
  },

  async uploadFile(file: File, moduleId?: ModuleId): Promise<{ filename: string; url: string }> {
    const token = getStoredToken();
    const form = new FormData();
    form.append('file', file);
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API_BASE}${pillarUploadPath(moduleId)}`, {
      method: 'POST',
      headers,
      body: form,
    });
    if (!res.ok) {
      throw new Error(`Upload failed (${res.status})`);
    }
    return res.json() as Promise<{ filename: string; url: string }>;
  },
};
