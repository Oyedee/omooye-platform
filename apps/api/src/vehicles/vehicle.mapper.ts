import { deliveryUrl } from '../media/cloudinary.js';
import type { AdminVehicleListRecord, AdminVehicleRecord } from './vehicles.repository.js';

const toNumber = (value: { toNumber(): number }) => value.toNumber();
const mileageOf = (mileage: bigint | null) => (mileage === null ? null : Number(mileage));

/** Admin list row. Prices are USD numbers; mileage is a number (JSON has no BigInt). */
export function toAdminVehicleSummary(v: AdminVehicleListRecord) {
  return {
    id: v.id,
    stockNumber: v.stockNumber,
    slug: v.slug,
    title: v.title,
    year: v.year,
    make: v.make,
    model: v.model,
    category: v.category,
    price: toNumber(v.price),
    currency: v.currency,
    condition: v.condition,
    mileage: mileageOf(v.mileage),
    mileageUnit: v.mileageUnit,
    listingStatus: v.listingStatus,
    availabilityStatus: v.availabilityStatus,
    isFeatured: v.isFeatured,
    primaryImageUrl: v.images[0] ? deliveryUrl(v.images[0].imageUrl, 400) : null,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}

/** Admin detail: everything, including the full VIN (never sent to the public API). */
export function toAdminVehicle(v: AdminVehicleRecord) {
  return {
    id: v.id,
    stockNumber: v.stockNumber,
    slug: v.slug,
    title: v.title,
    year: v.year,
    make: v.make,
    model: v.model,
    category: v.category,
    price: toNumber(v.price),
    currency: v.currency,
    priceNegotiable: v.priceNegotiable,
    priceIncludes: v.priceIncludes,
    condition: v.condition,
    source: v.source,
    vin: v.vin,
    customsStatus: v.customsStatus,
    registrationStatus: v.registrationStatus,
    platesIncluded: v.platesIncluded,
    transmission: v.transmission,
    fuelType: v.fuelType,
    mileage: mileageOf(v.mileage),
    mileageUnit: v.mileageUnit,
    exteriorColor: v.exteriorColor,
    interiorColor: v.interiorColor,
    description: v.description,
    features: v.features,
    specifications: v.specifications,
    videoUrl: v.videoUrl,
    listingStatus: v.listingStatus,
    availabilityStatus: v.availabilityStatus,
    isFeatured: v.isFeatured,
    reservedUntil: v.reservedUntil,
    soldAt: v.soldAt,
    archivedAt: v.archivedAt,
    publishedAt: v.publishedAt,
    images: v.images.map((image) => ({
      id: image.id,
      imageUrl: image.imageUrl,
      thumbnailUrl: deliveryUrl(image.imageUrl, 400),
      altText: image.altText,
      sortOrder: image.sortOrder,
      isPrimary: image.isPrimary,
    })),
    createdBy: v.createdBy,
    updatedBy: v.updatedBy,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}
