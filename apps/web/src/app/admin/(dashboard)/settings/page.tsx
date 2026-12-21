'use client';

import { Plus, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { type FormEvent, type ReactNode, useState } from 'react';
import {
  Button,
  Card,
  dateTime,
  ErrorNotice,
  Field,
  inputClass,
  Loading,
  Notice,
  PageHeader,
  Table,
  td,
  th,
} from '@/components/admin/ui';
import { AdminApiError, adminPatch } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import { useAdminData } from '@/lib/admin/use-api';

interface RateStatus {
  rate: number | null;
  setAt: string | null;
  setBy: { id: string; name: string } | null;
  stale: boolean;
}

interface Settings {
  dealershipName: string | null;
  phone: string | null;
  whatsappNumber: string | null;
  email: string | null;
  address: string | null;
  businessHours: { label: string; hours: string }[];
  socialLinks: Record<string, string>;
  homepageHero: { headline: string; subheadline?: string } | null;
  aboutText: string | null;
  logoSubtitle: { text: string; italic: boolean };
  customerRetentionMonths: number;
  soldSitemapDays: number;
  soldGoneDays: number;
  privacyPolicyVersion: string;
  usdRate: RateStatus;
}

const SOCIAL = [
  ['facebook', 'Facebook'],
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['youtube', 'YouTube'],
  ['x', 'X (Twitter)'],
] as const;

/**
 * One section of the settings page: its own form, its own Save, so saving the opening hours
 * never resends the exchange rate.
 */
function Section({
  title,
  description,
  onSave,
  primary = false,
  children,
}: {
  title: string;
  description?: ReactNode;
  onSave: () => Promise<void>;
  primary?: boolean;
  children: (error: AdminApiError | null) => ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AdminApiError | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await onSave();
      setSaved(true);
    } catch (e) {
      setError(e instanceof AdminApiError ? e : new AdminApiError(0, (e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={title}>
      {description && <p className="-mt-2 text-body-sm text-ink-muted">{description}</p>}
      <form onSubmit={submit} onChange={() => setSaved(false)} className="flex flex-col gap-4">
        <ErrorNotice error={error} />
        {children(error)}
        <div className="flex items-center gap-3">
          <Button type="submit" variant={primary ? 'primary' : 'navy'} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
          {saved && (
            <span role="status" className="text-body-sm text-success">
              Saved.
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

/** CMS-001, CMS-002, CMS-005, CMS-008: dealership settings. Super Admin only. */
export default function SettingsPage() {
  const { can } = useSession();
  const { data, setData, error, loading } = useAdminData<Settings>(
    can('SUPER_ADMIN') ? '/admin/settings' : null,
  );
  const history = useAdminData<{ rate: number; setAt: string; setBy: { name: string } | null }[]>(
    can('SUPER_ADMIN') ? '/admin/settings/usd-rate/history' : null,
  );

  if (!can('SUPER_ADMIN'))
    return <Notice tone="error">Only a Super Admin can change settings.</Notice>;
  if (loading && !data) return <Loading />;
  if (error || !data)
    return <Notice tone="error">{error?.message ?? 'Could not load settings'}</Notice>;
  return (
    <SettingsForms
      settings={data}
      onSaved={setData}
      history={history.data ?? []}
      reloadHistory={history.reload}
    />
  );
}

function SettingsForms({
  settings,
  onSaved,
  history,
  reloadHistory,
}: {
  settings: Settings;
  onSaved: (s: Settings) => void;
  history: { rate: number; setAt: string; setBy: { name: string } | null }[];
  reloadHistory: () => void;
}) {
  const save = async (body: Record<string, unknown>) => {
    const { data } = await adminPatch<Settings>('/admin/settings', body);
    onSaved(data);
  };
  const blankToNull = (value: string) => (value.trim() ? value.trim() : null);

  const [contact, setContact] = useState({
    dealershipName: settings.dealershipName ?? '',
    phone: settings.phone ?? '',
    whatsappNumber: settings.whatsappNumber ?? '',
    email: settings.email ?? '',
    address: settings.address ?? '',
  });
  const [hours, setHours] = useState(settings.businessHours);
  const [social, setSocial] = useState<Record<string, string>>(settings.socialLinks);
  const [hero, setHero] = useState({
    headline: settings.homepageHero?.headline ?? '',
    subheadline: settings.homepageHero?.subheadline ?? '',
  });
  const [about, setAbout] = useState(settings.aboutText ?? '');
  const [subtitle, setSubtitle] = useState(settings.logoSubtitle);
  const [rate, setRate] = useState('');
  const [periods, setPeriods] = useState({
    customerRetentionMonths: String(settings.customerRetentionMonths),
    soldSitemapDays: String(settings.soldSitemapDays),
    soldGoneDays: String(settings.soldGoneDays),
  });
  const status = settings.usdRate;

  return (
    <>
      <PageHeader
        title="Settings"
        description="What the website shows about the dealership. Changes appear on the site within a minute."
      />

      <Section
        title="Exchange rate (naira per US dollar)"
        primary
        description="Prices are in US dollars. The website shows a naira equivalent only while this rate is less than 7 days old."
        onSave={async () => {
          await save({ usdRate: Number(rate) });
          setRate('');
          reloadHistory();
        }}
      >
        {(error) => (
          <>
            {status.rate ? (
              <Notice tone={status.stale ? 'warning' : 'success'}>
                ₦{status.rate.toLocaleString('en-NG')} per $1, set {dateTime(status.setAt)}
                {status.setBy && ` by ${status.setBy.name}`}.{' '}
                {status.stale
                  ? 'It is more than 7 days old, so naira prices are hidden.'
                  : 'Naira prices are showing.'}
              </Notice>
            ) : (
              <Notice tone="warning">
                No rate set yet, so the website shows US dollar prices only.
              </Notice>
            )}
            <Field
              label="Today's rate"
              hint="For example 1600 means ₦1,600 = $1."
              error={error?.fieldError('usdRate')}
            >
              <input
                type="number"
                inputMode="decimal"
                min={100}
                max={10000}
                step="0.01"
                required
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                className={`${inputClass} max-w-48`}
              />
            </Field>
            {history.length > 0 && (
              <details>
                <summary className="cursor-pointer font-ui text-label text-link">
                  Earlier rates
                </summary>
                <div className="mt-2">
                  <Table>
                    <thead>
                      <tr>
                        <th className={th}>Rate</th>
                        <th className={th}>Set</th>
                        <th className={th}>By</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((h) => (
                        <tr key={h.setAt}>
                          <td className={`${td} tabular-nums`}>
                            ₦{h.rate?.toLocaleString('en-NG')}
                          </td>
                          <td className={td}>{dateTime(h.setAt)}</td>
                          <td className={td}>{h.setBy?.name ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              </details>
            )}
          </>
        )}
      </Section>

      <Section
        title="Contact details"
        description="Shown in the header, footer, contact page and WhatsApp buttons. Without a WhatsApp number the site offers the phone number instead."
        onSave={() =>
          save({
            dealershipName: contact.dealershipName.trim(),
            phone: contact.phone.trim(),
            whatsappNumber: blankToNull(contact.whatsappNumber),
            email: blankToNull(contact.email),
            address: contact.address.trim(),
          })
        }
      >
        {(error) => (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Dealership name" error={error?.fieldError('dealershipName')}>
              <input
                required
                value={contact.dealershipName}
                onChange={(e) => setContact({ ...contact, dealershipName: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field
              label="Phone"
              hint="With the country code, as it should appear."
              error={error?.fieldError('phone')}
            >
              <input
                required
                type="tel"
                value={contact.phone}
                onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field
              label="WhatsApp number"
              hint="The one number all WhatsApp buttons open."
              error={error?.fieldError('whatsappNumber')}
            >
              <input
                type="tel"
                value={contact.whatsappNumber}
                onChange={(e) => setContact({ ...contact, whatsappNumber: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Email" error={error?.fieldError('email')}>
              <input
                type="email"
                value={contact.email}
                onChange={(e) => setContact({ ...contact, email: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Address" error={error?.fieldError('address')} className="md:col-span-2">
              <input
                required
                value={contact.address}
                onChange={(e) => setContact({ ...contact, address: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        )}
      </Section>

      <Section
        title="Opening hours"
        description="Shown on the contact page, one line per row."
        onSave={() =>
          save({ businessHours: hours.filter((h) => h.label.trim() && h.hours.trim()) })
        }
      >
        {() => (
          <div className="flex flex-col gap-2">
            {hours.map((row, index) => (
              <div key={index} className="flex flex-wrap items-end gap-2">
                <Field label="Days" className="w-40">
                  <input
                    value={row.label}
                    placeholder="Mon–Fri"
                    onChange={(e) =>
                      setHours(
                        hours.map((h, i) => (i === index ? { ...h, label: e.target.value } : h)),
                      )
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Hours" className="min-w-40 flex-1">
                  <input
                    value={row.hours}
                    placeholder="9am–6pm"
                    onChange={(e) =>
                      setHours(
                        hours.map((h, i) => (i === index ? { ...h, hours: e.target.value } : h)),
                      )
                    }
                    className={inputClass}
                  />
                </Field>
                <Button
                  size="sm"
                  variant="danger"
                  aria-label={`Remove ${row.label || 'row'}`}
                  onClick={() => setHours(hours.filter((_, i) => i !== index))}
                >
                  <Trash2 aria-hidden size={14} />
                </Button>
              </div>
            ))}
            {hours.length < 7 && (
              <Button
                size="sm"
                className="self-start"
                onClick={() => setHours([...hours, { label: '', hours: '' }])}
              >
                <Plus aria-hidden size={14} /> Add a row
              </Button>
            )}
          </div>
        )}
      </Section>

      <Section
        title="Social media"
        description="Full https:// links. Leave a box empty to hide that network."
        onSave={() => save({ socialLinks: social })}
      >
        {(error) => (
          <div className="grid gap-4 md:grid-cols-2">
            {SOCIAL.map(([key, label]) => (
              <Field key={key} label={label} error={error?.fieldError(`socialLinks.${key}`)}>
                <input
                  type="url"
                  value={social[key] ?? ''}
                  placeholder={`https://${key === 'x' ? 'x' : key}.com/…`}
                  onChange={(e) => setSocial({ ...social, [key]: e.target.value })}
                  className={inputClass}
                />
              </Field>
            ))}
          </div>
        )}
      </Section>

      <Section
        title="Name under the logo"
        description="A small line under the OMO-OYE logo in the website header, so the name matches the seller's permit and licences. Leave it empty to go back to “Enterprise” in italics."
        onSave={() =>
          save({
            logoSubtitle: subtitle.text.trim()
              ? { text: subtitle.text.trim(), italic: subtitle.italic }
              : null,
          })
        }
      >
        {(error) => (
          <div className="flex flex-col gap-4">
            <Field
              label="Text"
              hint="Up to 40 characters, for example Enterprise."
              error={error?.fieldError('logoSubtitle.text')}
            >
              <input
                maxLength={40}
                value={subtitle.text}
                placeholder="Enterprise"
                onChange={(e) => setSubtitle({ ...subtitle, text: e.target.value })}
                className={`${inputClass} max-w-sm`}
              />
            </Field>
            <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 font-ui text-label">
              <input
                type="checkbox"
                checked={subtitle.italic}
                onChange={(e) => setSubtitle({ ...subtitle, italic: e.target.checked })}
                className="size-5 accent-brand-navy"
              />
              Show in italics
            </label>
            <div className="flex w-fit flex-col items-center rounded-lg bg-surface-sunken px-6 py-4">
              <span className="font-ui text-caption font-semibold text-ink-subtle">Preview</span>
              <Image
                src="/brand/omooye-logo-compact.png"
                alt=""
                width={105}
                height={64}
                className="mt-2 h-14 w-auto"
              />
              <span
                className={`mt-1 font-ui text-caption leading-none font-medium tracking-wide text-ink-subtle ${
                  !subtitle.text.trim() || subtitle.italic ? 'italic' : ''
                }`}
              >
                {subtitle.text.trim() || 'Enterprise'}
              </span>
            </div>
          </div>
        )}
      </Section>

      <Section
        title="Homepage hero"
        description="The big headline at the top of the homepage. Leave it empty to use the standard wording."
        onSave={() =>
          save({
            homepageHero: hero.headline.trim()
              ? {
                  headline: hero.headline.trim(),
                  subheadline: hero.subheadline.trim() || undefined,
                }
              : null,
          })
        }
      >
        {(error) => (
          <div className="flex flex-col gap-4">
            <Field
              label="Headline"
              hint="Up to 80 characters."
              error={error?.fieldError('homepageHero.headline')}
            >
              <input
                maxLength={80}
                value={hero.headline}
                placeholder="Cars from the USA, delivered to Nigeria"
                onChange={(e) => setHero({ ...hero, headline: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label="Text under it" error={error?.fieldError('homepageHero.subheadline')}>
              <textarea
                rows={2}
                maxLength={240}
                value={hero.subheadline}
                onChange={(e) => setHero({ ...hero, subheadline: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        )}
      </Section>

      <Section
        title="About page"
        description="Leave it empty to use the standard text. Separate paragraphs with a blank line."
        onSave={() => save({ aboutText: blankToNull(about) })}
      >
        {(error) => (
          <Field label="About OMO-OYE" error={error?.fieldError('aboutText')}>
            <textarea
              rows={8}
              maxLength={4000}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              className={inputClass}
            />
          </Field>
        )}
      </Section>

      <Section
        title="Data and listings"
        description={`Privacy policy version: ${settings.privacyPolicyVersion}. It changes only when the policy page's text changes.`}
        onSave={() =>
          save({
            customerRetentionMonths: Number(periods.customerRetentionMonths),
            soldSitemapDays: Number(periods.soldSitemapDays),
            soldGoneDays: Number(periods.soldGoneDays),
          })
        }
      >
        {(error) => (
          <div className="grid gap-4 md:grid-cols-3">
            <Field
              label="Anonymise customers after (months)"
              hint="With no contact in that time."
              error={error?.fieldError('customerRetentionMonths')}
            >
              <input
                type="number"
                min={6}
                max={120}
                required
                value={periods.customerRetentionMonths}
                onChange={(e) =>
                  setPeriods({ ...periods, customerRetentionMonths: e.target.value })
                }
                className={inputClass}
              />
            </Field>
            <Field
              label="Sold cars leave the sitemap after (days)"
              error={error?.fieldError('soldSitemapDays')}
            >
              <input
                type="number"
                min={1}
                max={365}
                required
                value={periods.soldSitemapDays}
                onChange={(e) => setPeriods({ ...periods, soldSitemapDays: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field
              label="Sold car pages are removed after (days)"
              error={error?.fieldError('soldGoneDays')}
            >
              <input
                type="number"
                min={30}
                max={3650}
                required
                value={periods.soldGoneDays}
                onChange={(e) => setPeriods({ ...periods, soldGoneDays: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
        )}
      </Section>
    </>
  );
}
