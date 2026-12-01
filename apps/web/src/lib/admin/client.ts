'use client';

/**
 * The dashboard talks to the API from the browser with the admin's session cookie
 * (`credentials: 'include'`). The API and website share a site (api.… and www.…), so the
 * SameSite=Lax cookie is sent; the API checks the Origin header against CSRF.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export interface FieldError {
  field: string;
  message: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export class AdminApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errors: FieldError[] = [],
  ) {
    super(message);
  }

  /** The message for one field, if the API sent one. */
  fieldError(field: string) {
    return this.errors.find((e) => e.field === field)?.message;
  }
}

/** Fired when the API says the session is gone, so the shell can send the admin to sign in. */
export const SESSION_EXPIRED_EVENT = 'omooye:session-expired';

export async function adminRequest<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<{
  data: T;
  meta?: PageMeta;
  message: string;
  warnings?: { code: string; message: string }[];
}> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new AdminApiError(0, 'Could not reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return { data: undefined as T, message: '' };
  const json = (await response.json().catch(() => null)) as {
    message?: string;
    errors?: FieldError[];
    data?: T;
    meta?: PageMeta;
    warnings?: { code: string; message: string }[];
  } | null;

  if (!response.ok) {
    const isAuthRoute = path.startsWith('/auth/');
    if (response.status === 401 && !isAuthRoute) {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    throw new AdminApiError(
      response.status,
      json?.message ?? `Request failed (${response.status})`,
      json?.errors ?? [],
    );
  }
  return {
    data: json?.data as T,
    meta: json?.meta,
    message: json?.message ?? '',
    warnings: json?.warnings,
  };
}

export const adminGet = <T>(path: string, signal?: AbortSignal) =>
  adminRequest<T>(path, { signal });
export const adminPost = <T>(path: string, body?: unknown) =>
  adminRequest<T>(path, { method: 'POST', body: body ?? {} });
export const adminPatch = <T>(path: string, body: unknown) =>
  adminRequest<T>(path, { method: 'PATCH', body });
export const adminDelete = <T>(path: string) => adminRequest<T>(path, { method: 'DELETE' });

/** Builds `?a=1&b=2`, leaving out empty values. */
export function queryString(params: Record<string, string | number | boolean | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') query.set(key, String(value));
  }
  const qs = query.toString();
  return qs ? `?${qs}` : '';
}
