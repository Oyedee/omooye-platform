'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminGet, AdminApiError, type PageMeta } from './client';

/**
 * Loads `path` (and again when it changes); `reload()` refetches after a change. `loading` is
 * derived from which request last finished, so the effect only sets state in callbacks.
 */
export function useAdminData<T>(path: string | null) {
  const [version, setVersion] = useState(0);
  const key = path === null ? null : `${path}#${version}`;
  const [result, setResult] = useState<{
    key: string | null;
    data: T | null;
    meta?: PageMeta;
    error: AdminApiError | null;
  }>({ key: null, data: null, error: null });

  useEffect(() => {
    if (!path || !key) return;
    const controller = new AbortController();
    adminGet<T>(path, controller.signal)
      .then((r) => setResult({ key, data: r.data, meta: r.meta, error: null }))
      .catch((e: unknown) => {
        if ((e as Error).name === 'AbortError') return;
        const error = e instanceof AdminApiError ? e : new AdminApiError(0, (e as Error).message);
        setResult((current) => ({ ...current, key, error }));
      });
    return () => controller.abort();
  }, [path, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const setData = useCallback(
    (data: T) => setResult((current) => ({ ...current, data, error: null })),
    [],
  );
  return {
    data: result.data,
    setData,
    meta: result.meta,
    error: result.error,
    loading: key !== null && result.key !== key,
    reload,
  };
}

/** Runs one change at a time, keeping its error for the form to show. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AdminApiError | null>(null);

  const run = useCallback(async <T>(action: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await action();
    } catch (e) {
      setError(e instanceof AdminApiError ? e : new AdminApiError(0, (e as Error).message));
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, setError, run };
}
