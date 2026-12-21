import { Check, FileText, MessageCircle, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { buttonClass } from '@/components/button';
import { EnquiryForm } from '@/components/enquiry-form';
import { Gallery } from '@/components/gallery';
import { JsonLd } from '@/components/json-ld';
import { Price } from '@/components/price';
import { StatusBadge } from '@/components/status-badge';
import { TrackView } from '@/components/track-view';
import { TrackedLink } from '@/components/tracked-link';
import { VehicleGrid } from '@/components/vehicle-card';
import { ApiError, getSettings, getSimilar, getVehicle } from '@/lib/api';
import { brand } from '@/lib/brand';
import {
  conditionLabel,
  customsLabel,
  sourceLabel,
  formatDate,
  formatMileage,
  formatNgn,
  formatUsd,
  priceIncludesLabel,
  registrationLabel,
  titleCase,
} from '@/lib/format';
import {
  contactFrom,
  PRIVACY_POLICY_VERSION,
  SITE_URL,
  vehicleWhatsappText,
  whatsappLink,
} from '@/lib/site';
import type { VehicleDetail } from '@/lib/types';

export const revalidate = 60;

/** Archived, draft and unknown slugs are 404 (the proxy turns long-sold ones into 410). */
const loadVehicle = cache(async (slug: string) => {
  try {
    return await getVehicle(slug);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 410)) notFound();
    throw error;
  }
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const v = await loadVehicle((await params).slug);
  const sold = v.availabilityStatus === 'SOLD';
  const title = `${v.title}${sold ? ' (sold)' : ''} · ${formatUsd(v.price)}`;
  const description = `${v.title}, ${conditionLabel[v.condition].toLowerCase()}, ${
    formatMileage(v) ?? 'mileage on request'
  }. ${customsLabel[v.customsStatus]}. Stock ${v.stockNumber}.`;
  const image = v.images[0]?.url.replace(
    '/image/upload/',
    '/image/upload/f_jpg,q_auto,c_fill,w_1200,h_630/',
  );
  return {
    title,
    description,
    alternates: { canonical: `/vehicles/${v.slug}` },
    openGraph: {
      title,
      description,
      type: 'website',
      images: image ? [{ url: image, width: 1200, height: 630 }] : undefined,
    },
  };
}

/** WEB-014 / AM-06: schema.org Car with a USD Offer and its availability. */
function structuredData(v: VehicleDetail) {
  const availability = {
    AVAILABLE: 'https://schema.org/InStock',
    RESERVED: 'https://schema.org/LimitedAvailability',
    SOLD: 'https://schema.org/SoldOut',
  }[v.availabilityStatus];
  return {
    '@context': 'https://schema.org',
    '@type': 'Car',
    name: v.title,
    sku: v.stockNumber,
    url: `${SITE_URL}/vehicles/${v.slug}`,
    description: v.description,
    image: v.images.map((image) => image.url),
    brand: { '@type': 'Brand', name: v.make.name },
    model: v.model.name,
    vehicleModelDate: String(v.year),
    itemCondition: {
      NEW_ZERO_MILES: 'https://schema.org/NewCondition',
      USED_CLEAN: 'https://schema.org/UsedCondition',
      SALVAGE: 'https://schema.org/DamagedCondition',
    }[v.condition],
    ...(v.mileage !== null && {
      mileageFromOdometer: {
        '@type': 'QuantitativeValue',
        value: v.mileage,
        unitCode: v.mileageUnit === 'MI' ? 'SMI' : 'KMT',
      },
    }),
    ...(v.transmission && { vehicleTransmission: titleCase(v.transmission) }),
    ...(v.fuelType && { fuelType: titleCase(v.fuelType) }),
    ...(v.exteriorColor && { color: v.exteriorColor }),
    offers: {
      '@type': 'Offer',
      price: v.price,
      priceCurrency: 'USD',
      availability,
      url: `${SITE_URL}/vehicles/${v.slug}`,
      seller: { '@type': 'AutoDealer', name: brand.name },
    },
  };
}

function Facts({ rows }: { rows: [string, string | null][] }) {
  return (
    <dl className="flex flex-col text-body">
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-6 border-b border-border py-3 last:border-b-0"
          >
            <dt className="text-ink-muted">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

export default async function VehiclePage({ params }: { params: Promise<{ slug: string }> }) {
  const v = await loadVehicle((await params).slug);
  const [similar, settings] = await Promise.all([getSimilar(v.id), getSettings()]);
  const contact = contactFrom(settings);
  const sold = v.availabilityStatus === 'SOLD';

  const similarSection = similar.length > 0 && (
    <section className="flex flex-col gap-6">
      <h2 className="font-display text-headline">
        {sold ? 'Cars like this one, for sale now' : 'Similar cars'}
      </h2>
      <VehicleGrid vehicles={similar} whatsappDigits={contact.whatsappDigits} />
    </section>
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-4 py-8 md:px-6">
      <JsonLd data={structuredData(v)} />
      <TrackView vehicleId={v.id} />

      {sold && (
        <div className="flex flex-col gap-2 rounded-xl bg-danger-soft p-6 ring-1 ring-danger/20">
          <p className="font-display text-headline text-danger">
            Sold{v.soldAt ? ` on ${formatDate(v.soldAt)}` : ''}
          </p>
          <p className="text-body">
            This {v.title} has found its owner.{' '}
            {similar.length > 0 ? (
              'Here are cars like it that you can buy today.'
            ) : (
              <Link href="/vehicles" className="text-link underline">
                See the cars we have for sale today.
              </Link>
            )}
          </p>
        </div>
      )}
      {sold && similarSection}

      <nav aria-label="Breadcrumb" className="-mb-6 text-body-sm text-ink-muted">
        <Link href="/vehicles" className="hover:text-ink hover:underline">
          Cars for sale
        </Link>
        <span aria-hidden className="mx-2 text-ink-subtle">
          /
        </span>
        <Link href={`/categories/${v.category.slug}`} className="hover:text-ink hover:underline">
          {v.category.name}
        </Link>
        <span aria-hidden className="mx-2 text-ink-subtle">
          /
        </span>
        <span aria-current="page" className="text-ink">
          {v.title}
        </span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[3fr_2fr]">
        <Gallery photos={v.images} videoUrl={v.videoUrl} title={v.title} />

        <div className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={v.availabilityStatus} />
              <p className="rounded-full bg-surface-sunken px-2.5 py-1 font-mono text-caption text-ink-muted">
                Stock {v.stockNumber}
              </p>
            </div>
            <h1 className="font-display text-display-lg">{v.title}</h1>
          </div>

          <div className="rounded-xl bg-surface p-5 shadow-card">
            <Price {...v} size="page" />
          </div>

          {!sold && (
            <div className="flex flex-col gap-3">
              {contact.whatsappDigits ? (
                <>
                  <TrackedLink
                    href={whatsappLink(
                      contact.whatsappDigits,
                      vehicleWhatsappText(v, formatUsd, formatNgn),
                    )}
                    event="WHATSAPP_CLICK"
                    placement="VEHICLE_DETAIL"
                    vehicleId={v.id}
                    className={buttonClass('primary', 'lg')}
                  >
                    <MessageCircle aria-hidden size={20} />
                    Ask about this car on WhatsApp
                  </TrackedLink>
                  <TrackedLink
                    href={contact.phoneHref}
                    event="PHONE_CLICK"
                    placement="VEHICLE_DETAIL"
                    vehicleId={v.id}
                    className={buttonClass('outline')}
                  >
                    <Phone aria-hidden size={18} />
                    Call {contact.phoneDisplay}
                  </TrackedLink>
                </>
              ) : (
                <TrackedLink
                  href={contact.phoneHref}
                  event="PHONE_CLICK"
                  placement="VEHICLE_DETAIL"
                  vehicleId={v.id}
                  className={buttonClass('primary', 'lg')}
                >
                  <Phone aria-hidden size={20} />
                  Call {contact.phoneDisplay}
                </TrackedLink>
              )}
              <a
                href="#enquire"
                className="w-fit font-ui text-label font-semibold text-link underline-offset-4 hover:underline"
              >
                Or send us your questions
              </a>
              <p className="text-body-sm text-ink-muted">
                Quote stock number <span className="font-mono">{v.stockNumber}</span> when you get
                in touch.
              </p>
            </div>
          )}

          {/* WEB-013 / AM-01: the Documents & price panel */}
          <section
            aria-labelledby="documents"
            className="flex flex-col gap-4 rounded-xl bg-surface p-6 shadow-card"
          >
            <h2 id="documents" className="flex items-center gap-2 text-title font-semibold">
              <span className="grid size-9 place-items-center rounded-full bg-surface-sky text-link">
                <FileText aria-hidden size={18} />
              </span>
              Documents and price
            </h2>
            <Facts
              rows={[
                ['VIN / chassis', v.vinLast6 ? `…${v.vinLast6}` : 'On request'],
                ['Customs duty', customsLabel[v.customsStatus]],
                ['Registration', registrationLabel[v.registrationStatus]],
                ['Plate numbers', v.platesIncluded ? 'Included' : 'Not included'],
              ]}
            />
            <div className="flex flex-col gap-2">
              <p className="text-body-sm text-ink-muted">The price includes</p>
              {v.priceIncludes.length > 0 ? (
                <ul className="flex flex-col gap-1">
                  {v.priceIncludes.map((item) => (
                    <li key={item} className="flex items-center gap-2 text-body">
                      <Check aria-hidden size={18} className="text-success" />
                      {priceIncludesLabel[item] ?? titleCase(item)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body">
                  The car only. Ask us about duty, registration and delivery.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[3fr_2fr]">
        <section className="flex flex-col gap-4">
          <h2 className="font-display text-headline">About this car</h2>
          <p className="max-w-prose text-body-lg whitespace-pre-line">{v.description}</p>
          {v.features.length > 0 && (
            <>
              <h3 className="text-title font-semibold">Features</h3>
              <ul className="flex flex-wrap gap-2">
                {v.features.map((feature) => (
                  <li
                    key={feature}
                    className="flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-body-sm shadow-card"
                  >
                    <Check aria-hidden size={16} className="text-success" />
                    {feature}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <section className="flex flex-col gap-2 self-start rounded-xl bg-surface px-6 py-5 shadow-card">
          <h2 className="font-display text-headline">Specifications</h2>
          <Facts
            rows={[
              ['Make', v.make.name],
              ['Model', v.model.name],
              ['Year', String(v.year)],
              ['Condition', conditionLabel[v.condition]],
              ['Source', v.source ? sourceLabel[v.source] : null],
              ['Mileage', formatMileage(v)],
              ['Transmission', titleCase(v.transmission)],
              ['Fuel', titleCase(v.fuelType)],
              ['Exterior colour', v.exteriorColor],
              ['Interior colour', v.interiorColor],
              ...Object.entries(v.specifications).map(
                ([key, value]) =>
                  [titleCase(key.replace(/([a-z])([A-Z])/g, '$1 $2')) ?? key, String(value)] as [
                    string,
                    string,
                  ],
              ),
            ]}
          />
        </section>
      </div>

      {/* ENQ-011: no enquiries about sold cars (FR-004, FR-006) */}
      {!sold && (
        <section
          id="enquire"
          aria-labelledby="enquire-title"
          className="flex max-w-3xl scroll-mt-24 flex-col gap-4 rounded-xl bg-surface p-6 shadow-card md:p-10"
        >
          <h2 id="enquire-title" className="font-display text-headline">
            Ask about this car
          </h2>
          <EnquiryForm
            vehicle={{ id: v.id, title: v.title, stockNumber: v.stockNumber }}
            privacyPolicyVersion={settings?.privacyPolicyVersion ?? PRIVACY_POLICY_VERSION}
          />
        </section>
      )}

      {!sold && similarSection}
    </div>
  );
}
