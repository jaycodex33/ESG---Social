import { useState, useEffect, useCallback, useRef } from 'react';
import { ApiHttpError, authApi, AuthUserDto } from '../api/esgApi';

export type AuthUser = AuthUserDto;
export type AuthDbState = 'checking' | 'postgres' | 'local';

interface StoredLocalAccount extends AuthUser {
  password: string;
}

const USERS_KEY = 'sustain360_esg_users_v2';
const SESSION_KEY = 'sustain360_esg_session_v2';
const TOKEN_KEY = 'sustain360_esg_token_v2';
const SESSION_KEY_SESSION = 'sustain360_esg_session_v2_session';
const TOKEN_KEY_SESSION = 'sustain360_esg_token_v2_session';
const SESSION_ONLY_KEY = 'sustain360_esg_session_only_v2';
const LEGACY_USERS_KEY = 'ecopulse_esg_users_v2';
const LEGACY_SESSION_KEY = 'ecopulse_esg_session_v2';
const LEGACY_TOKEN_KEY = 'ecopulse_esg_token_v2';
const LEGACY_SESSION_KEY_SESSION = 'ecopulse_esg_session_v2_session';
const LEGACY_TOKEN_KEY_SESSION = 'ecopulse_esg_token_v2_session';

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

const DEMO_ACCOUNT: StoredLocalAccount = {
  id: 'usr-demo-01',
  fullName: 'Maya Lin',
  email: 'esg.director@sustain360.io',
  password: 'SUSTAIN3602026!',
  company: 'Apex Green Industries',
  role: 'Chief Sustainability Officer',
  sector: 'Manufacturing & CleanTech',
  joinedAt: '2026-01-15T09:00:00.000Z',
};

function loadLocalAccounts(): StoredLocalAccount[] {
  try {
    const raw = readMigrated(USERS_KEY, LEGACY_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredLocalAccount[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const hasDemo = parsed.some((u) => u.email.toLowerCase() === DEMO_ACCOUNT.email);
        return hasDemo ? parsed : [DEMO_ACCOUNT, ...parsed];
      }
    }
  } catch {
    // Fallback
  }
  return [DEMO_ACCOUNT];
}

function readSessionStorage(key: string, legacyKey: string): string | null {
  try {
    const current = sessionStorage.getItem(key);
    if (current !== null) return current;
    const legacy = sessionStorage.getItem(legacyKey);
    if (legacy !== null) {
      try {
        sessionStorage.setItem(key, legacy);
        sessionStorage.removeItem(legacyKey);
      } catch {
        // Ignore quota errors; legacy value still returned for this load
      }
      return legacy;
    }
    return null;
  } catch {
    return null;
  }
}

function readStoredSession(): { user: AuthUser | null; rememberMe: boolean } {
  try {
    if (localStorage.getItem(SESSION_ONLY_KEY) === '1') {
      const raw = readSessionStorage(SESSION_KEY_SESSION, LEGACY_SESSION_KEY_SESSION);
      return raw
        ? { user: JSON.parse(raw) as AuthUser, rememberMe: false }
        : { user: null, rememberMe: false };
    }
    const raw = readMigrated(SESSION_KEY, LEGACY_SESSION_KEY);
    return raw
      ? { user: JSON.parse(raw) as AuthUser, rememberMe: true }
      : { user: null, rememberMe: true };
  } catch {
    return { user: null, rememberMe: true };
  }
}

function persistSessionState(user: AuthUser | null, rememberMe: boolean): void {
  try {
    if (!user) {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(SESSION_ONLY_KEY);
      sessionStorage.removeItem(SESSION_KEY_SESSION);
      sessionStorage.removeItem(TOKEN_KEY_SESSION);
      return;
    }
    if (rememberMe) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      localStorage.removeItem(SESSION_ONLY_KEY);
      sessionStorage.removeItem(SESSION_KEY_SESSION);
    } else {
      localStorage.setItem(SESSION_ONLY_KEY, '1');
      sessionStorage.setItem(SESSION_KEY_SESSION, JSON.stringify(user));
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore quota errors
  }
}

function persistTokenState(token: string | null, rememberMe: boolean): void {
  try {
    if (!token) {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY_SESSION);
      return;
    }
    if (rememberMe) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.removeItem(SESSION_ONLY_KEY);
      sessionStorage.removeItem(TOKEN_KEY_SESSION);
    } else {
      localStorage.setItem(SESSION_ONLY_KEY, '1');
      sessionStorage.setItem(TOKEN_KEY_SESSION, token);
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore quota errors
  }
}

function readStoredToken(): string | null {
  try {
    if (localStorage.getItem(SESSION_ONLY_KEY) === '1') {
      return readSessionStorage(TOKEN_KEY_SESSION, LEGACY_TOKEN_KEY_SESSION);
    }
    return readMigrated(TOKEN_KEY, LEGACY_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function useAuth() {
  const [bootSession] = useState(readStoredSession);
  const [user, setUser] = useState<AuthUser | null>(bootSession.user);
  const [authDbState, setAuthDbState] = useState<AuthDbState>('checking');
  const rememberMeRef = useRef(bootSession.rememberMe);

  // Verify backend database auth availability & refresh token session
  useEffect(() => {
    let active = true;
    authApi
      .getStatus()
      .then(async () => {
        if (!active) return;
        setAuthDbState('postgres');
        const token = readStoredToken();
        if (token) {
          try {
            const me = await authApi.getMe(token);
            if (active) setUser(me);
          } catch {
            // Keep existing local session if token was created offline
          }
        }
      })
      .catch(() => {
        if (active) setAuthDbState('local');
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    persistSessionState(user, rememberMeRef.current);
  }, [user]);

  const signIn = useCallback(
    async (
      email: string,
      password: string,
      rememberMe = true
    ): Promise<{ ok: boolean; error?: string; user?: AuthUser; viaDb?: boolean }> => {
      try {
        const res = await authApi.signIn(email, password);
        setAuthDbState('postgres');
        rememberMeRef.current = rememberMe;
        persistTokenState(res.accessToken, rememberMe);
        persistSessionState(res.user, rememberMe);
        setUser(res.user);
        return { ok: true, user: res.user, viaDb: true };
      } catch (err) {
        if (err instanceof ApiHttpError && err.status >= 400 && err.status < 500) {
          setAuthDbState('postgres');
          return { ok: false, error: err.message };
        }
        // Backend unreachable: graceful local fallback
        setAuthDbState('local');
        const cleanEmail = email.trim().toLowerCase();
        const accounts = loadLocalAccounts();
        const match = accounts.find(
          (acc) =>
            acc.email.toLowerCase() === cleanEmail ||
            acc.email.split('@')[0].toLowerCase() === cleanEmail
        );
        if (!match || match.password !== password) {
          return {
            ok: false,
            error: 'Invalid email or password. Please check credentials or use Demo Sign-In.',
          };
        }
        const { password: _pw, ...safeUser } = match;
        rememberMeRef.current = rememberMe;
        persistSessionState(safeUser, rememberMe);
        setUser(safeUser);
        return { ok: true, user: safeUser, viaDb: false };
      }
    },
    []
  );

  const signUp = useCallback(
    async (
      payload: {
        fullName: string;
        email: string;
        password: string;
        company: string;
        role: string;
        sector: string;
      },
      rememberMe = true
    ): Promise<{ ok: boolean; error?: string; user?: AuthUser; viaDb?: boolean }> => {
      try {
        const res = await authApi.signUp(payload);
        setAuthDbState('postgres');
        rememberMeRef.current = rememberMe;
        persistTokenState(res.accessToken, rememberMe);
        persistSessionState(res.user, rememberMe);
        setUser(res.user);
        return { ok: true, user: res.user, viaDb: true };
      } catch (err) {
        if (err instanceof ApiHttpError && err.status >= 400 && err.status < 500) {
          setAuthDbState('postgres');
          return { ok: false, error: err.message };
        }
        // Backend unreachable: graceful local fallback
        setAuthDbState('local');
        const cleanEmail = payload.email.trim().toLowerCase();
        const accounts = loadLocalAccounts();
        if (accounts.some((acc) => acc.email.toLowerCase() === cleanEmail)) {
          return {
            ok: false,
            error: 'An account with this work email already exists. Please sign in instead.',
          };
        }
        const newAccount: StoredLocalAccount = {
          id: `usr-${Date.now()}`,
          fullName: payload.fullName.trim(),
          email: cleanEmail,
          password: payload.password,
          company: payload.company.trim(),
          role: payload.role.trim(),
          sector: payload.sector.trim(),
          joinedAt: new Date().toISOString(),
        };
        try {
          localStorage.setItem(USERS_KEY, JSON.stringify([newAccount, ...accounts]));
        } catch {
          // Ignore
        }
        const { password: _pw, ...safeUser } = newAccount;
        rememberMeRef.current = rememberMe;
        persistSessionState(safeUser, rememberMe);
        setUser(safeUser);
        return { ok: true, user: safeUser, viaDb: false };
      }
    },
    []
  );

  const signInDemo = useCallback(
    async (rememberMe = true): Promise<{ user: AuthUser; viaDb: boolean }> => {
      try {
        const res = await authApi.demoSignIn();
        setAuthDbState('postgres');
        rememberMeRef.current = rememberMe;
        persistTokenState(res.accessToken, rememberMe);
        persistSessionState(res.user, rememberMe);
        setUser(res.user);
        return { user: res.user, viaDb: true };
      } catch {
        setAuthDbState('local');
        const { password: _pw, ...safeUser } = DEMO_ACCOUNT;
        rememberMeRef.current = rememberMe;
        persistSessionState(safeUser, rememberMe);
        setUser(safeUser);
        return { user: safeUser, viaDb: false };
      }
    },
    []
  );

  const signOut = useCallback(() => {
    setUser(null);
  }, []);

  return {
    user,
    authDbState,
    demoEmail: DEMO_ACCOUNT.email,
    demoPassword: DEMO_ACCOUNT.password,
    signIn,
    signUp,
    signInDemo,
    signOut,
  };
}
