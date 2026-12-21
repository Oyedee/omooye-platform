'use client';

import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { AdminApiError, adminDelete, adminPatch, adminPost } from '@/lib/admin/client';
import type { AdminVehicle } from '@/lib/admin/types';
import { Badge, Button, Card, ErrorNotice, Field, inputClass, Notice } from './ui';

/** The photo standards shot list (PRD FR-011, AM-05). */
const SHOTS = [
  'front three-quarter',
  'rear three-quarter',
  'left side',
  'right side',
  'dashboard and odometer',
  'front seats',
  'rear seats',
  'engine bay',
  'tyres',
  'visible damage',
];

interface Signature {
  uploadUrl: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  allowedFormats: string;
  maxBytes: number;
  altTextSuggestion: string;
}

/**
 * ADM-007, MED-002 to MED-008. Files go from the browser straight to Cloudinary with a
 * signature from the API; the API then checks each upload with Cloudinary and attaches it.
 */
export function ImageManager({
  vehicle,
  canEdit,
  onChange,
}: {
  vehicle: AdminVehicle;
  canEdit: boolean;
  onChange: (vehicle: AdminVehicle) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [shot, setShot] = useState(vehicle.images.length === 0 ? SHOTS[0]! : '');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<AdminApiError | null>(null);
  const images = vehicle.images;
  const locked = vehicle.listingStatus === 'ARCHIVED';

  async function act(action: () => Promise<{ data: AdminVehicle }>) {
    setBusy(true);
    setError(null);
    try {
      onChange((await action()).data);
    } catch (e) {
      setError(e instanceof AdminApiError ? e : new AdminApiError(0, (e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  async function upload(files: FileList) {
    setBusy(true);
    setError(null);
    try {
      const { data: sig } = await adminPost<Signature>('/admin/media/signature', {
        vehicleId: vehicle.id,
      });
      const list = [...files];
      for (const [index, file] of list.entries()) {
        setProgress(`Uploading ${index + 1} of ${list.length}: ${file.name}`);
        if (file.size > sig.maxBytes) {
          throw new AdminApiError(
            422,
            `${file.name} is larger than ${Math.round(sig.maxBytes / 1048576)} MB`,
          );
        }
        const form = new FormData();
        form.append('file', file);
        form.append('api_key', sig.apiKey);
        form.append('timestamp', String(sig.timestamp));
        form.append('signature', sig.signature);
        form.append('folder', sig.folder);
        form.append('allowed_formats', sig.allowedFormats);
        const response = await fetch(sig.uploadUrl, { method: 'POST', body: form });
        const uploaded = (await response.json().catch(() => null)) as {
          public_id?: string;
          error?: { message: string };
        } | null;
        if (!response.ok || !uploaded?.public_id) {
          throw new AdminApiError(
            response.status,
            `Cloudinary refused ${file.name}: ${uploaded?.error?.message ?? response.statusText}`,
          );
        }
        const label = shot ? `${sig.altTextSuggestion}${shot}` : undefined;
        const { data } = await adminPost<AdminVehicle>(`/admin/vehicles/${vehicle.id}/images`, {
          publicId: uploaded.public_id,
          altText: list.length > 1 && label ? `${label} ${index + 1}` : label,
        });
        onChange(data);
      }
    } catch (e) {
      setError(e instanceof AdminApiError ? e : new AdminApiError(0, (e as Error).message));
    } finally {
      setBusy(false);
      setProgress(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const move = (from: number, to: number) => {
    const ids = images.map((i) => i.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved!);
    return act(() =>
      adminPatch<AdminVehicle>(`/admin/vehicles/${vehicle.id}/images/reorder`, { imageIds: ids }),
    );
  };

  return (
    <Card title={`Photos (${images.length})`}>
      {images.length < 8 && (
        <Notice tone="warning">
          Listings sell better with at least 8 photos: front and rear three-quarters, both sides,
          dashboard and odometer, seats, engine bay, tyres and any damage.
        </Notice>
      )}
      <ErrorNotice error={error} />
      {progress && (
        <p role="status" className="text-body-sm text-ink-muted">
          {progress}
        </p>
      )}

      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={image.id}
              className="flex flex-col gap-2 rounded-lg bg-surface p-2 shadow-card"
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-surface-sunken">
                {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail */}
                <img
                  src={image.thumbnailUrl}
                  alt={image.altText ?? ''}
                  className="size-full object-cover"
                  loading="lazy"
                />
                {image.isPrimary && (
                  <span className="absolute top-1 left-1">
                    <Badge tone="info">Main photo</Badge>
                  </span>
                )}
              </div>
              <p className="line-clamp-2 text-caption text-ink-muted">
                {image.altText || 'No description'}
              </p>
              {canEdit && !locked && (
                <div className="flex flex-wrap gap-1">
                  <Button
                    size="sm"
                    aria-label="Move earlier"
                    disabled={busy || index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowLeft aria-hidden size={14} />
                  </Button>
                  <Button
                    size="sm"
                    aria-label="Move later"
                    disabled={busy || index === images.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowRight aria-hidden size={14} />
                  </Button>
                  {!image.isPrimary && (
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        act(() =>
                          adminPatch<AdminVehicle>(
                            `/admin/vehicles/${vehicle.id}/images/${image.id}/primary`,
                            {},
                          ),
                        )
                      }
                    >
                      <Star aria-hidden size={14} /> Main
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="danger"
                    aria-label="Remove photo"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm('Remove this photo? It is deleted from Cloudinary too.')) {
                        void act(() =>
                          adminDelete<AdminVehicle>(
                            `/admin/vehicles/${vehicle.id}/images/${image.id}`,
                          ),
                        );
                      }
                    }}
                  >
                    <Trash2 aria-hidden size={14} />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && !locked && (
        <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Field
            label="Which shot?"
            hint="Used for the photo's description, which helps search engines and screen readers."
          >
            <select value={shot} onChange={(e) => setShot(e.target.value)} className={inputClass}>
              <option value="">No description</option>
              {SHOTS.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
          </Field>
          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              id="photo-upload"
              onChange={(e) => e.target.files?.length && void upload(e.target.files)}
              disabled={busy}
            />
            <label
              htmlFor="photo-upload"
              className={`${busy ? 'pointer-events-none opacity-50' : ''} inline-flex cursor-pointer items-center gap-2 pressable min-h-11 rounded-full bg-surface px-5 py-2.5 font-ui text-label font-semibold shadow-card hover:shadow-lift`}
            >
              <ImagePlus aria-hidden size={18} />
              Upload photos
            </label>
          </div>
          <p className="text-body-sm text-ink-muted sm:col-span-2">
            JPG, PNG or WebP, up to 10 MB each. The first photo becomes the main one.
          </p>
        </div>
      )}
      {locked && (
        <p className="text-body-sm text-ink-muted">Restore this vehicle to change its photos.</p>
      )}
    </Card>
  );
}
