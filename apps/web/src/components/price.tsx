import { formatDate, formatNgn, formatUsd } from '@/lib/format';
import type { VehicleCard } from '@/lib/types';

type PriceProps = Pick<VehicleCard, 'price' | 'priceNgn' | 'ngnRateSetAt' | 'priceNegotiable'> & {
  size?: 'card' | 'page';
};

/**
 * USD is the price of record; the naira figure appears only when the API has a rate from the
 * last 7 days, and is labelled indicative (AM-18, BR-023).
 */
export function Price({
  price,
  priceNgn,
  ngnRateSetAt,
  priceNegotiable,
  size = 'card',
}: PriceProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span
          className={`font-display text-brand-navy tabular-nums ${size === 'page' ? 'text-price' : 'text-headline'}`}
        >
          {formatUsd(price)}
        </span>
        {priceNegotiable && (
          <span className="font-ui text-caption font-semibold tracking-wide text-ink-muted uppercase">
            Negotiable
          </span>
        )}
      </p>
      {priceNgn !== null && (
        <p className="text-body-sm text-ink-muted tabular-nums">
          ≈ {formatNgn(priceNgn)}
          {size === 'page' && ngnRateSetAt
            ? ` indicative, at the rate set ${formatDate(ngnRateSetAt)}. Our sales team confirms payment terms.`
            : ' indicative'}
        </p>
      )}
    </div>
  );
}
