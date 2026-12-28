import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Pill } from '@/components/brand-bits';
import { ButtonLink } from '@/components/button';
import { ImportCalculator } from '@/components/import-calculator';
import { getImportRates, getSettings } from '@/lib/api';
import { contactFrom } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Car import cost calculator, USA to Nigeria',
  description:
    'Estimate the full cost of importing a car from the USA to Nigeria: auction fees, trucking, shipping, customs duty, clearing, delivery and repairs.',
  alternates: { canonical: '/import-calculator' },
};

const NOTES = [
  [
    'What Customs charges on',
    'Duty and levies are worked out on the CIF value: the cost of the car and its US fees, plus insurance and freight. Customs can set its own value for the car, so the final bill may differ.',
  ],
  [
    'What can change',
    'Freight, port charges and exchange rates move often. A clearing agent pays Customs in naira at the Customs exchange rate, not the rate shown here.',
  ],
  [
    'What is not included',
    'Extra port storage and repairs count only if you enter them. Auction late fees and bank transfer charges are not included.',
  ],
] as const;

export default async function ImportCalculatorPage() {
  // Rendered per request (the rates stay cached for a minute): a page built while the API was
  // down would otherwise greet visitors with "can't load".
  await connection();
  const [settings, importRates] = await Promise.all([getSettings(), getImportRates()]);
  const contact = contactFrom(settings);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-14 md:px-6 md:py-20">
      <div className="flex max-w-3xl flex-col gap-6">
        <Pill>USA to Nigeria</Pill>
        <h1 className="font-display text-display-lg">Import cost calculator</h1>
        <p className="text-body-lg text-ink-muted">
          See what a car from the USA costs once it reaches you in Nigeria, with the fees, taxes and
          charges listed one by one.
        </p>
      </div>
      {importRates ? (
        <ImportCalculator
          rates={importRates.rates}
          reviewedAt={importRates.reviewedAt}
          usdRate={settings?.usdRate ?? null}
          whatsappDigits={contact.whatsappDigits}
          currentYear={new Date().getFullYear()}
        />
      ) : (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-surface p-6 shadow-card">
          <p className="text-body">
            The calculator can&apos;t load its rates right now. Try again in a few minutes, or ask
            us for a quote.
          </p>
          <ButtonLink href="/contact">Ask for a quote</ButtonLink>
        </div>
      )}
      <section aria-labelledby="notes-title" className="flex flex-col gap-6">
        <h2 id="notes-title" className="font-display text-headline">
          How the estimate works
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {NOTES.map(([title, text]) => (
            <div key={title} className="flex flex-col gap-2 rounded-xl bg-surface p-6 shadow-card">
              <h3 className="text-title font-semibold">{title}</h3>
              <p className="text-body text-ink-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
