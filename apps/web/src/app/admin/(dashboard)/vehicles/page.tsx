'use client';

import { Car, Star } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AvailabilityBadge, ListingBadge } from '@/components/admin/badges';
import {
  ButtonLink,
  Empty,
  inputClass,
  Loading,
  money,
  Notice,
  PageHeader,
  Pagination,
  Table,
  td,
  th,
} from '@/components/admin/ui';
import { queryString } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import { type AdminVehicleSummary, AVAILABILITY_LABEL, LISTING_LABEL } from '@/lib/admin/types';
import { useAdminData } from '@/lib/admin/use-api';

/** ADM-004: every vehicle in every state, filtered through the URL so views can be shared. */
function VehiclesTable() {
  const { can } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const listingStatus = params.get('listingStatus') ?? '';
  const availabilityStatus = params.get('availabilityStatus') ?? '';
  const search = params.get('search') ?? '';
  const page = Number(params.get('page') ?? 1);
  const [searchText, setSearchText] = useState(search);

  const { data, meta, error, loading } = useAdminData<AdminVehicleSummary[]>(
    `/admin/vehicles${queryString({ listingStatus, availabilityStatus, search, page, limit: 20 })}`,
  );

  const setParams = (next: Record<string, string | number>) => {
    const merged = { listingStatus, availabilityStatus, search, page: 1, ...next };
    router.replace(
      `${pathname}${queryString({ ...merged, page: merged.page === 1 ? undefined : merged.page })}`,
    );
  };

  return (
    <>
      <PageHeader
        title="Vehicles"
        description="Drafts, live listings, sold and archived cars."
        actions={
          can('SUPER_ADMIN', 'INVENTORY_MANAGER') && (
            <ButtonLink href="/admin/vehicles/new" variant="primary">
              Add a vehicle
            </ButtonLink>
          )
        }
      />

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ search: searchText.trim() });
        }}
        className="grid gap-3 sm:grid-cols-[1fr_auto_auto]"
      >
        <label className="sr-only" htmlFor="vehicle-search">
          Search
        </label>
        <input
          id="vehicle-search"
          type="search"
          placeholder="Title, stock number or VIN, then Enter"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          className={inputClass}
        />
        <select
          aria-label="Listing status"
          value={listingStatus}
          onChange={(e) => setParams({ listingStatus: e.target.value })}
          className={inputClass}
        >
          <option value="">Any listing status</option>
          {Object.entries(LISTING_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <select
          aria-label="Availability"
          value={availabilityStatus}
          onChange={(e) => setParams({ availabilityStatus: e.target.value })}
          className={inputClass}
        >
          <option value="">Any availability</option>
          {Object.entries(AVAILABILITY_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </form>

      {loading && !data ? (
        <Loading />
      ) : error ? (
        <Notice tone="error">{error.message}</Notice>
      ) : !data?.length ? (
        <Empty>No vehicles match.</Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Vehicle</th>
              <th className={th}>Stock</th>
              <th className={th}>Price</th>
              <th className={th}>Listing</th>
              <th className={th}>Availability</th>
              <th className={th}>Updated</th>
            </tr>
          </thead>
          <tbody>
            {data.map((v) => (
              <tr key={v.id}>
                <td className={td}>
                  <div className="flex items-center gap-3">
                    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-sunken">
                      {v.primaryImageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- small Cloudinary thumbnail
                        <img
                          src={v.primaryImageUrl}
                          alt=""
                          className="size-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <Car aria-hidden size={20} className="text-border-strong" />
                      )}
                    </div>
                    <div>
                      <Link
                        href={`/admin/vehicles/${v.id}`}
                        className="font-semibold text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
                      >
                        {v.title}
                      </Link>
                      <p className="text-caption text-ink-muted">
                        {v.category.name}
                        {v.isFeatured && (
                          <span className="ml-2 inline-flex items-center gap-1 text-warning">
                            <Star aria-hidden size={12} /> Featured
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </td>
                <td className={`${td} font-mono`}>{v.stockNumber}</td>
                <td className={`${td} tabular-nums`}>{money(v.price)}</td>
                <td className={td}>
                  <ListingBadge status={v.listingStatus} />
                </td>
                <td className={td}>
                  <AvailabilityBadge status={v.availabilityStatus} />
                </td>
                <td className={td}>{new Date(v.updatedAt).toLocaleDateString('en-GB')}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination meta={meta} onPage={(p) => setParams({ page: p })} />
    </>
  );
}

export default function VehiclesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <VehiclesTable />
    </Suspense>
  );
}
