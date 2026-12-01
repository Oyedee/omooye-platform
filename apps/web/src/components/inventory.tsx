import { SearchX, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { ApiError, getMake, getMakes, getSettings, getVehicles } from '@/lib/api';
import { contactFrom } from '@/lib/site';
import { formatNumber } from '@/lib/format';
import type { Category } from '@/lib/types';
import { buttonClass } from './button';
import { VehicleGrid } from './vehicle-card';

export type SearchParams = Record<string, string | string[] | undefined>;

/** Filters the API accepts (API spec §3). Anything else in the URL is ignored. */
const FILTERS = [
  'search',
  'category',
  'make',
  'model',
  'minPrice',
  'maxPrice',
  'yearFrom',
  'yearTo',
  'condition',
  'transmission',
  'fuelType',
  'minMileage',
  'maxMileage',
  'customsStatus',
  'sort',
  'page',
] as const;

const SORTS = [
  ['newest', 'Newest first'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['year_desc', 'Newest model year'],
] as const;

const CONDITIONS = [
  ['BRAND_NEW', 'Brand new'],
  ['FOREIGN_USED', 'Foreign used'],
  ['LOCALLY_USED', 'Nigerian used'],
] as const;

const TRANSMISSIONS = [
  ['AUTOMATIC', 'Automatic'],
  ['MANUAL', 'Manual'],
] as const;

const FUELS = [
  ['PETROL', 'Petrol'],
  ['DIESEL', 'Diesel'],
  ['HYBRID', 'Hybrid'],
  ['ELECTRIC', 'Electric'],
] as const;

const CUSTOMS = [
  ['CLEARED', 'Duty paid'],
  ['NOT_CLEARED', 'Duty not paid'],
] as const;

/** Keeps the known filters with a value, as the API's query string. */
export function toQuery(params: SearchParams, fixed: Record<string, string> = {}) {
  const query = new URLSearchParams();
  for (const key of FILTERS) {
    const raw = params[key];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (value) query.set(key, value);
  }
  for (const [key, value] of Object.entries(fixed)) query.set(key, value);
  return query;
}

const field = 'flex flex-col gap-1 font-ui text-label font-semibold';
const control =
  'rounded-md border border-border-strong bg-surface px-3 py-2 font-sans text-body font-normal';

function Select({
  name,
  label,
  value,
  options,
  any = 'Any',
}: {
  name: string;
  label: string;
  value?: string;
  options: readonly (readonly [string, string])[];
  any?: string;
}) {
  return (
    <label className={field}>
      {label}
      <select name={name} defaultValue={value ?? ''} className={control}>
        <option value="">{any}</option>
        {options.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

function NumberInput({
  name,
  label,
  value,
  placeholder,
}: {
  name: string;
  label: string;
  value?: string;
  placeholder?: string;
}) {
  return (
    <label className={field}>
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={0}
        name={name}
        defaultValue={value}
        placeholder={placeholder}
        className={control}
      />
    </label>
  );
}

/**
 * WEB-003 to WEB-005: server-rendered inventory. The filter form is a plain GET form, so
 * every search is a shareable URL and works without JavaScript (FR-003).
 */
export async function Inventory({
  params,
  basePath,
  category,
}: {
  params: SearchParams;
  basePath: string;
  category?: Category;
}) {
  // `query` is what the visitor chose (and what links keep); the API also gets the fixed category.
  const query = toQuery(params);
  const current = Object.fromEntries(query.entries());
  const [result, makes, make, settings] = await Promise.all([
    getVehicles(toQuery(params, category ? { category: category.slug } : {})).catch((error) => {
      // A hand-edited URL with an impossible filter shows "no results", not an error page.
      if (error instanceof ApiError && error.status === 422) return null;
      throw error;
    }),
    getMakes(),
    current.make ? getMake(current.make) : Promise.resolve(null),
    getSettings(),
  ]);
  const { whatsappDigits } = contactFrom(settings);
  const vehicles = result?.vehicles ?? [];
  const meta = result?.meta ?? { page: 1, limit: 12, total: 0, totalPages: 0 };
  const filtered = [...query.keys()].some((key) => !['page', 'sort'].includes(key));

  const filterForm = (
    <form method="get" action={basePath} className="flex flex-col gap-4">
      <label className={field}>
        Keyword
        <input
          type="search"
          name="search"
          defaultValue={current.search}
          placeholder="Camry, leather seats, OMO-00012"
          className={control}
        />
      </label>
      <Select
        name="make"
        label="Make"
        value={current.make}
        options={makes.map((m) => [m.slug, m.name] as const)}
        any="All makes"
      />
      {make && make.models.length > 0 && (
        <Select
          name="model"
          label="Model"
          value={current.model}
          options={make.models.map((m) => [m.slug, m.name] as const)}
          any={`All ${make.name} models`}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <NumberInput name="minPrice" label="Min price ($)" value={current.minPrice} />
        <NumberInput name="maxPrice" label="Max price ($)" value={current.maxPrice} />
        <NumberInput
          name="yearFrom"
          label="Year from"
          value={current.yearFrom}
          placeholder="2015"
        />
        <NumberInput name="yearTo" label="Year to" value={current.yearTo} />
      </div>
      <NumberInput
        name="maxMileage"
        label="Max mileage (km)"
        value={current.maxMileage}
        placeholder="100000"
      />
      <Select name="condition" label="Condition" value={current.condition} options={CONDITIONS} />
      <Select
        name="transmission"
        label="Transmission"
        value={current.transmission}
        options={TRANSMISSIONS}
      />
      <Select name="fuelType" label="Fuel" value={current.fuelType} options={FUELS} />
      <Select
        name="customsStatus"
        label="Customs duty"
        value={current.customsStatus}
        options={CUSTOMS}
      />
      <Select name="sort" label="Sort by" value={current.sort} options={SORTS} any="Newest first" />
      <button type="submit" className={buttonClass('primary')}>
        Show cars
      </button>
      {filtered && (
        <Link href={basePath} className="text-center font-ui text-label text-link underline">
          Clear filters
        </Link>
      )}
    </form>
  );

  return (
    <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
      {/* Collapsed behind a button on small screens, always open beside the results on desktop. */}
      <details className="rounded-lg border border-border p-4 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-2 font-ui text-label font-semibold [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal aria-hidden size={18} />
          {filtered ? 'Change filters' : 'Filter and sort'}
        </summary>
        <div className="mt-4">{filterForm}</div>
      </details>
      <aside aria-label="Filters" className="hidden self-start lg:block">
        {filterForm}
      </aside>

      <div className="flex flex-col gap-6">
        <p className="text-body text-ink-muted" aria-live="polite">
          {meta.total === 1 ? '1 car' : `${formatNumber(meta.total)} cars`}
          {filtered ? ' match your search' : ' for sale'}
        </p>
        {vehicles.length > 0 ? (
          <VehicleGrid
            vehicles={vehicles}
            priorityCount={meta.page === 1 ? 3 : 0}
            whatsappDigits={whatsappDigits}
          />
        ) : (
          <div className="flex flex-col items-start gap-3 rounded-lg bg-surface-sky p-8">
            <SearchX aria-hidden size={28} className="text-ink-muted" />
            <h2 className="text-title">No cars match that search</h2>
            <p className="max-w-prose text-body text-ink-muted">
              Try a wider price range or fewer filters. We also buy to order at Copart, IAA and
              Manheim: call us with the car you want and we&apos;ll find it.
            </p>
            {filtered && (
              <Link href={basePath} className="font-ui text-label text-link underline">
                See every car for sale
              </Link>
            )}
          </div>
        )}
        <Pagination meta={meta} basePath={basePath} query={query} />
      </div>
    </div>
  );
}

function Pagination({
  meta,
  basePath,
  query,
}: {
  meta: { page: number; totalPages: number };
  basePath: string;
  query: URLSearchParams;
}) {
  if (meta.totalPages <= 1) return null;
  const href = (page: number) => {
    const next = new URLSearchParams(query);
    if (page === 1) next.delete('page');
    else next.set('page', String(page));
    const qs = next.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-4">
      {meta.page > 1 ? (
        <Link href={href(meta.page - 1)} rel="prev" className={buttonClass('outline')}>
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-body-sm text-ink-muted">
        Page {meta.page} of {meta.totalPages}
      </span>
      {meta.page < meta.totalPages ? (
        <Link href={href(meta.page + 1)} rel="next" className={buttonClass('outline')}>
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
