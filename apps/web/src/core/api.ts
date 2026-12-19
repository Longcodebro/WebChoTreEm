// Lớp gọi API tập trung, tự động đính kèm Bearer JWT và tự làm mới Refresh Token (an toàn Safari/iPad)

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) || 'http://localhost:4000';
const STORAGE_KEY = 'vqcb_auth_tokens_v1';

export type UserRole = 'ADMIN' | 'TEACHER' | 'PARENT' | 'CHILD';

export interface AuthSessionUser {
  id: string;
  role: UserRole;
  fullName: string;
  email: string | null;
  isChildModeLocked: boolean;
  actingChildId: string | null;
}

export interface StoredAuth {
  accessToken: string;
  refreshToken: string;
  user: AuthSessionUser;
}

export function loadStoredAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredAuth;
  } catch {
    return null;
  }
}

export function saveStoredAuth(auth: StoredAuth | null): void {
  if (!auth) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  }
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function tryRefreshTokens(): Promise<StoredAuth | null> {
  const current = loadStoredAuth();
  if (!current?.refreshToken) return null;

  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: current.refreshToken }),
  });

  if (!res.ok) {
    saveStoredAuth(null);
    return null;
  }

  const next = (await res.json()) as StoredAuth;
  saveStoredAuth(next);
  return next;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth, headers, ...rest } = options;
  const auth = skipAuth ? null : loadStoredAuth();

  const buildHeaders = (token?: string) => ({
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(headers ?? {}),
  });

  let res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: buildHeaders(auth?.accessToken),
  });

  if (res.status === 401 && !skipAuth && auth?.refreshToken) {
    const refreshed = await tryRefreshTokens();
    if (refreshed) {
      res = await fetch(`${API_BASE}${path}`, {
        ...rest,
        headers: buildHeaders(refreshed.accessToken),
      });
    }
  }

  if (!res.ok) {
    let msg = `Lỗi kết nối (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string | string[] };
      if (Array.isArray(body.message)) msg = body.message.join(', ');
      else if (body.message) msg = body.message;
    } catch {
      // Giữ thông báo mặc định nếu response không phải JSON
    }
    throw new ApiError(res.status, msg);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    return (await res.text()) as unknown as T;
  }
  return (await res.json()) as T;
}

export function getApiBaseUrl(): string {
  return API_BASE;
}
