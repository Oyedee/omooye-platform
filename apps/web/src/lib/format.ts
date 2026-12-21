import type {
  Condition,
  CustomsStatus,
  RegistrationStatus,
  VehicleCard,
  VehicleSource,
} from './types';

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const ngn = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
});

const count = new Intl.NumberFormat('en-US');

/** "$16,700": USD with no cents, per the brand voice rules. */
export const formatUsd = (amount: number) => usd.format(amount);

/** The API has already rounded it to the nearest ₦50,000 (AM-18). */
export const formatNgn = (amount: number) => ngn.format(amount);

export const formatNumber = (value: number) => count.format(value);

/** "32,000 mi (51,499 km)" or "88,000 km" (AM-02). */
export function formatMileage(v: Pick<VehicleCard, 'mileage' | 'mileageUnit' | 'mileageKm'>) {
  if (v.mileage === null) return null;
  if (v.mileageUnit === 'KM') return `${count.format(v.mileage)} km`;
  return `${count.format(v.mileage)} mi (${count.format(v.mileageKm ?? 0)} km)`;
}

export const conditionLabel: Record<Condition, string> = {
  NEW_ZERO_MILES: 'New, zero miles',
  USED_CLEAN: 'Used, no salvage history',
  SALVAGE: 'Salvage',
};

export const sourceLabel: Record<VehicleSource, string> = {
  DEALERSHIP: 'Dealership or manufacturer',
  AUCTION: 'Auction',
  INDIVIDUAL: 'Individual',
};

export const customsLabel: Record<CustomsStatus, string> = {
  CLEARED: 'Customs duty paid',
  NOT_CLEARED: 'Customs duty not paid',
  NOT_APPLICABLE: 'Not applicable',
};

export const registrationLabel: Record<RegistrationStatus, string> = {
  REGISTERED: 'Registered',
  UNREGISTERED: 'Not registered',
};

export const priceIncludesLabel: Record<string, string> = {
  CUSTOMS_DUTY: 'Customs duty',
  REGISTRATION: 'Registration',
  PLATE_NUMBERS: 'Plate numbers',
  DELIVERY: 'Delivery',
};

/** "AUTOMATIC" → "Automatic"; free-text values pass through in sentence case. */
export function titleCase(value: string | null) {
  if (!value) return null;
  const lower = value.replace(/_/g, ' ').toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** "Used, no salvage history · Automatic · 32,000 mi (51,499 km)" */
export function vehicleMeta(v: VehicleCard) {
  return [conditionLabel[v.condition], titleCase(v.transmission), formatMileage(v)]
    .filter(Boolean)
    .join(' · ');
}

/** "Dec 1, 2026" */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
