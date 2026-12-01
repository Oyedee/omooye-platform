'use client';

import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { type ComponentProps, type ReactNode, cloneElement, isValidElement, useId } from 'react';
import type { AdminApiError, PageMeta } from '@/lib/admin/client';

/* Buttons. One primary per screen; secondary actions are navy, outline or danger. */

type Variant = 'primary' | 'navy' | 'outline' | 'danger' | 'ghost';
const VARIANTS: Record<Variant, string> = {
  primary: 'bg-action text-on-action hover:bg-action-hover',
  navy: 'bg-brand-navy text-ink-on-navy hover:bg-navy-500',
  outline: 'border border-border-strong bg-surface text-ink hover:border-ink',
  danger: 'border border-danger bg-surface text-danger hover:bg-danger hover:text-white',
  ghost: 'text-link hover:underline',
};

export function btn(variant: Variant = 'outline', size: 'sm' | 'md' = 'md') {
  return [
    'inline-flex items-center justify-center gap-2 rounded-md font-ui font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
    size === 'sm' ? 'px-3 py-1.5 text-body-sm' : 'px-4 py-2.5 text-label',
    VARIANTS[variant],
  ].join(' ');
}

export function Button({
  variant = 'outline',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ComponentProps<'button'> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return <button type={type} className={`${btn(variant, size)} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = 'outline',
  size = 'md',
  className = '',
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return <Link className={`${btn(variant, size)} ${className}`} {...props} />;
}

/* Form fields. `error` comes from the API's field errors. */

export const inputClass =
  'w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-body aria-[invalid=true]:border-danger disabled:bg-surface-sky';

export function Field({
  label,
  hint,
  error,
  required,
  children,
  className = '',
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const described = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  const control = isValidElement<Record<string, unknown>>(children)
    ? cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': described || undefined,
      })
    : children;
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="font-ui text-label font-semibold">
        {label}
        {required && <span className="text-danger"> *</span>}
      </label>
      {control}
      {hint && (
        <p id={`${id}-hint`} className="text-body-sm text-ink-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-body-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Checkbox({ label, ...props }: ComponentProps<'input'> & { label: ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-body">
      <input type="checkbox" className="size-4" {...props} />
      {label}
    </label>
  );
}

/* Feedback */

export function Notice({
  tone,
  children,
}: {
  tone: 'error' | 'success' | 'warning';
  children: ReactNode;
}) {
  const style = {
    error: { cls: 'border-danger text-danger', Icon: CircleAlert, role: 'alert' as const },
    success: { cls: 'border-success text-success', Icon: CircleCheck, role: 'status' as const },
    warning: { cls: 'border-warning text-warning', Icon: TriangleAlert, role: 'status' as const },
  }[tone];
  return (
    <div
      role={style.role}
      className={`flex items-start gap-2 rounded-md border bg-surface p-3 text-body ${style.cls}`}
    >
      <style.Icon aria-hidden size={20} className="mt-0.5 shrink-0" />
      <div className="text-ink">{children}</div>
    </div>
  );
}

/** The API error for a form: field errors are shown by their fields, this says the rest. */
export function ErrorNotice({ error }: { error: AdminApiError | null }) {
  if (!error) return null;
  return (
    <Notice tone="error">
      {error.errors.length ? `${error.message}. Check the highlighted fields.` : error.message}
    </Notice>
  );
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
  children: ReactNode;
}) {
  const tones = {
    neutral: 'border-border-strong text-ink-muted',
    success: 'border-success text-success',
    warning: 'border-warning text-warning',
    danger: 'border-danger text-danger',
    info: 'border-link text-link',
  };
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-ui text-caption font-semibold tracking-wide whitespace-nowrap uppercase ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/* Layout */

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-headline">{title}</h1>
        {description && <p className="text-body text-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  actions,
  children,
  className = '',
}: {
  title?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`flex flex-col gap-4 rounded-lg border border-border bg-surface-raised p-5 ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-title">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <p role="status" className="py-8 text-center text-body text-ink-muted">
      {label}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg bg-surface-sky p-8 text-center text-body text-ink-muted">{children}</p>
  );
}

/* Tables */

export const th =
  'px-3 py-2 text-left font-ui text-caption font-semibold tracking-wide text-ink-muted uppercase';
export const td = 'px-3 py-3 align-top text-body-sm';

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[640px] border-collapse [&_tbody_tr]:border-t [&_tbody_tr]:border-border [&_tbody_tr:hover]:bg-surface-sky">
        {children}
      </table>
    </div>
  );
}

export function Pagination({ meta, onPage }: { meta?: PageMeta; onPage: (page: number) => void }) {
  if (!meta || meta.totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4">
      <Button size="sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
        Previous
      </Button>
      <span className="text-body-sm text-ink-muted">
        Page {meta.page} of {meta.totalPages} · {meta.total} in all
      </span>
      <Button
        size="sm"
        disabled={meta.page >= meta.totalPages}
        onClick={() => onPage(meta.page + 1)}
      >
        Next
      </Button>
    </nav>
  );
}

/* Formatting */

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
export const money = (n: number) => usd.format(n);
export const dateTime = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
export const dateOnly = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';
