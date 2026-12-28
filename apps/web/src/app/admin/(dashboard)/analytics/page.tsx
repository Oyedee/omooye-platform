'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { BarList, ColumnChart, StatTile } from '@/components/admin/charts';
import { AvailabilityBadge } from '@/components/admin/badges';
import {
  Button,
  Card,
  inputClass,
  Loading,
  money,
  Notice,
  PageHeader,
  Table,
  td,
  th,
} from '@/components/admin/ui';
import { queryString } from '@/lib/admin/client';
import { localDate } from '@/lib/dates';
import { useSession } from '@/lib/admin/session';
import {
  type Availability,
  SOURCE_LABEL,
  STATUS_LABEL,
  TYPE_LABEL,
  type EnquirySource,
  type EnquiryStatus,
  type EnquiryType,
} from '@/lib/admin/types';
import { useAdminData } from '@/lib/admin/use-api';
import { conditionLabel } from '@/lib/format';

interface Overview {
  vehicles: { onSale: number; reserved: number; soldInRange: number };
  enquiries: { total: number; withSwap: number; swapShare: number | null };
  vehicleViews: number;
  whatsappClicks: number;
  phoneClicks: number;
  visits: number;
  salesLinkedToEnquiries: number;
  conversionRate: number | null;
  medianFirstResponseMinutes: number | null;
  medianDaysToSell: number | null;
}
interface Inventory {
  onSale: {
    total: number;
    byCategory: { label: string; count: number }[];
    byMake: { label: string; count: number }[];
    byCondition: { key: string; count: number }[];
    byPrice: { label: string; count: number }[];
    medianPrice: number | null;
    medianDaysListed: number | null;
  };
  soldInRange: number;
}
interface Enquiries {
  bucket: 'day' | 'week';
  series: { date: string; count: number }[];
  byType: { key: EnquiryType; count: number }[];
  byStatus: { key: EnquiryStatus; count: number }[];
  byVehicle: {
    vehicle: { id: string; title: string; stockNumber: string } | null;
    count: number;
  }[];
  swapInterest: number;
}
interface Sources {
  enquiries: { key: EnquirySource; count: number; converted: number }[];
  whatsappClicksByPlacement: { key: string; count: number }[];
}
interface Popular {
  vehicles: {
    id: string;
    title: string;
    stockNumber: string;
    availabilityStatus: Availability;
    price: number;
    views: number;
    whatsappClicks: number;
    phoneClicks: number;
    enquiries: number;
  }[];
}

const PRESETS = [
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: '90 days', days: 90 },
  { label: '12 months', days: 365 },
];
const CONDITION: Record<string, string> = conditionLabel;
const PLACEMENT: Record<string, string> = {
  HOMEPAGE: 'Homepage',
  LISTING_CARD: 'Listing cards',
  VEHICLE_DETAIL: 'Vehicle pages',
  CONTACT: 'Contact page',
  IMPORT_CALCULATOR: 'Import calculator',
  UNKNOWN: 'Elsewhere',
};
const count = new Intl.NumberFormat('en-US');
const pct = (n: number | null) => (n === null ? '—' : `${Math.round(n * 1000) / 10}%`);
const minutes = (n: number | null) => {
  if (n === null) return '—';
  if (n < 60) return `${n} min`;
  if (n < 48 * 60) return `${Math.round((n / 60) * 10) / 10} h`;
  return `${Math.round((n / 1440) * 10) / 10} days`;
};

/** From/To boxes; keyed by the current range so they follow the preset buttons. */
function CustomRange({
  from,
  to,
  onApply,
}: {
  from: string;
  to: string;
  onApply: (range: { from: string; to: string }) => void;
}) {
  const [custom, setCustom] = useState({ from, to });
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(custom);
      }}
    >
      <label className="flex flex-col gap-1 text-caption text-ink-muted">
        From
        <input
          type="date"
          value={custom.from}
          max={custom.to}
          onChange={(e) => setCustom({ ...custom, from: e.target.value })}
          className={`${inputClass} py-1.5`}
        />
      </label>
      <label className="flex flex-col gap-1 text-caption text-ink-muted">
        To
        <input
          type="date"
          value={custom.to}
          min={custom.from}
          max={localDate()}
          onChange={(e) => setCustom({ ...custom, to: e.target.value })}
          className={`${inputClass} py-1.5`}
        />
      </label>
      <Button type="submit" size="sm">
        Apply
      </Button>
    </form>
  );
}

/** ANA-005 / FR-016: the analytics dashboard. Inventory Managers see the stock sections only. */
function AnalyticsView() {
  const { can } = useSession();
  const full = can('SUPER_ADMIN');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const from = params.get('from') ?? localDate(-29);
  const to = params.get('to') ?? localDate();
  const qs = queryString({ from, to });

  const overview = useAdminData<Overview>(full ? `/admin/analytics/overview${qs}` : null);
  const enquiries = useAdminData<Enquiries>(full ? `/admin/analytics/enquiries${qs}` : null);
  const sources = useAdminData<Sources>(full ? `/admin/analytics/sources${qs}` : null);
  const inventory = useAdminData<Inventory>(`/admin/analytics/inventory${qs}`);
  const popular = useAdminData<Popular>(`/admin/analytics/popular-vehicles${qs}`);

  const setRange = (next: { from: string; to: string }) =>
    router.replace(`${pathname}${queryString(next)}`);
  const firstError = [overview, enquiries, sources, inventory, popular].find((d) => d.error)?.error;
  const o = overview.data;

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Views and clicks come from visits to the website; enquiries are counted separately. Visitors are counted once a day each."
      />

      {/* One row of filters above the charts */}
      <div className="flex flex-wrap items-end gap-2">
        {PRESETS.map((preset) => {
          const presetFrom = localDate(-(preset.days - 1));
          const active = from === presetFrom && to === localDate();
          return (
            <Button
              key={preset.days}
              size="sm"
              variant={active ? 'navy' : 'outline'}
              aria-pressed={active}
              onClick={() => setRange({ from: presetFrom, to: localDate() })}
            >
              {preset.label}
            </Button>
          );
        })}
        <CustomRange key={`${from}_${to}`} from={from} to={to} onApply={setRange} />
      </div>

      {firstError && <Notice tone="error">{firstError.message}</Notice>}

      {full && (
        <section aria-label="Headline figures" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {o ? (
            <>
              <StatTile
                label="Enquiries"
                value={count.format(o.enquiries.total)}
                note={`${pct(o.enquiries.swapShare)} with a car to swap`}
              />
              <StatTile
                label="WhatsApp clicks"
                value={count.format(o.whatsappClicks)}
                note={`${count.format(o.phoneClicks)} phone clicks`}
              />
              <StatTile
                label="Vehicle page views"
                value={count.format(o.vehicleViews)}
                note="Detail pages opened"
              />
              <StatTile
                label="Cars on sale"
                value={count.format(o.vehicles.onSale)}
                note={`${o.vehicles.reserved} reserved · ${o.vehicles.soldInRange} sold in period`}
              />
              <StatTile
                label="First response (median)"
                value={minutes(o.medianFirstResponseMinutes)}
                note="From enquiry to first contact"
              />
              <StatTile
                label="Enquiry-to-sale"
                value={pct(o.conversionRate)}
                note={`${o.salesLinkedToEnquiries} sales linked to an enquiry`}
              />
              <StatTile
                label="Days to sell (median)"
                value={o.medianDaysToSell === null ? '—' : `${o.medianDaysToSell}`}
                note="From publishing to sale"
              />
              <StatTile
                label="Daily visitors"
                value={count.format(o.visits)}
                note="Summed over the period"
              />
            </>
          ) : (
            <Loading />
          )}
        </section>
      )}

      {full && (
        <Card
          title={enquiries.data?.bucket === 'week' ? 'Enquiries per week' : 'Enquiries per day'}
        >
          {enquiries.data ? (
            <ColumnChart
              points={enquiries.data.series}
              bucket={enquiries.data.bucket}
              label="Enquiries"
            />
          ) : (
            <Loading />
          )}
        </Card>
      )}

      {full && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Where enquiries come from">
            <BarList
              rows={(sources.data?.enquiries ?? []).map((s) => ({
                label: SOURCE_LABEL[s.key],
                value: s.count,
                note: s.converted ? `· ${s.converted} converted` : undefined,
              }))}
            />
            <p className="text-body-sm text-ink-muted">
              WhatsApp clicks by where they happened (not enquiries):
            </p>
            <BarList
              rows={(sources.data?.whatsappClicksByPlacement ?? []).map((p) => ({
                label: PLACEMENT[p.key] ?? p.key,
                value: p.count,
              }))}
              empty="No WhatsApp clicks in this period."
            />
          </Card>
          <Card title="What people ask about">
            <BarList
              rows={(enquiries.data?.byType ?? []).map((t) => ({
                label: TYPE_LABEL[t.key],
                value: t.count,
              }))}
            />
            <p className="text-body-sm text-ink-muted">Where those enquiries stand now:</p>
            <BarList
              rows={(enquiries.data?.byStatus ?? [])
                .sort((a, b) => b.count - a.count)
                .map((s) => ({ label: STATUS_LABEL[s.key], value: s.count }))}
            />
          </Card>
        </div>
      )}

      <Card
        title="Popular vehicles"
        actions={<span className="text-body-sm text-ink-muted">Most viewed in the period</span>}
      >
        {popular.data?.vehicles.length ? (
          <Table>
            <thead>
              <tr>
                <th className={th}>Vehicle</th>
                <th className={`${th} text-right`}>Views</th>
                <th className={`${th} text-right`}>WhatsApp</th>
                <th className={`${th} text-right`}>Phone</th>
                <th className={`${th} text-right`}>Enquiries</th>
                <th className={th}>Now</th>
              </tr>
            </thead>
            <tbody>
              {popular.data.vehicles.map((v) => (
                <tr key={v.id}>
                  <td className={td}>
                    <Link
                      href={`/admin/vehicles/${v.id}`}
                      className="text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
                    >
                      {v.title}
                    </Link>
                    <span className="block font-mono text-caption text-ink-muted">
                      {v.stockNumber} · {money(v.price)}
                    </span>
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{count.format(v.views)}</td>
                  <td className={`${td} text-right tabular-nums`}>
                    {count.format(v.whatsappClicks)}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>{count.format(v.phoneClicks)}</td>
                  <td className={`${td} text-right tabular-nums`}>{count.format(v.enquiries)}</td>
                  <td className={td}>
                    <AvailabilityBadge status={v.availabilityStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : popular.loading ? (
          <Loading />
        ) : (
          <p className="text-body-sm text-ink-muted">No views or enquiries in this period.</p>
        )}
        {full && enquiries.data && enquiries.data.byVehicle.length > 0 && (
          <>
            <p className="text-body-sm text-ink-muted">Most enquired about:</p>
            <BarList
              rows={enquiries.data.byVehicle.map((r) => ({
                label: r.vehicle ? `${r.vehicle.title} (${r.vehicle.stockNumber})` : 'Unknown',
                value: r.count,
              }))}
            />
          </>
        )}
      </Card>

      <section aria-label="Stock" className="flex flex-col gap-6">
        {inventory.data && (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatTile label="On sale now" value={count.format(inventory.data.onSale.total)} />
            <StatTile
              label="Median price"
              value={
                inventory.data.onSale.medianPrice === null
                  ? '—'
                  : money(inventory.data.onSale.medianPrice)
              }
            />
            <StatTile
              label="Median days listed"
              value={
                inventory.data.onSale.medianDaysListed === null
                  ? '—'
                  : String(inventory.data.onSale.medianDaysListed)
              }
              note="For cars still on sale"
            />
            <StatTile label="Sold in period" value={count.format(inventory.data.soldInRange)} />
          </div>
        )}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="On sale by type">
            <BarList
              rows={(inventory.data?.onSale.byCategory ?? []).map((c) => ({
                label: c.label,
                value: c.count,
              }))}
              empty="No cars on sale."
            />
          </Card>
          <Card title="On sale by make">
            <BarList
              rows={(inventory.data?.onSale.byMake ?? [])
                .slice(0, 10)
                .map((m) => ({ label: m.label, value: m.count }))}
              empty="No cars on sale."
            />
          </Card>
          <Card title="On sale by price">
            <BarList
              rows={(inventory.data?.onSale.byPrice ?? []).map((p) => ({
                label: p.label,
                value: p.count,
              }))}
              empty="No cars on sale."
            />
          </Card>
          <Card title="On sale by condition">
            <BarList
              rows={(inventory.data?.onSale.byCondition ?? []).map((c) => ({
                label: CONDITION[c.key] ?? c.key,
                value: c.count,
              }))}
              empty="No cars on sale."
            />
          </Card>
        </div>
      </section>
    </>
  );
}

export default function AnalyticsPage() {
  const { can } = useSession();
  if (!can('SUPER_ADMIN', 'INVENTORY_MANAGER')) {
    return <Notice tone="error">Analytics are for Super Admins and Inventory Managers.</Notice>;
  }
  return (
    <Suspense fallback={<Loading />}>
      <AnalyticsView />
    </Suspense>
  );
}
