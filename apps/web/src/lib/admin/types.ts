/** Shapes the admin API returns. */

export type Role = 'SUPER_ADMIN' | 'INVENTORY_MANAGER' | 'SALES_REPRESENTATIVE';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export const ROLE_LABEL: Record<Role, string> = {
  SUPER_ADMIN: 'Super Admin',
  INVENTORY_MANAGER: 'Inventory Manager',
  SALES_REPRESENTATIVE: 'Sales Representative',
};

export type ListingStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED' | 'ARCHIVED';
export type Availability = 'AVAILABLE' | 'RESERVED' | 'SOLD';

interface Ref {
  id: string;
  name: string;
  slug: string;
}

export interface AdminVehicleSummary {
  id: string;
  stockNumber: string;
  slug: string;
  title: string;
  year: number;
  make: Ref;
  model: Ref;
  category: Ref;
  price: number;
  condition: string;
  source: string | null;
  mileage: number | null;
  mileageUnit: 'KM' | 'MI';
  listingStatus: ListingStatus;
  availabilityStatus: Availability;
  isFeatured: boolean;
  primaryImageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminVehicleImage {
  id: string;
  imageUrl: string;
  thumbnailUrl: string;
  altText: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface AdminVehicle extends AdminVehicleSummary {
  priceNegotiable: boolean;
  priceIncludes: string[];
  vin: string | null;
  customsStatus: 'CLEARED' | 'NOT_CLEARED' | 'NOT_APPLICABLE';
  registrationStatus: 'REGISTERED' | 'UNREGISTERED';
  platesIncluded: boolean;
  transmission: string | null;
  fuelType: string | null;
  exteriorColor: string | null;
  interiorColor: string | null;
  description: string;
  features: string[];
  specifications: Record<string, string | number | boolean>;
  videoUrl: string | null;
  reservedUntil: string | null;
  soldAt: string | null;
  archivedAt: string | null;
  publishedAt: string | null;
  images: AdminVehicleImage[];
  createdBy: { id: string; name: string } | null;
  updatedBy: { id: string; name: string } | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  vehicleCount: number;
}

export interface Model {
  id: string;
  makeId: string;
  name: string;
  slug: string;
  isActive: boolean;
  vehicleCount: number;
}

export interface Make {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  isActive: boolean;
  vehicleCount: number;
  models: Model[];
}

export type EnquiryStatus = 'NEW' | 'CONTACTED' | 'FOLLOW_UP' | 'CONVERTED' | 'CLOSED';
export type EnquirySource = 'WEBSITE' | 'WHATSAPP' | 'PHONE' | 'SHOWROOM' | 'OTHER';
export type EnquiryType = 'INSPECTION' | 'PRICE' | 'FINANCING' | 'SWAP' | 'GENERAL';

export interface EnquirySummary {
  id: string;
  reference: string;
  source: EnquirySource;
  enquiryType: EnquiryType;
  status: EnquiryStatus;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    email: string | null;
    anonymizedAt: string | null;
  };
  vehicle: { id: string; title: string; stockNumber: string; slug: string } | null;
  assignedTo: { id: string; name: string } | null;
  hasSwapVehicle: boolean;
  preferredChannel: 'WHATSAPP' | 'PHONE' | 'EMAIL' | null;
  followUpAt: string | null;
  createdAt: string;
}

export interface EnquiryDetail extends EnquirySummary {
  message: string;
  preferredTime: 'MORNING' | 'AFTERNOON' | 'EVENING' | null;
  preferredDate: string | null;
  swapVehicleDetails: string | null;
  consentAt: string | null;
  consentVersion: string | null;
  marketingOptIn: boolean;
  contactedAt: string | null;
  convertedAt: string | null;
  sale: { id: string; stockNumber: string; soldAt: string | null } | null;
  notes: { id: string; content: string; author: { id: string; name: string }; createdAt: string }[];
  history: {
    action: string;
    metadata: Record<string, unknown> | null;
    createdAt: string;
    user: { id: string; name: string } | null;
  }[];
  updatedAt: string;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  firstContactAt: string;
  lastActivityAt: string | null;
  anonymizedAt: string | null;
  enquiryCount: number;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  lastLoginAt: string | null;
}

export const STATUS_LABEL: Record<EnquiryStatus, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  FOLLOW_UP: 'Follow up',
  CONVERTED: 'Converted',
  CLOSED: 'Closed',
};

export const SOURCE_LABEL: Record<EnquirySource, string> = {
  WEBSITE: 'Website',
  WHATSAPP: 'WhatsApp',
  PHONE: 'Phone',
  SHOWROOM: 'Showroom',
  OTHER: 'Other',
};

export const TYPE_LABEL: Record<EnquiryType, string> = {
  INSPECTION: 'Inspection or test drive',
  PRICE: 'Price question',
  FINANCING: 'Financing',
  SWAP: 'Swap / trade-in',
  GENERAL: 'General',
};

export const LISTING_LABEL: Record<ListingStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  UNPUBLISHED: 'Unpublished',
  ARCHIVED: 'Archived',
};

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  AVAILABLE: 'Available',
  RESERVED: 'Reserved',
  SOLD: 'Sold',
};
