'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { EnquiryStatusBadge } from '@/components/admin/badges';
import {
  Button,
  Card,
  dateOnly,
  dateTime,
  ErrorNotice,
  Loading,
  Notice,
  PageHeader,
  Table,
  td,
  th,
} from '@/components/admin/ui';
import { adminGet, adminPost } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import { type Customer, type EnquirySummary, SOURCE_LABEL, TYPE_LABEL } from '@/lib/admin/types';
import { useAction, useAdminData } from '@/lib/admin/use-api';

/** FR-014, ENQ-015: one customer, their enquiries, and the data-protection actions (AM-07). */
export default function CustomerPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const customer = useAdminData<Customer>(`/admin/customers/${id}`);
  const enquiries = useAdminData<EnquirySummary[]>(`/admin/customers/${id}/enquiries`);
  const action = useAction();

  if (customer.loading && !customer.data) return <Loading />;
  if (customer.error || !customer.data)
    return <Notice tone="error">{customer.error?.message ?? 'Customer not found'}</Notice>;
  const c = customer.data;

  async function exportData() {
    const result = await action.run(() => adminGet(`/admin/customers/${id}/export`));
    if (!result) return;
    const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `customer-${id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function anonymise() {
    if (
      !window.confirm(
        `Anonymise ${c.fullName}? Their name, phone, email, messages and notes are removed for good. Enquiry counts stay. This can't be undone.`,
      )
    )
      return;
    const result = await action.run(() => adminPost<Customer>(`/admin/customers/${id}/anonymise`));
    if (result) {
      customer.setData(result.data);
      enquiries.reload();
    }
  }

  return (
    <>
      <PageHeader
        title={c.fullName}
        description={
          c.anonymizedAt
            ? `Anonymised ${dateTime(c.anonymizedAt)}`
            : `${c.phone}${c.email ? ` · ${c.email}` : ''}`
        }
      />
      <ErrorNotice error={action.error} />
      <Card title="Summary">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-body-sm">
          <dt className="text-ink-muted">First contact</dt>
          <dd>{dateOnly(c.firstContactAt)}</dd>
          <dt className="text-ink-muted">Last activity</dt>
          <dd>{dateOnly(c.lastActivityAt)}</dd>
          <dt className="text-ink-muted">Enquiries</dt>
          <dd>{c.enquiryCount}</dd>
        </dl>
      </Card>

      <Card title="Enquiries">
        {enquiries.data?.length ? (
          <Table>
            <thead>
              <tr>
                <th className={th}>Reference</th>
                <th className={th}>Type</th>
                <th className={th}>Vehicle</th>
                <th className={th}>Source</th>
                <th className={th}>Status</th>
                <th className={th}>Received</th>
              </tr>
            </thead>
            <tbody>
              {enquiries.data.map((e) => (
                <tr key={e.id}>
                  <td className={td}>
                    <Link
                      href={`/admin/enquiries/${e.id}`}
                      className="font-mono text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
                    >
                      {e.reference}
                    </Link>
                  </td>
                  <td className={td}>{TYPE_LABEL[e.enquiryType]}</td>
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
          <p className="text-body-sm text-ink-muted">
            {enquiries.loading ? 'Loading…' : 'No enquiries you can see.'}
          </p>
        )}
      </Card>

      {can('SUPER_ADMIN') && (
        <Card title="Data protection">
          <p className="text-body-sm text-ink-muted">
            Under the Nigeria Data Protection Act, customers can ask for a copy of their data or for
            it to be removed. Both actions are recorded in the audit log.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={exportData} disabled={action.busy}>
              Download their data (JSON)
            </Button>
            {!c.anonymizedAt && (
              <Button variant="danger" onClick={anonymise} disabled={action.busy}>
                Anonymise
              </Button>
            )}
          </div>
        </Card>
      )}
    </>
  );
}
