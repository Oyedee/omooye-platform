/** Calls the browser makes to the API directly, so rate limits see each visitor's own address. */

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export type Placement =
  'HOMEPAGE' | 'LISTING_CARD' | 'VEHICLE_DETAIL' | 'CONTACT' | 'IMPORT_CALCULATOR';
export type EventType = 'VEHICLE_VIEW' | 'WHATSAPP_CLICK' | 'PHONE_CLICK';

const VISITOR_KEY = 'omooye_vid';

/** A random ID kept in this browser. The API stores only a hash of it that changes daily (AM-11). */
function visitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID().replace(/-/g, '');
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    // Private mode or storage blocked: count this page load on its own.
    return crypto.randomUUID().replace(/-/g, '');
  }
}

/** Fire-and-forget; `keepalive` lets it finish while the browser opens WhatsApp or the dialler. */
export function trackEvent(event: { type: EventType; vehicleId?: string; placement?: Placement }) {
  try {
    void fetch(`${API_URL}/analytics/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        ...event,
        visitorId: visitorId(),
        path: location.pathname,
        referrer: document.referrer || undefined,
      }),
    }).catch(() => undefined);
  } catch {
    // Analytics must never break the page.
  }
}

export interface FieldError {
  field: string;
  message: string;
}

export type EnquiryResult =
  { ok: true; reference: string | null } | { ok: false; message: string; errors: FieldError[] };

export async function submitEnquiry(
  body: Record<string, unknown>,
  idempotencyKey: string,
): Promise<EnquiryResult> {
  try {
    const response = await fetch(`${API_URL}/enquiries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(body),
    });
    const json = (await response.json().catch(() => null)) as {
      message?: string;
      errors?: FieldError[];
      data?: { reference: string | null };
    } | null;
    if (response.ok) return { ok: true, reference: json?.data?.reference ?? null };
    if (response.status === 429) {
      return {
        ok: false,
        message:
          'You have sent several enquiries in a short time. Please wait a minute and try again.',
        errors: [],
      };
    }
    return {
      ok: false,
      message: json?.message ?? 'Something went wrong. Please try again.',
      errors: json?.errors ?? [],
    };
  } catch {
    return {
      ok: false,
      message: 'We could not reach our server. Check your connection and try again.',
      errors: [],
    };
  }
}
