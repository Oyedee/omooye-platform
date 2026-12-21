import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button';
import { Pill } from '@/components/brand-bits';
import { ServicesContent } from '@/components/services';
import { brand } from '@/lib/brand';
import { shippingSummary } from '@/lib/services';

export const metadata: Metadata = {
  title: 'Services and shipping',
  description: `${brand.name}: auto sales, nationwide pickup and delivery, and ocean freight. ${shippingSummary}`,
  alternates: { canonical: '/services' },
};

export default function ServicesPage() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-14 md:px-6 md:py-20">
      <div className="flex max-w-3xl flex-col gap-6">
        <Pill>{brand.descriptor}</Pill>
        <h1 className="font-display text-display-lg">Services and shipping</h1>
        <p className="text-body-lg text-ink-muted">{shippingSummary}</p>
      </div>
      <ServicesContent headingLevel="h2" />
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/contact">Ask about shipping</ButtonLink>
        <ButtonLink href="/vehicles" variant="outline">
          See cars for sale
        </ButtonLink>
      </div>
    </div>
  );
}
