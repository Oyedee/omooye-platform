import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

type Variant = 'primary' | 'navy' | 'outline';

const VARIANTS: Record<Variant, string> = {
  // One primary (action) button per screen; the rest are navy or outline.
  primary: 'bg-action text-on-action hover:bg-action-hover',
  navy: 'bg-brand-navy text-ink-on-navy hover:bg-navy-500',
  outline: 'border border-border-strong bg-surface text-ink hover:border-ink',
};

export function buttonClass(variant: Variant = 'primary', size: 'md' | 'lg' = 'md') {
  return [
    'inline-flex items-center justify-center gap-2 rounded-md font-ui font-semibold transition-colors',
    size === 'lg' ? 'px-6 py-4 text-body-lg' : 'px-4 py-3 text-label',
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
