'use client';

import { MessageCircle, Phone } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { EnquiryStatusBadge } from '@/components/admin/badges';
import {
  Button,
  Card,
  dateOnly,
  dateTime,
  ErrorNotice,
  Field,
  inputClass,
  Loading,
  Notice,
  PageHeader,
} from '@/components/admin/ui';
import { adminPatch, adminPost } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import {
  type EnquiryDetail,
  type EnquiryStatus,
  SOURCE_LABEL,
  STATUS_LABEL,
  type TeamMember,
  TYPE_LABEL,
} from '@/lib/admin/types';
import { useAction, useAdminData } from '@/lib/admin/use-api';

const CHANNEL = { WHATSAPP: 'WhatsApp', PHONE: 'Phone call', EMAIL: 'Email' } as const;
const TIME = { MORNING: 'Morning', AFTERNOON: 'Afternoon', EVENING: 'Evening' } as const;

const HISTORY: Record<string, (m: Record<string, unknown> | null) => string> = {
  'enquiry.created': (m) => `Enquiry received (${String(m?.source ?? '').toLowerCase()})`,
  'enquiry.status_changed': (m) =>
    `Status: ${STATUS_LABEL[m?.from as EnquiryStatus] ?? m?.from} → ${STATUS_LABEL[m?.to as EnquiryStatus] ?? m?.to}`,
  'enquiry.assigned': (m) => (m?.to ? 'Assigned' : 'Unassigned'),
  'enquiry.follow_up_set': (m) =>
    m?.followUpAt ? `Follow-up set for ${dateTime(String(m.followUpAt))}` : 'Follow-up cleared',
};

/** `<input type="datetime-local">` value for an ISO time, in the browser's time zone. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/** ENQ-004 to ENQ-007, ENQ-010: one enquiry and everything done about it. */
export default function EnquiryPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const {
    data: e,
    setData,
    error,
    loading,
    reload,
  } = useAdminData<EnquiryDetail>(`/admin/enquiries/${id}`);
  const team = useAdminData<TeamMember[]>(can('SUPER_ADMIN') ? '/admin/users' : null);
  const action = useAction();
  const [note, setNote] = useState('');
  const [followUp, setFollowUp] = useState<string | null>(null);

  if (loading && !e) return <Loading />;
  if (error || !e) return <Notice tone="error">{error?.message ?? 'Enquiry not found'}</Notice>;

  const update = async (request: () => Promise<{ data: EnquiryDetail }>) => {
    const result = await action.run(request);
    if (result) setData(result.data);
    return result;
  };
  const addNote = async (event: FormEvent) => {
    event.preventDefault();
    const result = await action.run(() =>
      adminPost(`/admin/enquiries/${id}/notes`, { content: note }),
    );
    if (result) {
      setNote('');
      reload();
    }
  };
  const phoneDigits = e.customer.phone.replace(/\D/g, '');
  const anonymised = Boolean(e.customer.anonymizedAt);
  const followUpValue = followUp ?? toLocalInput(e.followUpAt);

  return (
    <>
      <PageHeader
        title={`Enquiry ${e.reference}`}
        description={`${TYPE_LABEL[e.enquiryType]} · ${SOURCE_LABEL[e.source]} · received ${dateTime(e.createdAt)}`}
        actions={<EnquiryStatusBadge status={e.status} />}
      />
      <ErrorNotice error={action.error} />

      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="flex flex-col gap-6">
          <Card title="Customer">
            <p className="text-title">
              <Link
                href={`/admin/customers/${e.customer.id}`}
                className="text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
              >
                {e.customer.fullName}
              </Link>
            </p>
            {!anonymised && (
              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${e.customer.phone}`}
                  className="inline-flex items-center gap-2 pressable rounded-full bg-surface px-3.5 py-1.5 font-ui text-body-sm font-semibold shadow-card hover:shadow-lift"
                >
                  <Phone aria-hidden size={16} /> {e.customer.phone}
                </a>
                <a
                  href={`https://wa.me/${phoneDigits}`}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-2 pressable rounded-full bg-surface px-3.5 py-1.5 font-ui text-body-sm font-semibold shadow-card hover:shadow-lift"
                >
                  <MessageCircle aria-hidden size={16} /> WhatsApp
                </a>
                {e.customer.email && (
                  <a
                    href={`mailto:${e.customer.email}`}
                    className="inline-flex items-center pressable rounded-full bg-surface px-3.5 py-1.5 font-ui text-body-sm font-semibold shadow-card hover:shadow-lift"
                  >
                    {e.customer.email}
                  </a>
                )}
              </div>
            )}
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-body-sm">
              <dt className="text-ink-muted">Prefers</dt>
              <dd>
                {[
                  e.preferredChannel && CHANNEL[e.preferredChannel],
                  e.preferredTime && TIME[e.preferredTime],
                ]
                  .filter(Boolean)
                  .join(', ') || '—'}
              </dd>
              {e.preferredDate && (
                <>
                  <dt className="text-ink-muted">Preferred date</dt>
                  <dd>{dateOnly(e.preferredDate)}</dd>
                </>
              )}
              {e.swapVehicleDetails && (
                <>
                  <dt className="text-ink-muted">Car to swap</dt>
                  <dd>{e.swapVehicleDetails}</dd>
                </>
              )}
              <dt className="text-ink-muted">Consent</dt>
              <dd>
                {e.consentAt
                  ? `Given ${dateTime(e.consentAt)} (policy ${e.consentVersion})`
                  : 'Logged by staff'}
              </dd>
              <dt className="text-ink-muted">Marketing</dt>
              <dd>{e.marketingOptIn ? 'Opted in' : 'No'}</dd>
            </dl>
          </Card>

          <Card title="Message">
            {e.vehicle && (
              <p className="text-body-sm">
                About{' '}
                <Link
                  href={`/admin/vehicles/${e.vehicle.id}`}
                  className="text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
                >
                  {e.vehicle.title}
                </Link>{' '}
                (<span className="font-mono">{e.vehicle.stockNumber}</span>)
              </p>
            )}
            <p className="text-body whitespace-pre-line">{e.message}</p>
          </Card>

          <Card title="Notes">
            {e.notes.length === 0 && <p className="text-body-sm text-ink-muted">No notes yet.</p>}
            <ul className="flex flex-col gap-3">
              {e.notes.map((n) => (
                <li key={n.id} className="rounded-lg bg-surface-sky/70 p-3">
                  <p className="text-body whitespace-pre-line">{n.content}</p>
                  <p className="mt-1 text-caption text-ink-muted">
                    {n.author.name} · {dateTime(n.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
            <form onSubmit={addNote} className="flex flex-col gap-2">
              <Field label="Add a note" hint="Only staff see notes.">
                <textarea
                  rows={3}
                  required
                  value={note}
                  onChange={(ev) => setNote(ev.target.value)}
                  className={inputClass}
                />
              </Field>
              <Button
                type="submit"
                variant="navy"
                disabled={action.busy || !note.trim()}
                className="self-start"
              >
                Add note
              </Button>
            </form>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card title="Progress">
            <Field label="Status">
              <select
                value={e.status}
                disabled={action.busy}
                onChange={(ev) =>
                  update(() =>
                    adminPatch<EnquiryDetail>(`/admin/enquiries/${id}/status`, {
                      status: ev.target.value,
                    }),
                  )
                }
                className={inputClass}
              >
                {Object.entries(STATUS_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            {can('SUPER_ADMIN') ? (
              <Field label="Assigned to">
                <select
                  value={e.assignedTo?.id ?? ''}
                  disabled={action.busy}
                  onChange={(ev) =>
                    update(() =>
                      adminPatch<EnquiryDetail>(`/admin/enquiries/${id}/assign`, {
                        assignedToId: ev.target.value || null,
                      }),
                    )
                  }
                  className={inputClass}
                >
                  <option value="">Unassigned</option>
                  {team.data
                    ?.filter((u) => u.isActive || u.id === e.assignedTo?.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                </select>
              </Field>
            ) : (
              <p className="text-body-sm">Assigned to {e.assignedTo?.name ?? 'nobody yet'}</p>
            )}
            <form
              className="flex flex-col gap-2"
              onSubmit={async (ev) => {
                ev.preventDefault();
                const result = await update(() =>
                  adminPatch<EnquiryDetail>(`/admin/enquiries/${id}/follow-up`, {
                    followUpAt: followUpValue ? new Date(followUpValue).toISOString() : null,
                  }),
                );
                if (result) setFollowUp(null);
              }}
            >
              <Field label="Follow up on" error={action.error?.fieldError('followUpAt')}>
                <input
                  type="datetime-local"
                  value={followUpValue}
                  onChange={(ev) => setFollowUp(ev.target.value)}
                  className={inputClass}
                />
              </Field>
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={action.busy}>
                  {followUpValue ? 'Save follow-up' : 'Clear follow-up'}
                </Button>
              </div>
            </form>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-body-sm">
              <dt className="text-ink-muted">First contact</dt>
              <dd>{dateTime(e.contactedAt)}</dd>
              <dt className="text-ink-muted">Converted</dt>
              <dd>{dateTime(e.convertedAt)}</dd>
              {e.sale && (
                <>
                  <dt className="text-ink-muted">Sale</dt>
                  <dd className="font-mono">{e.sale.stockNumber}</dd>
                </>
              )}
            </dl>
          </Card>

          <Card title="History">
            <ol className="flex flex-col gap-2 text-body-sm">
              {e.history.map((h, index) => (
                <li key={index}>
                  {(HISTORY[h.action] ?? (() => h.action))(h.metadata)}
                  <span className="block text-caption text-ink-muted">
                    {dateTime(h.createdAt)}
                    {h.user && ` · ${h.user.name}`}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
