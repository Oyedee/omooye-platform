'use client';

import { SessionProvider } from '@/lib/admin/session';
import { AdminShell } from '@/components/admin/shell';

/** ADM-001: every signed-in screen sits in the shell; unsigned visitors go to sign in. */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AdminShell>{children}</AdminShell>
    </SessionProvider>
  );
}
