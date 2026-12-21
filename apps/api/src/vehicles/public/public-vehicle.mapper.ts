import { mileageInKm, ngnEquivalent, type UsdRate, vinLastSix } from '../../settings/pricing.js';
import type { PublicCardRecord, PublicDetailRecord } from './public-vehicles.service.js';

const toNumber = (mileage: bigint | null) => (mileage === null ? null : Number(mileage));

function pricing(price: { toNumber(): number }, rate: UsdRate | null) {
  const usd = price.toNumber();
  return {
    price: usd,
    currency: 'USD' as const,
    // BR-023: null unless the rate was set in the last 7 days.
    priceNgn: ngnEquivalent(usd, rate),
    ngnRateSetAt: rate?.setAt.toISOString() ?? null,
  };
}

/** A listing card (FR-002). Never carries the VIN or internal fields. */
export function toPublicCard(v: PublicCardRecord, rate: UsdRate | null) {
  const mileage = toNumber(v.mileage);
  const image = v.images[0];
  return {
    id: v.id,
    slug: v.slug,
    stockNumber: v.stockNumber,
    title: v.title,
    year: v.year,
    make: v.make,
    model: v.model,
    category: v.category,
    ...pricing(v.price, rate),
    priceNegotiable: v.priceNegotiable,
    condition: v.condition,
    transmission: v.transmission,
    fuelType: v.fuelType,
    mileage,
    mileageUnit: v.mileageUnit,
    mileageKm: mileageInKm(mileage, v.mileageUnit),
    availabilityStatus: v.availabilityStatus,
    primaryImage: image ? { url: image.imageUrl, alt: image.altText ?? v.title } : null,
    publishedAt: v.publishedAt,
  };
}

/** The details page (FR-004), with the Documents & price panel (AM-01). */
export function toPublicDetail(v: PublicDetailRecord, rate: UsdRate | null) {
  const { images, ...rest } = v;
  const primary = images.find((image) => image.isPrimary);
  return {
    ...toPublicCard({ ...rest, images: primary ? [primary] : [] }, rate),
    vinLast6: vinLastSix(v.vin),
    source: v.source,
    customsStatus: v.customsStatus,
    registrationStatus: v.registrationStatus,
    platesIncluded: v.platesIncluded,
    priceIncludes: v.priceIncludes,
    exteriorColor: v.exteriorColor,
    interiorColor: v.interiorColor,
    description: v.description,
    features: v.features,
    specifications: v.specifications,
    videoUrl: v.videoUrl,
    images: images.map((image) => ({
      id: image.id,
      url: image.imageUrl,
      alt: image.altText ?? v.title,
    })),
    soldAt: v.soldAt,
    updatedAt: v.updatedAt,
  };
}
