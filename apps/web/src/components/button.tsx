import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

type Variant = 'primary' | 'navy' | 'outline';

const VARIANTS: Record<Variant, string> = {
  // One primary (action) button per screen; the rest are navy or outline.
  primary:
    'bg-action text-on-action shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(176,22,0,0.35)] hover:bg-action-hover',
  navy: 'bg-brand-navy text-ink-on-navy shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-navy-500',
  outline: 'bg-surface text-ink shadow-card hover:shadow-lift',
};

/** Pill buttons with press feedback. Sizes keep a 44px minimum touch target. */
export function buttonClass(variant: Variant = 'primary', size: 'md' | 'lg' = 'md') {
  return [
    'pressable inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-ui font-semibold whitespace-nowrap',
    size === 'lg' ? 'px-7 py-3.5 text-body-lg' : 'px-5 py-2.5 text-label',
    VARIANTS[variant],
  ].join(' ');
}

interface Props {
  variant?: Variant;
  size?: 'md' | 'lg';
  icon?: ReactNode;
  children: ReactNode;
}

/** A link styled as a button. External and tel:/wa.me links use a plain anchor. */
export function ButtonLink({
  href,
  variant,
  size,
  icon,
  children,
  ...rest
}: Props & Omit<ComponentProps<'a'>, 'children'> & { href: string }) {
  const className = buttonClass(variant, size);
  if (/^(https?:|tel:|mailto:)/.test(href)) {
    return (
      <a href={href} className={className} {...rest}>
        {icon}
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} {...rest}>
      {icon}
      {children}
    </Link>
  );
}
