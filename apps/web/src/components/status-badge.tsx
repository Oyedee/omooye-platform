import { BadgeCheck, CircleCheck, Clock } from 'lucide-react';
import type { Availability } from '@/lib/types';

const STATES: Record<Availability, { label: string; className: string; Icon: typeof Clock }> = {
  AVAILABLE: { label: 'Available', className: 'bg-success-soft text-success', Icon: CircleCheck },
  RESERVED: { label: 'Reserved', className: 'bg-warning-soft text-warning', Icon: Clock },
  SOLD: { label: 'Sold', className: 'bg-danger-soft text-danger', Icon: BadgeCheck },
};

/** Availability with an icon and a word, so it never relies on colour alone. */
export function StatusBadge({ status }: { status: Availability }) {
  const { label, className, Icon } = STATES[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 font-ui text-caption font-semibold ${className}`}
    >
      <Icon aria-hidden size={14} strokeWidth={2.25} />
      {label}
    </span>
  );
}
