import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button';
import { Pill } from '@/components/brand-bits';
import { getSettings } from '@/lib/api';
import { brand } from '@/lib/brand';

export const metadata: Metadata = {
  title: 'About us',
  description:
    'OMO-OYE Enterprise buys cars at US auctions (Copart, IAA, Manheim) and ships from the USA to Nigeria by container and RORO.',
  alternates: { canonical: '/about' },
};

/** WEB-012. Super Admins can replace the standard text in the dashboard's settings. */
export const revalidate = 60;

export default async function AboutPage() {
  const aboutText = (await getSettings())?.aboutText ?? null;
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-14 md:px-6 md:py-20">
      <Pill>{brand.descriptor}</Pill>
      <h1 className="font-display text-display-lg">{brand.promise}</h1>
      <div className="flex flex-col gap-4 text-body-lg">
        {aboutText ? (
          // Set in the dashboard (PRD FR-015); paragraphs are separated by blank lines.
          aboutText.split(/\n\s*\n/).map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line">
              {paragraph}
            </p>
          ))
        ) : (
          <>
            <p>
              {brand.name} buys cars at the big American auctions, Copart, IAA and Manheim, and
              sells them at home and for export. We pick up and deliver across the USA, and ship to
              Nigeria by container from California or Georgia, or by RORO from any US coast.
            </p>
            <p>
              Buying a car from 7,000 miles away takes trust, so we keep things specific. Every
              listing shows its price in US dollars, the naira equivalent at a recent rate, whether
              customs duty has been paid, the registration status, and exactly what the price
              includes.
            </p>
            <p>
              Can&apos;t see the car you want? Tell us the make, model and budget. We buy to order.
            </p>
          </>
        )}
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
