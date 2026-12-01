'use client';

import { useRouter } from 'next/navigation';
import { Card, Loading, Notice, PageHeader } from '@/components/admin/ui';
import { VehicleForm } from '@/components/admin/vehicle-form';
import { adminPost } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import type { AdminVehicle, Category, Make } from '@/lib/admin/types';
import { useAdminData } from '@/lib/admin/use-api';

/** ADM-005: creates a draft; photos and publishing follow on the vehicle's page. */
export default function NewVehiclePage() {
  const router = useRouter();
  const { can } = useSession();
  const makes = useAdminData<Make[]>('/admin/makes');
  const categories = useAdminData<Category[]>('/admin/categories');

  if (!can('SUPER_ADMIN', 'INVENTORY_MANAGER')) {
    return <Notice tone="error">Only Inventory Managers and Super Admins add vehicles.</Notice>;
  }
  return (
    <>
      <PageHeader
        title="Add a vehicle"
        description="It is saved as a draft. Add photos and publish it from the next page."
      />
      {makes.loading || categories.loading ? (
        <Loading />
      ) : makes.error || categories.error ? (
        <Notice tone="error">{(makes.error ?? categories.error)!.message}</Notice>
      ) : (
        <Card>
          <VehicleForm
            makes={makes.data ?? []}
            categories={categories.data ?? []}
            onSubmit={async (body) => {
              const { data } = await adminPost<AdminVehicle>('/admin/vehicles', body);
              router.push(`/admin/vehicles/${data.id}`);
            }}
          />
        </Card>
      )}
    </>
  );
}
