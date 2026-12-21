'use client';

import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { type ComponentProps, type ReactNode, cloneElement, isValidElement, useId } from 'react';
import type { AdminApiError, PageMeta } from '@/lib/admin/client';
import { controlClass } from '../form-styles';

/* Buttons. One primary per screen; secondary actions are navy, outline or danger. */

type Variant = 'primary' | 'navy' | 'outline' | 'danger' | 'ghost';
const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-action text-on-action shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(176,22,0,0.35)] hover:bg-action-hover',
  navy: 'bg-brand-navy text-ink-on-navy shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-navy-500',
  outline: 'bg-surface text-ink shadow-card hover:shadow-lift',
  danger: 'bg-surface text-danger shadow-card hover:bg-danger hover:text-white',
  ghost: 'text-link hover:bg-surface-sunken',
};

export function btn(variant: Variant = 'outline', size: 'sm' | 'md' = 'md') {
  return [
    'pressable inline-flex items-center justify-center gap-2 rounded-full font-ui font-semibold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50',
    size === 'sm' ? 'min-h-9 px-3.5 py-1.5 text-body-sm' : 'min-h-11 px-5 py-2.5 text-label',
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

export const inputClass = controlClass;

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
    <div className={`flex flex-col gap-1.5 ${className}`}>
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
    <label className="flex min-h-11 items-center gap-2.5 text-body">
      <input type="checkbox" className="size-4 accent-brand-navy" {...props} />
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
    error: {
      cls: 'bg-danger-soft text-danger ring-danger/20',
      Icon: CircleAlert,
      role: 'alert' as const,
    },
    success: {
      cls: 'bg-success-soft text-success ring-success/20',
      Icon: CircleCheck,
      role: 'status' as const,
    },
    warning: {
      cls: 'bg-warning-soft text-warning ring-warning/20',
      Icon: TriangleAlert,
      role: 'status' as const,
    },
  }[tone];
  return (
    <div
      role={style.role}
      className={`flex items-start gap-2.5 rounded-lg p-4 text-body ring-1 ${style.cls}`}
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
    neutral: 'bg-surface-sunken text-ink-muted',
    success: 'bg-success-soft text-success',
    warning: 'bg-warning-soft text-warning',
    danger: 'bg-danger-soft text-danger',
    info: 'bg-surface-sky text-link',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-ui text-caption font-semibold whitespace-nowrap ${tones[tone]}`}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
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
        {description && <p className="max-w-prose text-body text-ink-muted">{description}</p>}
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
      className={`flex flex-col gap-4 rounded-xl bg-surface-raised p-5 shadow-card md:p-6 ${className}`}
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-title font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

/** A skeleton of the content to come; the label is read out to screen readers. */
export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col gap-3 py-4">
      <span className="sr-only">{label}</span>
      {[100, 92, 96, 70].map((width, i) => (
        <div
          key={i}
          aria-hidden
          style={{ width: `${width}%` }}
          className="h-10 animate-pulse rounded-lg bg-surface-sunken motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-border-strong/50 bg-surface p-10 text-center text-body text-ink-muted">
      {children}
    </p>
  );
}

/* Tables */

export const th =
  'bg-surface-sunken/60 px-4 py-2.5 text-left font-ui text-caption font-semibold text-ink-muted';
export const td = 'px-4 py-3.5 align-top text-body-sm tabular-nums';

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl bg-surface shadow-card">
      <table className="w-full min-w-[640px] border-collapse [&_tbody_tr]:border-t [&_tbody_tr]:border-border [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-surface-sky/60">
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
      <span className="text-body-sm text-ink-muted tabular-nums">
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
