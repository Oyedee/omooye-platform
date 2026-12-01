import { brand } from './brand';
import type { PublicSettings, VehicleCard } from './types';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(
  /\/$/,
  '',
);

export interface Contact {
  phoneDisplay: string;
  phoneHref: string;
  address: string;
  whatsappDigits: string | null;
  email: string | null;
}

/** Contact details from site settings, falling back to the design system's contact block. */
export function contactFrom(settings: PublicSettings | null): Contact {
  const phone = settings?.phone ?? brand.phoneDisplay;
  const whatsapp = settings?.whatsappNumber?.replace(/\D/g, '') || null;
  return {
    phoneDisplay: phone,
    phoneHref: `tel:+${phone.replace(/\D/g, '')}`,
    address: settings?.address ?? brand.address,
    whatsappDigits: whatsapp,
    email: settings?.email ?? null,
  };
}

/** FR-005: a wa.me link. The visitor sends the prefilled message themselves. */
export function whatsappLink(digits: string, text: string) {
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/** FR-005: vehicle name, stock reference, USD price, NGN equivalent and page URL. */
export function vehicleWhatsappText(
  v: Pick<VehicleCard, 'title' | 'stockNumber' | 'price' | 'priceNgn' | 'slug'>,
  formatUsd: (n: number) => string,
  formatNgn: (n: number) => string,
) {
  const price = v.priceNgn
    ? `${formatUsd(v.price)} (about ${formatNgn(v.priceNgn)})`
    : formatUsd(v.price);
  return [
    `Hello OMO-OYE, I'm interested in the ${v.title} (${v.stockNumber}), listed at ${price}.`,
    `${SITE_URL}/vehicles/${v.slug}`,
    'Is it still available?',
  ].join('\n');
}

export const mapsLink = (address: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;

/**
 * The privacy policy version on /privacy. Keep it equal to the `privacy_policy_version`
 * setting: each website enquiry stores the version its visitor agreed to (AM-07).
 */
export const PRIVACY_POLICY_VERSION = '2026-12-01';
