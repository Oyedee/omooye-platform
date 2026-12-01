import { Car, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { formatNgn, formatUsd, vehicleMeta } from '@/lib/format';
import { vehicleWhatsappText, whatsappLink } from '@/lib/site';
import { VehicleImage } from './vehicle-image';
import type { VehicleCard as Vehicle } from '@/lib/types';
import { Price } from './price';
import { StatusBadge } from './status-badge';
import { TrackedLink } from './tracked-link';

/** FR-002: photo, name, stock number, meta line, availability and price. */
export function VehicleCard({
  vehicle,
  priority = false,
  whatsappDigits = null,
}: {
  vehicle: Vehicle;
  priority?: boolean;
  /** FR-005: when set, cards for cars on sale get their own WhatsApp link. */
  whatsappDigits?: string | null;
}) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-lg bg-surface-raised shadow-card transition-shadow hover:shadow-lift">
      <div className="relative aspect-[4/3] bg-surface-sky">
        {vehicle.primaryImage ? (
          <VehicleImage
            src={vehicle.primaryImage.url}
            alt={vehicle.primaryImage.alt}
            fill
            sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
            priority={priority}
            className="object-cover"
          />
        ) : (
          <Car aria-hidden className="absolute inset-0 m-auto size-12 text-border-strong" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-title">
            <Link href={`/vehicles/${vehicle.slug}`} className="after:absolute after:inset-0">
              {vehicle.title}
            </Link>
          </h3>
          <StatusBadge status={vehicle.availabilityStatus} />
        </div>
        <p className="font-mono text-caption text-ink-muted">{vehicle.stockNumber}</p>
        <p className="text-body-sm text-ink-muted">{vehicleMeta(vehicle)}</p>
        <div className="mt-auto flex items-end justify-between gap-3">
          <Price {...vehicle} />
          {whatsappDigits && vehicle.availabilityStatus !== 'SOLD' && (
            // Above the card's full-size link, so it opens WhatsApp rather than the car page.
            <TrackedLink
              href={whatsappLink(
                whatsappDigits,
                vehicleWhatsappText(vehicle, formatUsd, formatNgn),
              )}
              event="WHATSAPP_CLICK"
              placement="LISTING_CARD"
              vehicleId={vehicle.id}
              aria-label={`Ask about the ${vehicle.title} on WhatsApp`}
              className="relative z-10 flex shrink-0 items-center gap-1 rounded-md border border-border-strong px-3 py-2 font-ui text-label font-semibold hover:border-brand-navy"
            >
              <MessageCircle aria-hidden size={18} />
              WhatsApp
            </TrackedLink>
          )}
        </div>
      </div>
    </article>
  );
}

export function VehicleGrid({
  vehicles,
  priorityCount = 0,
  whatsappDigits = null,
}: {
  vehicles: Vehicle[];
  priorityCount?: number;
  whatsappDigits?: string | null;
}) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {vehicles.map((vehicle, index) => (
        <li key={vehicle.id} className="flex">
          <div className="w-full">
            <VehicleCard
              vehicle={vehicle}
              priority={index < priorityCount}
              whatsappDigits={whatsappDigits}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
