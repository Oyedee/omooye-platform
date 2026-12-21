'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useState } from 'react';
import { Button, ErrorNotice, Field, inputClass, Notice } from '@/components/admin/ui';
import { AdminApiError, adminPost } from '@/lib/admin/client';
import { useAction } from '@/lib/admin/use-api';

/** AUTH-006: the page the reset email links to (`?token=…`). */
function ResetForm() {
  const token = useSearchParams().get('token') ?? '';
  const { busy, error, setError, run } = useAction();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (password !== confirm) {
      setError(
        new AdminApiError(422, 'The passwords do not match', [
          { field: 'confirm', message: 'Type the same password twice' },
        ]),
      );
      return;
    }
    const result = await run(() => adminPost('/auth/reset-password', { token, password }));
    if (result) setDone(true);
  }

  if (!token)
    return (
      <Notice tone="error">This link is incomplete. Open the link from your email again.</Notice>
    );
  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="success">Password changed. You have been signed out everywhere.</Notice>
        <Link
          href="/admin/login"
          className="text-center font-ui text-label text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
        >
          Sign in
        </Link>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <ErrorNotice error={error} />
      <Field
        label="New password"
        hint="At least 12 characters. A short sentence is easy to remember."
        error={error?.fieldError('password')}
      >
        <input
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Field label="Type it again" error={error?.fieldError('confirm')}>
        <input
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={inputClass}
        />
      </Field>
      <Button type="submit" variant="primary" disabled={busy}>
        {busy ? 'Saving…' : 'Change password'}
      </Button>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-headline">Choose a new password</h1>
      <Suspense>
        <ResetForm />
      </Suspense>
    </div>
  );
}
