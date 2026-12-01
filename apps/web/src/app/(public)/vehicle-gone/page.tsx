import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button';

export const metadata: Metadata = { title: 'Car sold', robots: { index: false } };

/**
 * AM-06: shown, with HTTP 410, for cars sold more than `sold_gone_days` ago. The proxy
 * rewrites those vehicle URLs here.
 */
export default function VehicleGonePage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-start gap-6 px-4 py-16 md:px-6">
      <h1 className="font-display text-display-lg">This car was sold</h1>
      <p className="text-body-lg text-ink-muted">
        It found its owner a while ago, so its page is gone. We have other cars for sale, and we buy
        to order.
      </p>
      <ButtonLink href="/vehicles">See cars for sale</ButtonLink>
    </div>
  );
}
