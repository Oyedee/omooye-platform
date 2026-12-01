'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { adminGet, adminPost, SESSION_EXPIRED_EVENT } from './client';
import type { AdminUser, Role } from './types';

interface Session {
  user: AdminUser;
  logout: () => Promise<void>;
  /** True if the signed-in admin has one of these roles. */
  can: (...roles: Role[]) => boolean;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside <SessionProvider>');
  return session;
}

/**
 * Loads the signed-in admin from GET /auth/me, or sends them to the sign-in page with a link
 * back to where they were. The API enforces every permission; this only shapes the screens.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AdminUser | null>(null);

  const toLogin = useCallback(() => {
    router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
  }, [router, pathname]);

  useEffect(() => {
    let cancelled = false;
    adminGet<{ user: AdminUser }>('/auth/me')
      .then(({ data }) => !cancelled && setUser(data.user))
      .catch(() => !cancelled && toLogin());
    window.addEventListener(SESSION_EXPIRED_EVENT, toLogin);
    return () => {
      cancelled = true;
      window.removeEventListener(SESSION_EXPIRED_EVENT, toLogin);
    };
    // Only on first load: later 401s arrive through the event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const logout = useCallback(async () => {
    await adminPost('/auth/logout').catch(() => undefined);
    router.replace('/admin/login');
  }, [router]);

  if (!user) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center text-body text-ink-muted"
        role="status"
      >
        Loading the dashboard…
      </div>
    );
  }
  return (
    <SessionContext.Provider value={{ user, logout, can: (...roles) => roles.includes(user.role) }}>
      {children}
    </SessionContext.Provider>
  );
}
