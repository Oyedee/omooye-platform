import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button';
import { Pill } from '@/components/brand-bits';
import { brand } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'About us',
  description:
    'OMO-OYE Enterprise buys cars at US auctions (Copart, IAA, Manheim) and ships cars, goods and luggage from Fontana, California to Nigeria.',
  alternates: { canonical: '/about' },
};

/** WEB-012. Copy comes from the brand design system; the CMS epic makes it editable. */
export default function AboutPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12 md:px-6">
      <Pill>{brand.descriptor}</Pill>
      <h1 className="font-display text-display-lg">{brand.promise}</h1>
      <div className="flex flex-col gap-4 text-body-lg">
        <p>
          {brand.name} buys cars at the big American auctions, Copart, IAA and Manheim, sells them,
          and ships cars, goods and luggage from our base in Fontana, California to Nigeria.
        </p>
        <p>
          Buying a car from 7,000 miles away takes trust, so we keep things specific. Every listing
          shows its price in US dollars, the naira equivalent at a recent rate, whether customs duty
          has been paid, the registration status, and exactly what the price includes.
        </p>
        <p>Can&apos;t see the car you want? Tell us the make, model and budget. We buy to order.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/vehicles">See cars for sale</ButtonLink>
        <ButtonLink href="/contact" variant="outline">
          Contact us
        </ButtonLink>
      </div>
    </div>
  );
}
