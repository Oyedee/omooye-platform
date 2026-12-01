/** BR-023: an exchange rate older than this is stale, and NGN equivalents are hidden. */
export const RATE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
/** NGN equivalents are rounded to the nearest ₦50,000 (API spec §1). */
export const NGN_ROUNDING = 50_000;
export const KM_PER_MILE = 1.609344;

export interface UsdRate {
  /** Naira per US dollar. */
  rate: number;
  setAt: Date;
}

/** Reads the `usd_rate` setting; null when unset, malformed or older than 7 days. */
export function freshRate(value: unknown, now = new Date()): UsdRate | null {
  if (typeof value !== 'object' || value === null) return null;
  const { rate, setAt } = value as { rate?: unknown; setAt?: unknown };
  if (typeof rate !== 'number' || !(rate > 0) || typeof setAt !== 'string') return null;
  const when = new Date(setAt);
  const age = now.getTime() - when.getTime();
  if (Number.isNaN(age) || age < 0 || age > RATE_MAX_AGE_MS) return null;
  return { rate, setAt: when };
}

export function ngnEquivalent(priceUsd: number, rate: UsdRate | null): number | null {
  if (!rate) return null;
  return Math.round((priceUsd * rate.rate) / NGN_ROUNDING) * NGN_ROUNDING;
}

/** AM-02: mileage in km whatever unit it was entered in. */
export function mileageInKm(mileage: number | null, unit: 'KM' | 'MI'): number | null {
  if (mileage === null) return null;
  return unit === 'MI' ? Math.round(mileage * KM_PER_MILE) : mileage;
}

/** VEH-016: the public sees only the last 6 characters of a VIN or chassis number. */
export function vinLastSix(vin: string | null): string | null {
  return vin ? vin.slice(-6) : null;
}
