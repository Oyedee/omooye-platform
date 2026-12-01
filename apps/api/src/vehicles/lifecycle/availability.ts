import { AdminRole, AvailabilityStatus } from '../../generated/prisma/client.js';

export type AvailabilityChange = 'reserve' | 'release' | 'sell' | 'reverseSale';

const { AVAILABLE, RESERVED, SOLD } = AvailabilityStatus;

/**
 * The availability transitions in API spec §14 (AM-13). Anything else is rejected.
 * Returns null when the move isn't allowed.
 */
export function availabilityChange(
  from: AvailabilityStatus,
  to: AvailabilityStatus,
): AvailabilityChange | null {
  if (from === AVAILABLE && to === RESERVED) return 'reserve';
  if (from === RESERVED && to === AVAILABLE) return 'release';
  if ((from === AVAILABLE || from === RESERVED) && to === SOLD) return 'sell';
  if (from === SOLD && to === AVAILABLE) return 'reverseSale';
  return null;
}

/** Reserving and selling need inventory roles (BR-024); reversing a sale needs a Super Admin. */
export function canMakeChange(change: AvailabilityChange, role: AdminRole): boolean {
  if (change === 'reverseSale') return role === AdminRole.SUPER_ADMIN;
  return role === AdminRole.SUPER_ADMIN || role === AdminRole.INVENTORY_MANAGER;
}

/** Longest reservation, so a mistyped year can't hold a car for decades. */
export const MAX_RESERVATION_DAYS = 90;
