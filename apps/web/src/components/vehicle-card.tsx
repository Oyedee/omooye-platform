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
    <article className="group relative flex h-full flex-col rounded-xl bg-surface-raised p-2 shadow-card transition-shadow duration-200 ease-out hover:shadow-lift">
      <div className="photo-edge relative aspect-[4/3] overflow-hidden rounded-lg bg-surface-sunken">
        {vehicle.primaryImage ? (
          <VehicleImage
            src={vehicle.primaryImage.url}
            alt={vehicle.primaryImage.alt}
            fill
            sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
            priority={priority}
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : (
          <Car aria-hidden className="absolute inset-0 m-auto size-12 text-border-strong" />
        )}
        <div className="absolute top-3 left-3">
          <StatusBadge status={vehicle.availabilityStatus} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-3 pt-4 pb-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-title font-semibold">
            <Link href={`/vehicles/${vehicle.slug}`} className="after:absolute after:inset-0">
              {vehicle.title}
            </Link>
          </h3>
          <p className="text-body-sm text-ink-muted">{vehicleMeta(vehicle)}</p>
        </div>
        <p className="w-fit rounded-full bg-surface-sunken px-2 py-0.5 font-mono text-caption text-ink-muted">
          {vehicle.stockNumber}
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3">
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
              className="pressable relative z-10 flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-surface-sunken px-4 py-2 font-ui text-label font-semibold hover:bg-brand-navy hover:text-ink-on-navy"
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
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
