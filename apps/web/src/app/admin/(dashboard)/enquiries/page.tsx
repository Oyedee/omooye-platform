'use client';

import { ArrowLeftRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { EnquiryStatusBadge } from '@/components/admin/badges';
import {
  ButtonLink,
  dateTime,
  Empty,
  inputClass,
  Loading,
  Notice,
  PageHeader,
  Pagination,
  Table,
  td,
  th,
} from '@/components/admin/ui';
import { queryString } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import {
  type EnquirySummary,
  SOURCE_LABEL,
  STATUS_LABEL,
  type TeamMember,
  TYPE_LABEL,
} from '@/lib/admin/types';
import { useAdminData } from '@/lib/admin/use-api';

/** ENQ-010: the enquiry inbox. Sales Representatives see only theirs (the API filters). */
function EnquiriesList() {
  const { can } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const filters = {
    status: params.get('status') ?? '',
    source: params.get('source') ?? '',
    enquiryType: params.get('enquiryType') ?? '',
    hasSwapVehicle: params.get('hasSwapVehicle') ?? '',
    assignedTo: params.get('assignedTo') ?? '',
    search: params.get('search') ?? '',
  };
  const page = Number(params.get('page') ?? 1);
  const [searchText, setSearchText] = useState(filters.search);
  const team = useAdminData<TeamMember[]>(can('SUPER_ADMIN') ? '/admin/users' : null);
  const { data, meta, error, loading } = useAdminData<EnquirySummary[]>(
    `/admin/enquiries${queryString({ ...filters, page, limit: 20 })}`,
  );

  const setParams = (next: Partial<typeof filters> & { page?: number }) => {
    const merged = { ...filters, page: 1, ...next };
    router.replace(
      `${pathname}${queryString({ ...merged, page: merged.page === 1 ? undefined : merged.page })}`,
    );
  };
  const select = (key: keyof typeof filters, label: string, options: [string, string][]) => (
    <select
      aria-label={label}
      value={filters[key]}
      onChange={(e) => setParams({ [key]: e.target.value })}
      className={inputClass}
    >
      <option value="">{label}: any</option>
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );

  return (
    <>
      <PageHeader
        title="Enquiries"
        description={
          can('SALES_REPRESENTATIVE')
            ? 'Enquiries assigned to you.'
            : 'From the website, and logged by staff.'
        }
        actions={
          <ButtonLink href="/admin/enquiries/new" variant="primary">
            Log an enquiry
          </ButtonLink>
        }
      />
      <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
        <form
          role="search"
          className="md:col-span-3 lg:col-span-2"
          onSubmit={(e) => {
            e.preventDefault();
            setParams({ search: searchText.trim() });
          }}
        >
          <label htmlFor="enquiry-search" className="sr-only">
            Search
          </label>
          <input
            id="enquiry-search"
            type="search"
            placeholder="Reference, name, email or phone"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className={inputClass}
          />
        </form>
        {select('status', 'Status', Object.entries(STATUS_LABEL))}
        {select('source', 'Source', Object.entries(SOURCE_LABEL))}
        {select('enquiryType', 'Type', Object.entries(TYPE_LABEL))}
        {can('SUPER_ADMIN')
          ? select('assignedTo', 'Assigned', [
              ['unassigned', 'Unassigned'],
              ...(team.data ?? []).map((u) => [u.id, u.name] as [string, string]),
            ])
          : select('hasSwapVehicle', 'Swap', [['true', 'Has a car to swap']])}
      </div>

      {loading && !data ? (
        <Loading />
      ) : error ? (
        <Notice tone="error">{error.message}</Notice>
      ) : !data?.length ? (
        <Empty>No enquiries match.</Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Reference</th>
              <th className={th}>Customer</th>
              <th className={th}>About</th>
              <th className={th}>Source</th>
              <th className={th}>Status</th>
              <th className={th}>Assigned</th>
              <th className={th}>Received</th>
            </tr>
          </thead>
          <tbody>
            {data.map((e) => (
              <tr key={e.id}>
                <td className={td}>
                  <Link
                    href={`/admin/enquiries/${e.id}`}
                    className="font-mono text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
                  >
                    {e.reference}
                  </Link>
                </td>
                <td className={td}>
                  {e.customer.fullName}
                  <span className="block text-caption text-ink-muted">{e.customer.phone}</span>
                </td>
                <td className={td}>
                  {TYPE_LABEL[e.enquiryType]}
                  {e.hasSwapVehicle && (
                    <span className="ml-1 inline-flex items-center gap-1 text-caption text-warning">
                      <ArrowLeftRight aria-hidden size={12} /> Swap
                    </span>
                  )}
                  <span className="block text-caption text-ink-muted">
                    {e.vehicle?.title ?? 'General'}
                  </span>
                </td>
                <td className={td}>{SOURCE_LABEL[e.source]}</td>
                <td className={td}>
                  <EnquiryStatusBadge status={e.status} />
                  {e.followUpAt && (
                    <span className="block text-caption text-ink-muted">
                      Follow up {dateTime(e.followUpAt)}
                    </span>
                  )}
                </td>
                <td className={td}>
                  {e.assignedTo?.name ?? <span className="text-ink-muted">Unassigned</span>}
                </td>
                <td className={td}>{dateTime(e.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination meta={meta} onPage={(p) => setParams({ page: p })} />
    </>
  );
}

export default function EnquiriesPage() {
  return (
    <Suspense fallback={<Loading />}>
      <EnquiriesList />
    </Suspense>
  );
}
