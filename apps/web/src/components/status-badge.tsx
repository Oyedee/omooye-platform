import { BadgeCheck, CircleCheck, Clock } from 'lucide-react';
import type { Availability } from '@/lib/types';

const STATES: Record<Availability, { label: string; className: string; Icon: typeof Clock }> = {
  AVAILABLE: { label: 'Available', className: 'text-success', Icon: CircleCheck },
  RESERVED: { label: 'Reserved', className: 'text-warning', Icon: Clock },
  SOLD: { label: 'Sold', className: 'text-danger', Icon: BadgeCheck },
};

/** Availability with an icon and a word, so it never relies on colour alone. */
export function StatusBadge({ status }: { status: Availability }) {
  const { label, className, Icon } = STATES[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border border-current px-2 py-0.5 font-ui text-caption font-semibold uppercase tracking-wide ${className}`}
    >
      <Icon aria-hidden size={14} strokeWidth={2.25} />
      {label}
    </span>
  );
}
