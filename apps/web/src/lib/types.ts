/** Shapes returned by the public API (API spec §3, §4, §5, §11). */

export type Availability = 'AVAILABLE' | 'RESERVED' | 'SOLD';
export type Condition = 'NEW_ZERO_MILES' | 'USED_CLEAN' | 'SALVAGE';
export type VehicleSource = 'DEALERSHIP' | 'AUCTION' | 'INDIVIDUAL';
export type CustomsStatus = 'CLEARED' | 'NOT_CLEARED' | 'NOT_APPLICABLE';
export type RegistrationStatus = 'REGISTERED' | 'UNREGISTERED';
export type MileageUnit = 'KM' | 'MI';

export interface NamedRef {
  name: string;
  slug: string;
}

export interface VehicleCard {
  id: string;
  slug: string;
  stockNumber: string;
  title: string;
  year: number;
  make: NamedRef;
  model: NamedRef;
  category: NamedRef;
  price: number;
  currency: 'USD';
  priceNgn: number | null;
  ngnRateSetAt: string | null;
  priceNegotiable: boolean;
  condition: Condition;
  transmission: string | null;
  fuelType: string | null;
  mileage: number | null;
  mileageUnit: MileageUnit;
  mileageKm: number | null;
  availabilityStatus: Availability;
  primaryImage: { url: string; alt: string } | null;
  publishedAt: string | null;
}

export interface VehicleDetail extends VehicleCard {
  vinLast6: string | null;
  source: VehicleSource | null;
  customsStatus: CustomsStatus;
  registrationStatus: RegistrationStatus;
  platesIncluded: boolean;
  priceIncludes: string[];
  exteriorColor: string | null;
  interiorColor: string | null;
  description: string;
  features: string[];
  specifications: Record<string, string | number | boolean>;
  videoUrl: string | null;
  images: { id: string; url: string; alt: string }[];
  soldAt: string | null;
  updatedAt: string;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  vehicleCount: number;
}

export interface Make {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  vehicleCount: number;
}

export interface MakeWithModels {
  id: string;
  name: string;
  slug: string;
  models: { id: string; name: string; slug: string }[];
}

export interface LogoSubtitle {
  text: string;
  italic: boolean;
}

export interface PublicSettings {
  dealershipName: string | null;
  phone: string | null;
  whatsappNumber: string | null;
  email: string | null;
  address: string | null;
  businessHours: { label: string; hours: string }[];
  socialLinks: Partial<Record<'facebook' | 'instagram' | 'tiktok' | 'youtube' | 'x', string>>;
  homepageHero: { headline: string; subheadline?: string } | null;
  aboutText: string | null;
  /** The small line under the logo; the API fills in "Enterprise" in italics by default. */
  logoSubtitle: LogoSubtitle;
  currency: 'USD';
  usdRate: { rate: number; setAt: string } | null;
  privacyPolicyVersion: string | null;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
}

export interface Testimonial {
  id: string;
  customerName: string;
  content: string;
  rating: number | null;
}

export interface FeeTier {
  from: number;
  fee: number;
}

export type VehicleSize = 'car' | 'suv' | 'large';
export type ImportRoute = 'containerWest' | 'containerEast' | 'roro';

/** The import cost calculator's rates, in US dollars and percentages. */
export interface ImportRates {
  auctionBuyerFees: FeeTier[];
  auctionBuyerPercentFrom: number;
  auctionBuyerPercent: number;
  auctionBidFees: FeeTier[];
  auctionGateFee: number;
  auctionEnvironmentalFee: number;
  auctionTitleFee: number;
  trucking: Record<'under100' | 'under500' | 'under1000' | 'over1000', number>;
  freight: Record<ImportRoute, Record<VehicleSize, number>>;
  exportDocsFee: number;
  insurancePercent: number;
  inspectionFee: number;
  dutyPercent: number;
  surchargePercent: number;
  levyUsedPercent: number;
  levyNewPercent: number;
  greenTaxMidPercent: number;
  greenTaxLargePercent: number;
  etlsPercent: number;
  fobPercent: number;
  vatPercent: number;
  maxAgeYears: number;
  terminalFee: number;
  clearingAgentFee: number;
  storagePerDay: number;
  deliveryLagos: number;
  deliveryOther: number;
  registrationFee: number;
  serviceFee: number;
  serviceFeePercent: number;
}
