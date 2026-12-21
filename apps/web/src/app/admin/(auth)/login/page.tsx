'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useEffect, useState } from 'react';
import { Button, ErrorNotice, Field, inputClass } from '@/components/admin/ui';
import { adminGet, adminPost } from '@/lib/admin/client';
import { useAction } from '@/lib/admin/use-api';

/** Only same-site dashboard paths, so a crafted link can't send someone elsewhere. */
function safeNext(next: string | null) {
  return next && next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin';
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    // Already signed in: go straight on.
    adminGet('/auth/me')
      .then(() => router.replace(next))
      .catch(() => undefined);
  }, [router, next]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = await run(() => adminPost('/auth/login', { email, password }));
    if (result) router.replace(next);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <h1 className="font-display text-headline">Sign in</h1>
      <ErrorNotice error={error} />
      <Field label="Email" error={error?.fieldError('email')}>
        <input
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Field label="Password" error={error?.fieldError('password')}>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? 'Signing in…' : 'Sign in'}
      </Button>
      <Link
        href="/admin/forgot-password"
        className="text-center text-body-sm text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
      >
        Forgot your password?
      </Link>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
