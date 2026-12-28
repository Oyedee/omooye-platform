'use client';

import { Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import {
  Button,
  Card,
  ErrorNotice,
  Field,
  inputClass,
  Loading,
  Notice,
  PageHeader,
} from '@/components/admin/ui';
import { type AdminApiError, adminPatch } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import { useAction, useAdminData } from '@/lib/admin/use-api';
import type { FeeTier, ImportRates } from '@/lib/types';

type Unit = '$' | '%' | 'years';
/** [path in ImportRates, label, unit, hint] */
type Row = [path: string, label: string, unit: Unit, hint?: string];

const SECTIONS: { title: string; description: string; rows: Row[] }[] = [
  {
    title: 'Our service charge',
    description:
      'Added to every estimate. While both are 0, the calculator says the charge is quoted separately.',
    rows: [
      ['serviceFee', 'Flat charge', '$'],
      ['serviceFeePercent', 'Percentage of the car price', '%'],
    ],
  },
  {
    title: 'Trucking and US costs',
    description: 'From the pickup point to the US port.',
    rows: [
      ['trucking.under100', 'Under 100 miles', '$'],
      ['trucking.under500', '100 to 499 miles', '$'],
      ['trucking.under1000', '500 to 999 miles', '$'],
      ['trucking.over1000', '1,000 miles or more', '$'],
      ['exportDocsFee', 'Export papers and US customs filing', '$'],
      ['inspectionFee', 'Pre-purchase inspection', '$'],
    ],
  },
  {
    title: 'Ocean freight',
    description: 'Per vehicle, to Lagos. Container prices are for a shared container.',
    rows: [
      ['freight.roro.car', 'RORO: sedan or small car', '$'],
      ['freight.roro.suv', 'RORO: SUV or crossover', '$'],
      ['freight.roro.large', 'RORO: pickup, van or large SUV', '$'],
      ['freight.containerEast.car', 'Container, Georgia: sedan or small car', '$'],
      ['freight.containerEast.suv', 'Container, Georgia: SUV or crossover', '$'],
      ['freight.containerEast.large', 'Container, Georgia: pickup, van or large SUV', '$'],
      ['freight.containerWest.car', 'Container, California: sedan or small car', '$'],
      ['freight.containerWest.suv', 'Container, California: SUV or crossover', '$'],
      ['freight.containerWest.large', 'Container, California: pickup, van or large SUV', '$'],
      ['insurancePercent', 'Marine insurance', '%', 'Of the car price'],
    ],
  },
  {
    title: 'Duty and taxes',
    description: 'Check these with your clearing agent whenever Nigeria changes its tariff.',
    rows: [
      ['dutyPercent', 'Import duty', '%', 'Of the customs (CIF) value'],
      ['surchargePercent', 'Surcharge', '%', 'Of the import duty'],
      ['levyUsedPercent', 'Import levy, used cars', '%', 'Of the customs value'],
      ['levyNewPercent', 'Import levy, new cars', '%', 'Of the customs value'],
      ['greenTaxMidPercent', 'Green tax, 2.0L to 3.9L', '%', 'Of the customs value'],
      ['greenTaxLargePercent', 'Green tax, 4.0L and above', '%', 'Of the customs value'],
      ['etlsPercent', 'ECOWAS levy (ETLS)', '%', 'Of the customs value'],
      ['fobPercent', 'Customs FOB charge', '%', 'Of the value before freight and insurance'],
      ['vatPercent', 'VAT', '%', 'Of the customs value plus the charges above'],
      ['maxAgeYears', 'Age limit for used cars', 'years', 'Older cars show a warning. 0 is off.'],
    ],
  },
  {
    title: 'Port, clearing and delivery',
    description: 'Costs in Nigeria, entered in US dollars.',
    rows: [
      ['terminalFee', 'Terminal and shipping line charges', '$'],
      ['clearingAgentFee', 'Clearing agent', '$'],
      ['storagePerDay', 'Port storage per day', '$', 'After the free period'],
      ['deliveryLagos', 'Delivery in Lagos', '$'],
      ['deliveryOther', 'Delivery outside Lagos', '$'],
      ['registrationFee', 'Registration and plates', '$'],
    ],
  },
  {
    title: 'Auction fees',
    description: 'What the auction house charges on top of the winning bid.',
    rows: [
      ['auctionGateFee', 'Gate or service fee', '$'],
      ['auctionTitleFee', 'Title fee', '$'],
      ['auctionEnvironmentalFee', 'Environmental fee', '$'],
      ['auctionBuyerPercentFrom', 'Percentage buyer fee starts at a bid of', '$'],
      ['auctionBuyerPercent', 'Percentage buyer fee', '%'],
    ],
  },
];

type Draft = Record<string, string>;
type TierKey = 'auctionBuyerFees' | 'auctionBidFees';
interface TierDraft {
  id: number;
  from: string;
  fee: string;
}

/** Every single number in the rates, by its path ("freight.roro.car"). */
function flatten(rates: ImportRates): Draft {
  const out: Draft = {};
  const walk = (value: unknown, path: string) => {
    if (typeof value === 'number') out[path] = String(value);
    else if (value && typeof value === 'object' && !Array.isArray(value))
      for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key);
  };
  walk(rates, '');
  return out;
}

/** A blank or mistyped number is sent as null, so the API names the field to fix. */
const toNumber = (text: string) => {
  const cleaned = text.replace(/[,\s]/g, '');
  return cleaned === '' || Number.isNaN(Number(cleaned)) ? null : Number(cleaned);
};

function unflatten(draft: Draft): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, text] of Object.entries(draft)) {
    const keys = path.split('.');
    let target = out;
    for (const key of keys.slice(0, -1)) target = (target[key] ??= {}) as Record<string, unknown>;
    target[keys.at(-1)!] = toNumber(text);
  }
  return out;
}

const tierDrafts = (tiers: FeeTier[]): TierDraft[] =>
  tiers.map((tier, id) => ({ id, from: String(tier.from), fee: String(tier.fee) }));
const tierValues = (tiers: TierDraft[]) =>
  tiers.map((tier) => ({ from: toNumber(tier.from), fee: toNumber(tier.fee) }));

/** The import cost calculator's rates. Super Admin only. */
export default function ImportRatesPage() {
  const { can } = useSession();
  const allowed = can('SUPER_ADMIN');
  const { data, setData, error, loading } = useAdminData<{ importRates: ImportRates }>(
    allowed ? '/admin/settings' : null,
  );
  const [version, setVersion] = useState(0);

  if (!allowed) return <Notice tone="error">Only a Super Admin can change import rates.</Notice>;
  if (loading && !data) return <Loading />;
  if (error || !data)
    return <Notice tone="error">{error?.message ?? 'Could not load the rates'}</Notice>;
  return (
    <RatesForm
      key={version}
      rates={data.importRates}
      onSaved={setData}
      onReset={(settings) => {
        setData(settings);
        setVersion((v) => v + 1);
      }}
    />
  );
}

function RatesForm({
  rates,
  onSaved,
  onReset,
}: {
  rates: ImportRates;
  onSaved: (settings: { importRates: ImportRates }) => void;
  onReset: (settings: { importRates: ImportRates }) => void;
}) {
  const [draft, setDraft] = useState(() => flatten(rates));
  const [tiers, setTiers] = useState<Record<TierKey, TierDraft[]>>(() => ({
    auctionBuyerFees: tierDrafts(rates.auctionBuyerFees),
    auctionBidFees: tierDrafts(rates.auctionBidFees),
  }));
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();

  const patch = async (importRates: unknown) =>
    (await adminPatch<{ importRates: ImportRates }>('/admin/settings', { importRates })).data;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const settings = await run(() =>
      patch({
        ...unflatten(draft),
        auctionBuyerFees: tierValues(tiers.auctionBuyerFees),
        auctionBidFees: tierValues(tiers.auctionBidFees),
      }),
    );
    if (settings) {
      onSaved(settings);
      setSaved(true);
    }
  }

  async function reset() {
    if (!window.confirm('Replace every rate with the defaults? Your saved rates will be lost.'))
      return;
    const settings = await run(() => patch(null));
    if (settings) onReset(settings);
  }

  const changeTiers = (key: TierKey) => (next: TierDraft[]) => {
    setSaved(false);
    setTiers((current) => ({ ...current, [key]: next }));
  };

  return (
    <form onSubmit={submit} onChange={() => setSaved(false)} className="flex flex-col gap-6">
      <PageHeader
        title="Import rates"
        description="The prices and percentages behind the import calculator on the website. Changes show there within a minute or so."
        actions={
          <Button onClick={reset} disabled={busy}>
            Use the defaults
          </Button>
        }
      />
      <ErrorNotice error={error} />
      {SECTIONS.map((section) => (
        <Card key={section.title} title={section.title}>
          <p className="-mt-2 text-body-sm text-ink-muted">{section.description}</p>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {section.rows.map(([path, label, unit, hint]) => (
              <Field
                key={path}
                label={unit === 'years' ? `${label} (years)` : `${label} (${unit})`}
                hint={hint}
                error={error?.fieldError(`importRates.${path}`)}
              >
                <input
                  className={`${inputClass} tabular-nums`}
                  inputMode="decimal"
                  value={draft[path] ?? ''}
                  onChange={(e) => setDraft((d) => ({ ...d, [path]: e.target.value }))}
                />
              </Field>
            ))}
          </div>
        </Card>
      ))}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <TierTable
          title="Buyer fee by winning bid"
          field="auctionBuyerFees"
          tiers={tiers.auctionBuyerFees}
          onChange={changeTiers('auctionBuyerFees')}
          error={error}
        />
        <TierTable
          title="Online bidding fee by winning bid"
          field="auctionBidFees"
          tiers={tiers.auctionBidFees}
          onChange={changeTiers('auctionBidFees')}
          error={error}
        />
      </div>
      <div className="sticky bottom-3 z-10 flex items-center gap-3 rounded-xl bg-surface-raised p-3 shadow-pop">
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save rates'}
        </Button>
        {saved && (
          <span role="status" className="text-body-sm text-success">
            Saved.
          </span>
        )}
        {error && (
          <span className="text-body-sm text-danger">Not saved. Check the highlighted fields.</span>
        )}
      </div>
    </form>
  );
}

function TierTable({
  title,
  field,
  tiers,
  onChange,
  error,
}: {
  title: string;
  field: TierKey;
  tiers: TierDraft[];
  onChange: (tiers: TierDraft[]) => void;
  error: AdminApiError | null;
}) {
  const tableError = error?.fieldError(`importRates.${field}`);
  const edit = (id: number, change: Partial<TierDraft>) =>
    onChange(tiers.map((tier) => (tier.id === id ? { ...tier, ...change } : tier)));
  return (
    <Card title={title}>
      <p className="-mt-2 text-body-sm text-ink-muted">
        Each fee applies from its bid up to the next row. Start at $0.
      </p>
      {tableError && <Notice tone="error">{tableError}</Notice>}
      <table className="w-full border-separate border-spacing-x-2 border-spacing-y-1.5">
        <thead>
          <tr className="text-left font-ui text-caption font-semibold text-ink-muted">
            <th scope="col">Bid from ($)</th>
            <th scope="col">Fee ($)</th>
            <th>
              <span className="sr-only">Remove</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tiers.map((tier, i) => (
            <tr key={tier.id}>
              {(['from', 'fee'] as const).map((key) => (
                <td key={key}>
                  <input
                    aria-label={`${key === 'from' ? 'Bid from' : 'Fee'}, row ${i + 1}`}
                    aria-invalid={
                      error?.fieldError(`importRates.${field}.${i}.${key}`) ? true : undefined
                    }
                    className={`${inputClass} tabular-nums`}
                    inputMode="decimal"
                    value={tier[key]}
                    onChange={(e) => edit(tier.id, { [key]: e.target.value })}
                  />
                </td>
              ))}
              <td className="w-11">
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove row ${i + 1}`}
                  disabled={tiers.length === 1}
                  onClick={() => onChange(tiers.filter((t) => t.id !== tier.id))}
                >
                  <Trash2 aria-hidden size={16} />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Button
        className="self-start"
        onClick={() =>
          onChange([
            ...tiers,
            { id: Math.max(-1, ...tiers.map((t) => t.id)) + 1, from: '', fee: '' },
          ])
        }
      >
        <Plus aria-hidden size={18} />
        Add a row
      </Button>
    </Card>
  );
}
