'use client';

import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { Button, ErrorNotice, Field, inputClass, Notice } from '@/components/admin/ui';
import { adminPost } from '@/lib/admin/client';
import { useAction } from '@/lib/admin/use-api';

/** AUTH-006. The answer is the same whether or not the email has an account. */
export default function ForgotPasswordPage() {
  const { busy, error, run } = useAction();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = await run(() => adminPost('/auth/forgot-password', { email }));
    if (result) setSent(result.message);
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-headline">Reset your password</h1>
      {sent ? (
        <Notice tone="success">{sent} The link works for 30 minutes.</Notice>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <p className="text-body text-ink-muted">
            We will email you a link to choose a new password.
          </p>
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
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Sending…' : 'Email me a link'}
          </Button>
        </form>
      )}
      <Link
        href="/admin/login"
        className="text-center text-body-sm text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
      >
        Back to sign in
      </Link>
    </div>
  );
}
