'use client';

import { useEffect } from 'react';
import { trackEvent } from '@/lib/browser-api';

/**
 * Counts a vehicle view from the browser, not the API's GET, which is cached and also hit by
 * crawlers (API spec §8). Once per page load.
 */
export function TrackView({ vehicleId }: { vehicleId: string }) {
  useEffect(() => {
    trackEvent({ type: 'VEHICLE_VIEW', vehicleId, placement: 'VEHICLE_DETAIL' });
  }, [vehicleId]);
  return null;
}
