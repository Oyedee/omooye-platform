'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { EnquiryStatusBadge } from '@/components/admin/badges';
import {
  ButtonLink,
  Card,
  dateTime,
  Loading,
  Notice,
  PageHeader,
  Table,
  td,
  th,
} from '@/components/admin/ui';
import { adminGet } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import { type EnquirySummary, SOURCE_LABEL } from '@/lib/admin/types';
import { useAdminData } from '@/lib/admin/use-api';

/** Counts from the list endpoints' totals (limit=1), so no extra API is needed yet. */
const COUNTS = [
  {
    key: 'published',
    label: 'Published',
    href: '/admin/vehicles?listingStatus=PUBLISHED',
    path: '/admin/vehicles?limit=1&listingStatus=PUBLISHED',
  },
  {
    key: 'drafts',
    label: 'Drafts',
    href: '/admin/vehicles?listingStatus=DRAFT',
    path: '/admin/vehicles?limit=1&listingStatus=DRAFT',
  },
  {
    key: 'reserved',
    label: 'Reserved',
    href: '/admin/vehicles?availabilityStatus=RESERVED',
    path: '/admin/vehicles?limit=1&availabilityStatus=RESERVED',
  },
  {
    key: 'newEnquiries',
    label: 'New enquiries',
    href: '/admin/enquiries?status=NEW',
    path: '/admin/enquiries?limit=1&status=NEW',
  },
  {
    key: 'followUps',
    label: 'To follow up',
    href: '/admin/enquiries?status=FOLLOW_UP',
    path: '/admin/enquiries?limit=1&status=FOLLOW_UP',
  },
] as const;

/** ADM-003. Fuller charts arrive with the analytics epic. */
export default function OverviewPage() {
  const { user, can } = useSession();
  const [counts, setCounts] = useState<Record<string, number | null>>({});
  const recent = useAdminData<EnquirySummary[]>('/admin/enquiries?limit=5');
  const rate = useAdminData<{ rate: number | null; setAt: string | null; stale: boolean }>(
    '/admin/settings/usd-rate',
  );

  useEffect(() => {
    const controller = new AbortController();
    for (const count of COUNTS) {
      adminGet(count.path, controller.signal)
        .then(({ meta }) => setCounts((c) => ({ ...c, [count.key]: meta?.total ?? 0 })))
        .catch(() => setCounts((c) => ({ ...c, [count.key]: null })));
    }
    return () => controller.abort();
  }, []);

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.name.split(' ')[0]}`}
        description={
          can('SALES_REPRESENTATIVE')
            ? 'Your enquiries and the stock you can offer.'
            : 'Stock and enquiries at a glance.'
        }
        actions={
          can('SUPER_ADMIN', 'INVENTORY_MANAGER') ? (
            <ButtonLink href="/admin/vehicles/new" variant="primary">
              Add a vehicle
            </ButtonLink>
          ) : (
            <ButtonLink href="/admin/enquiries/new" variant="primary">
              Log an enquiry
            </ButtonLink>
          )
        }
      />

      {/* CMS-008: naira prices disappear from the website when the rate is older than 7 days. */}
      {rate.data?.stale && (
        <Notice tone="warning">
          {rate.data.rate
            ? `The exchange rate was set ${dateTime(rate.data.setAt)}, more than 7 days ago, so the website shows US dollar prices only.`
            : 'No exchange rate is set, so the website shows US dollar prices only.'}{' '}
          {can('SUPER_ADMIN') ? (
            <Link
              href="/admin/settings"
              className="text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
            >
              Set today&apos;s rate
            </Link>
          ) : (
            'Ask a Super Admin to set today’s rate.'
          )}
        </Notice>
      )}

      <ul className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {COUNTS.map((count) => (
          <li key={count.key}>
            <Link
              href={count.href}
              className="flex h-full flex-col gap-1 pressable rounded-xl bg-surface-raised p-5 shadow-card hover:shadow-lift"
            >
              <span className="font-display text-display-lg tabular-nums">
                {counts[count.key] === undefined ? '…' : (counts[count.key] ?? '—')}
              </span>
              <span className="text-body-sm text-ink-muted">{count.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <Card
        title={can('SALES_REPRESENTATIVE') ? 'Your latest enquiries' : 'Latest enquiries'}
        actions={
          <ButtonLink href="/admin/enquiries" size="sm">
            All enquiries
          </ButtonLink>
        }
      >
        {recent.loading ? (
          <Loading />
        ) : recent.error ? (
          <Notice tone="error">{recent.error.message}</Notice>
        ) : recent.data?.length ? (
          <Table>
            <thead>
              <tr>
                <th className={th}>Reference</th>
                <th className={th}>Customer</th>
                <th className={th}>Vehicle</th>
                <th className={th}>Source</th>
                <th className={th}>Status</th>
                <th className={th}>Received</th>
              </tr>
            </thead>
            <tbody>
              {recent.data.map((e) => (
                <tr key={e.id}>
                  <td className={td}>
                    <Link
                      href={`/admin/enquiries/${e.id}`}
                      className="font-mono text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
                    >
                      {e.reference}
                    </Link>
                  </td>
                  <td className={td}>{e.customer.fullName}</td>
                  <td className={td}>{e.vehicle?.title ?? 'General'}</td>
                  <td className={td}>{SOURCE_LABEL[e.source]}</td>
                  <td className={td}>
                    <EnquiryStatusBadge status={e.status} />
                  </td>
                  <td className={td}>{dateTime(e.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <p className="text-body text-ink-muted">No enquiries yet.</p>
        )}
      </Card>
    </>
  );
}
