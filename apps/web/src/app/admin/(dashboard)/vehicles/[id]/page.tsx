'use client';

import { ExternalLink } from 'lucide-react';
import { useParams } from 'next/navigation';
import { ImageManager } from '@/components/admin/image-manager';
import { Card, dateTime, Loading, Notice, PageHeader } from '@/components/admin/ui';
import { VehicleActions } from '@/components/admin/vehicle-actions';
import { VehicleForm } from '@/components/admin/vehicle-form';
import { adminPatch } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import type { AdminVehicle, Category, Make } from '@/lib/admin/types';
import { useAdminData } from '@/lib/admin/use-api';

/** ADM-006: status, photos and details of one vehicle. */
export default function VehiclePage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const vehicle = useAdminData<AdminVehicle>(`/admin/vehicles/${id}`);
  const makes = useAdminData<Make[]>('/admin/makes');
  const categories = useAdminData<Category[]>('/admin/categories');
  const canEdit = can('SUPER_ADMIN', 'INVENTORY_MANAGER');

  if (vehicle.loading && !vehicle.data) return <Loading />;
  if (vehicle.error || !vehicle.data)
    return <Notice tone="error">{vehicle.error?.message ?? 'Vehicle not found'}</Notice>;
  const v = vehicle.data;
  const archived = v.listingStatus === 'ARCHIVED';

  return (
    <>
      <PageHeader
        title={v.title}
        description={
          <>
            <span className="font-mono">{v.stockNumber}</span> · added {dateTime(v.createdAt)}
            {v.createdBy && ` by ${v.createdBy.name}`} · last changed {dateTime(v.updatedAt)}
            {v.updatedBy && ` by ${v.updatedBy.name}`}
          </>
        }
        actions={
          v.listingStatus === 'PUBLISHED' && (
            <a
              href={`/vehicles/${v.slug}`}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-2 font-ui text-label text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
            >
              <ExternalLink aria-hidden size={16} />
              View on website
            </a>
          )
        }
      />
      <VehicleActions vehicle={v} onChange={vehicle.setData} />
      <ImageManager vehicle={v} canEdit={canEdit} onChange={vehicle.setData} />
      <Card title="Details">
        {archived && (
          <Notice tone="warning">Archived vehicles can&apos;t be edited. Restore it first.</Notice>
        )}
        {makes.data && categories.data ? (
          <VehicleForm
            vehicle={v}
            makes={makes.data}
            categories={categories.data}
            readOnly={!canEdit || archived}
            onSubmit={async (body) => {
              const { data } = await adminPatch<AdminVehicle>(`/admin/vehicles/${v.id}`, body);
              vehicle.setData(data);
            }}
          />
        ) : (
          <Loading />
        )}
      </Card>
    </>
  );
}
