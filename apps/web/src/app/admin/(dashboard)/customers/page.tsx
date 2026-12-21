'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Badge,
  dateOnly,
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
import type { Customer } from '@/lib/admin/types';
import { useAdminData } from '@/lib/admin/use-api';

/** FR-014: customers, found by phone. Sales Representatives see their own (the API filters). */
export default function CustomersPage() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, error, loading } = useAdminData<Customer[]>(
    `/admin/customers${queryString({ search: query, page, limit: 20 })}`,
  );

  return (
    <>
      <PageHeader title="Customers" description="Everyone who has enquired, with their history." />
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(search.trim());
        }}
      >
        <label htmlFor="customer-search" className="sr-only">
          Search customers
        </label>
        <input
          id="customer-search"
          type="search"
          placeholder="Name, email or phone, then Enter"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={inputClass}
        />
      </form>
      {loading && !data ? (
        <Loading />
      ) : error ? (
        <Notice tone="error">{error.message}</Notice>
      ) : !data?.length ? (
        <Empty>No customers yet.</Empty>
      ) : (
        <Table>
          <thead>
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Phone</th>
              <th className={th}>Email</th>
              <th className={th}>Enquiries</th>
              <th className={th}>First contact</th>
              <th className={th}>Last activity</th>
            </tr>
          </thead>
          <tbody>
            {data.map((c) => (
              <tr key={c.id}>
                <td className={td}>
                  <Link
                    href={`/admin/customers/${c.id}`}
                    className="text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
                  >
                    {c.fullName}
                  </Link>
                  {c.anonymizedAt && (
                    <>
                      {' '}
                      <Badge>Anonymised</Badge>
                    </>
                  )}
                </td>
                <td className={`${td} font-mono`}>{c.anonymizedAt ? '—' : c.phone}</td>
                <td className={td}>{c.email ?? '—'}</td>
                <td className={`${td} tabular-nums`}>{c.enquiryCount}</td>
                <td className={td}>{dateOnly(c.firstContactAt)}</td>
                <td className={td}>{dateOnly(c.lastActivityAt)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pagination meta={meta} onPage={setPage} />
    </>
  );
}
