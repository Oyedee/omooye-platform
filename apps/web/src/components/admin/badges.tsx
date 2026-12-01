'use client';

import {
  type Availability,
  AVAILABILITY_LABEL,
  type EnquiryStatus,
  type ListingStatus,
  LISTING_LABEL,
  STATUS_LABEL,
} from '@/lib/admin/types';
import { Badge } from './ui';

const LISTING_TONE = {
  DRAFT: 'neutral',
  PUBLISHED: 'success',
  UNPUBLISHED: 'warning',
  ARCHIVED: 'neutral',
} as const;
const AVAILABILITY_TONE = { AVAILABLE: 'success', RESERVED: 'warning', SOLD: 'danger' } as const;
const ENQUIRY_TONE = {
  NEW: 'info',
  CONTACTED: 'neutral',
  FOLLOW_UP: 'warning',
  CONVERTED: 'success',
  CLOSED: 'neutral',
} as const;

export const ListingBadge = ({ status }: { status: ListingStatus }) => (
  <Badge tone={LISTING_TONE[status]}>{LISTING_LABEL[status]}</Badge>
);
export const AvailabilityBadge = ({ status }: { status: Availability }) => (
  <Badge tone={AVAILABILITY_TONE[status]}>{AVAILABILITY_LABEL[status]}</Badge>
);
export const EnquiryStatusBadge = ({ status }: { status: EnquiryStatus }) => (
  <Badge tone={ENQUIRY_TONE[status]}>{STATUS_LABEL[status]}</Badge>
);
