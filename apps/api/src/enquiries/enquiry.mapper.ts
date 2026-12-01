import type { EnquiryDetailRecord, EnquiryListRecord } from './enquiries.service.js';

const dateOnly = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);

export function toEnquirySummary(e: EnquiryListRecord) {
  return {
    id: e.id,
    reference: e.reference,
    source: e.source,
    enquiryType: e.enquiryType,
    status: e.status,
    customer: e.customer,
    vehicle: e.vehicle,
    assignedTo: e.assignedTo,
    hasSwapVehicle: e.hasSwapVehicle,
    preferredChannel: e.preferredChannel,
    followUpAt: e.followUpAt,
    createdAt: e.createdAt,
  };
}

export function toEnquiryDetail(
  e: EnquiryDetailRecord,
  history: {
    action: string;
    metadata: unknown;
    createdAt: Date;
    user: { id: string; name: string } | null;
  }[],
) {
  return {
    ...toEnquirySummary(e),
    message: e.message,
    preferredTime: e.preferredTime,
    preferredDate: dateOnly(e.preferredDate),
    swapVehicleDetails: e.swapVehicleDetails,
    consentAt: e.consentAt,
    consentVersion: e.consentVersion,
    marketingOptIn: e.marketingOptIn,
    contactedAt: e.contactedAt,
    convertedAt: e.convertedAt,
    sale: e.saleOf,
    notes: e.notes.map((note) => ({
      id: note.id,
      content: note.content,
      author: note.author,
      createdAt: note.createdAt,
    })),
    history,
    updatedAt: e.updatedAt,
  };
}
