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

/** "$16,700": USD with no cents, per the brand voice rules. */
export const formatUsd = (amount: number) => usd.format(amount);

/** NGN equivalent rounded to the nearest ₦50,000 (PRD AM-18). */
export const formatNgnEquivalent = (amountUsd: number, ngnPerUsd: number) =>
  `≈ ${ngn.format(Math.round((amountUsd * ngnPerUsd) / 50_000) * 50_000)}`;
