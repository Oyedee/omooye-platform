'use client';

import type { ComponentProps } from 'react';
import { type EventType, type Placement, trackEvent } from '@/lib/browser-api';

/**
 * A WhatsApp or phone link that records the click as an analytics event (ENQ-009). The click
 * never creates an enquiry (BR-013): the visitor sends the message themselves.
 */
export function TrackedLink({
  event,
  placement,
  vehicleId,
  onClick,
  ...props
}: ComponentProps<'a'> & {
  event: Exclude<EventType, 'VEHICLE_VIEW'>;
  placement: Placement;
  vehicleId?: string;
}) {
  return (
    <a
      {...props}
      onClick={(e) => {
        trackEvent({ type: event, placement, vehicleId });
        onClick?.(e);
      }}
    />
  );
}
