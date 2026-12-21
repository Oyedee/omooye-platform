'use client';

import { useState } from 'react';
import { localDate } from '@/lib/dates';
import { adminPatch, adminPost, queryString } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import type { AdminVehicle, EnquirySummary } from '@/lib/admin/types';
import { useAction, useAdminData } from '@/lib/admin/use-api';
import { AvailabilityBadge, ListingBadge } from './badges';
import { Button, Card, dateOnly, Field, inputClass, Notice } from './ui';

type Result = { data: AdminVehicle; warnings?: { code: string; message: string }[] };

const tomorrow = () => localDate(1);
const today = () => localDate();

/**
 * Listing and availability actions (VEH-007 to VEH-010, AM-12, AM-13). Only the moves the
 * API allows for the current state and role are offered.
 */
export function VehicleActions({
  vehicle,
  onChange,
}: {
  vehicle: AdminVehicle;
  onChange: (v: AdminVehicle) => void;
}) {
  const { can } = useSession();
  const { busy, error, run } = useAction();
  const [warnings, setWarnings] = useState<string[]>([]);
  const [mode, setMode] = useState<'reserve' | 'sell' | 'reverse' | null>(null);
  const [reservedUntil, setReservedUntil] = useState(tomorrow());
  const [soldAt, setSoldAt] = useState(today());
  const [soldEnquiryId, setSoldEnquiryId] = useState('');
  const [reason, setReason] = useState('');
  const enquiries = useAdminData<EnquirySummary[]>(
    mode === 'sell' ? `/admin/enquiries${queryString({ vehicleId: vehicle.id, limit: 50 })}` : null,
  );

  const isInventory = can('SUPER_ADMIN', 'INVENTORY_MANAGER');
  const { listingStatus: listing, availabilityStatus: availability } = vehicle;
  const archived = listing === 'ARCHIVED';

  async function go(action: () => Promise<Result>) {
    const result = await run(action);
    if (result) {
      onChange(result.data);
      setWarnings(result.warnings?.map((w) => w.message) ?? []);
      setMode(null);
    }
  }
  const post = (path: string) => () =>
    adminPost<AdminVehicle>(`/admin/vehicles/${vehicle.id}/${path}`);
  const status = (body: Record<string, unknown>) => () =>
    adminPatch<AdminVehicle>(`/admin/vehicles/${vehicle.id}/status`, body);

  return (
    <Card title="Status">
      <div className="flex flex-wrap items-center gap-2">
        <ListingBadge status={listing} />
        <AvailabilityBadge status={availability} />
        {vehicle.isFeatured && (
          <span className="text-body-sm text-warning">Featured on the homepage</span>
        )}
        {vehicle.reservedUntil && (
          <span className="text-body-sm text-ink-muted">
            Reserved until {dateOnly(vehicle.reservedUntil)}
          </span>
        )}
        {vehicle.soldAt && (
          <span className="text-body-sm text-ink-muted">Sold {dateOnly(vehicle.soldAt)}</span>
        )}
      </div>

      {error && (
        <Notice tone="error">
          {error.message}
          {error.errors.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {error.errors.map((e) => (
                <li key={e.field}>{e.message}</li>
              ))}
            </ul>
          )}
        </Notice>
      )}
      {warnings.map((w) => (
        <Notice key={w} tone="warning">
          {w}
        </Notice>
      ))}

      {!isInventory ? (
        <p className="text-body-sm text-ink-muted">
          Inventory Managers and Super Admins change listings and availability.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {(listing === 'DRAFT' || listing === 'UNPUBLISHED') && (
              <Button variant="primary" disabled={busy} onClick={() => go(post('publish'))}>
                Publish
              </Button>
            )}
            {listing === 'PUBLISHED' && (
              <Button disabled={busy} onClick={() => go(post('unpublish'))}>
                Unpublish
              </Button>
            )}
            {listing === 'PUBLISHED' && availability !== 'SOLD' && (
              <Button
                disabled={busy}
                onClick={() =>
                  go(() =>
                    adminPatch<AdminVehicle>(`/admin/vehicles/${vehicle.id}/feature`, {
                      isFeatured: !vehicle.isFeatured,
                    }),
                  )
                }
              >
                {vehicle.isFeatured ? 'Remove from featured' : 'Feature on homepage'}
              </Button>
            )}
            {!archived && availability === 'AVAILABLE' && (
              <Button
                disabled={busy}
                onClick={() => setMode(mode === 'reserve' ? null : 'reserve')}
              >
                Reserve…
              </Button>
            )}
            {!archived && availability === 'RESERVED' && (
              <Button
                disabled={busy}
                onClick={() => go(status({ availabilityStatus: 'AVAILABLE' }))}
              >
                End reservation
              </Button>
            )}
            {!archived && availability !== 'SOLD' && (
              <Button
                variant="navy"
                disabled={busy}
                onClick={() => setMode(mode === 'sell' ? null : 'sell')}
              >
                Mark sold…
              </Button>
            )}
            {!archived && availability === 'SOLD' && can('SUPER_ADMIN') && (
              <Button
                disabled={busy}
                onClick={() => setMode(mode === 'reverse' ? null : 'reverse')}
              >
                Reverse sale…
              </Button>
            )}
            {archived ? (
              <Button disabled={busy} onClick={() => go(post('restore'))}>
                Restore
              </Button>
            ) : (
              <Button
                variant="danger"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      'Archive this vehicle? It disappears from the website and its link stops working. You can restore it later.',
                    )
                  ) {
                    void go(post('archive'));
                  }
                }}
              >
                Archive
              </Button>
            )}
          </div>

          {mode === 'reserve' && (
            <form
              className="flex flex-wrap items-end gap-3 rounded-lg bg-surface-sky/70 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                void go(
                  status({
                    availabilityStatus: 'RESERVED',
                    reservedUntil: new Date(`${reservedUntil}T23:59:00`).toISOString(),
                  }),
                );
              }}
            >
              <Field
                label="Reserved until"
                hint="No deposit is recorded. It becomes available again after this date."
              >
                <input
                  type="date"
                  min={today()}
                  required
                  value={reservedUntil}
                  onChange={(e) => setReservedUntil(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Button type="submit" variant="navy" disabled={busy}>
                Reserve
              </Button>
            </form>
          )}

          {mode === 'sell' && (
            <form
              className="grid gap-3 rounded-lg bg-surface-sky/70 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                void go(
                  status({
                    availabilityStatus: 'SOLD',
                    soldAt:
                      soldAt === today() ? undefined : new Date(`${soldAt}T12:00:00`).toISOString(),
                    soldEnquiryId: soldEnquiryId || undefined,
                  }),
                );
              }}
            >
              <Field label="Sale date">
                <input
                  type="date"
                  max={today()}
                  required
                  value={soldAt}
                  onChange={(e) => setSoldAt(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field
                label="Enquiry that led to the sale"
                hint="Optional. Counts toward the conversion rate."
              >
                <select
                  value={soldEnquiryId}
                  onChange={(e) => setSoldEnquiryId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">None</option>
                  {enquiries.data?.map((enquiry) => (
                    <option key={enquiry.id} value={enquiry.id}>
                      {enquiry.reference} · {enquiry.customer.fullName}
                    </option>
                  ))}
                </select>
              </Field>
              <Button type="submit" variant="navy" disabled={busy}>
                Mark sold
              </Button>
            </form>
          )}

          {mode === 'reverse' && (
            <form
              className="flex flex-wrap items-end gap-3 rounded-lg bg-surface-sky/70 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                void go(status({ availabilityStatus: 'AVAILABLE', reason }));
              }}
            >
              <Field
                label="Why is the sale reversed?"
                hint="Saved in the audit log."
                className="min-w-64 flex-1"
              >
                <input
                  required
                  minLength={5}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Button type="submit" variant="navy" disabled={busy}>
                Reverse sale
              </Button>
            </form>
          )}
        </div>
      )}
    </Card>
  );
}
