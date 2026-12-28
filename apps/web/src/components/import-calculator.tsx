'use client';

import { MessageCircle, TriangleAlert } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { formatDate, formatNgn, formatUsd } from '@/lib/format';
import {
  estimateImportCost,
  type ImportEstimate,
  type ImportInput,
  oldestYear,
  parseAmount,
} from '@/lib/import-cost';
import { whatsappLink } from '@/lib/site';
import type { ImportRates, PublicSettings } from '@/lib/types';
import { ButtonLink, buttonClass } from './button';
import { controlClass, fieldClass, hintClass } from './form-styles';
import { TrackedLink } from './tracked-link';

const MAX_PRICE = 1_000_000;
const NGN_ROUNDING = 50_000;

const ENGINES: [ImportInput['engine'], string][] = [
  ['SMALL', 'Under 2.0L'],
  ['MID', '2.0L to 3.9L'],
  ['LARGE', '4.0L and above'],
  ['ELECTRIC', 'Electric'],
];
const SIZES: [ImportInput['size'], string][] = [
  ['car', 'Sedan or small car'],
  ['suv', 'SUV or crossover'],
  ['large', 'Pickup, van or large SUV'],
];
const TRUCKING: [ImportInput['trucking'], string][] = [
  ['under100', 'Under 100 miles'],
  ['under500', '100 to 499 miles'],
  ['under1000', '500 to 999 miles'],
  ['over1000', '1,000 miles or more'],
];
const ROUTES: [ImportInput['route'], string][] = [
  ['roro', 'RORO, any US coast'],
  ['containerEast', 'Container, Georgia'],
  ['containerWest', 'Container, California'],
];
/** Transit times as the client gives them on /services. */
const TRANSIT: Record<ImportInput['route'], string> = {
  roro: 'Takes under 30 days',
  containerEast: 'Takes under 40 days',
  containerWest: 'Takes 78 days on average',
};
const DELIVERY: [ImportInput['delivery'], string][] = [
  ['PORT', 'I will collect it at the port'],
  ['LAGOS', 'Within Lagos'],
  ['OTHER', 'Another state'],
];

const labelOf = <T extends string>(options: [T, string][], value: T) =>
  options.find(([key]) => key === value)![1];

function Select<T extends string>({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (value: T) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className={fieldClass}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className={controlClass}
        value={value}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      )}
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
  hint,
  error,
  prefix,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  error?: string | null;
  prefix?: string;
  placeholder?: string;
}) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className={fieldClass}>
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        {prefix && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-sans text-body font-normal text-ink-muted"
          >
            {prefix}
          </span>
        )}
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          className={`${controlClass} tabular-nums ${prefix ? 'pl-7' : ''}`}
          value={value}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={described || undefined}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
      {hint && (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="font-sans text-body-sm font-normal text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Two choices side by side, as real radio buttons. */
function Choice<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: [T, string][];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 font-ui text-label font-semibold">{legend}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-sunken p-1">
        {options.map(([key, text]) => (
          <label
            key={key}
            className="flex min-h-11 cursor-pointer items-center justify-center rounded-full px-3 text-center font-ui text-label font-semibold text-ink-muted has-checked:bg-surface has-checked:text-ink has-checked:shadow-card has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-link"
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={key}
              checked={value === key}
              onChange={() => onChange(key)}
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 items-center gap-2.5 text-body">
      <input
        type="checkbox"
        className="size-4 accent-brand-navy"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-xl bg-surface p-5 shadow-card md:p-6">
      <h2 className="text-title font-semibold">{title}</h2>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function ImportCalculator({
  rates,
  reviewedAt,
  usdRate,
  whatsappDigits,
  currentYear,
}: {
  rates: ImportRates;
  reviewedAt: string;
  usdRate: PublicSettings['usdRate'];
  whatsappDigits: string | null;
  currentYear: number;
}) {
  const [choices, setChoices] = useState<
    Omit<ImportInput, 'price' | 'year' | 'repairs' | 'storageDays' | 'customsValue'>
  >({
    source: 'AUCTION',
    condition: 'USED',
    engine: 'MID',
    size: 'car',
    trucking: 'under500',
    route: 'roro',
    delivery: 'LAGOS',
    inspection: false,
    registration: true,
  });
  const [text, setText] = useState({
    price: '',
    year: '',
    repairs: '',
    storageDays: '',
    customsValue: '',
  });
  const pick =
    <K extends keyof typeof choices>(key: K) =>
    (value: (typeof choices)[K]) =>
      setChoices((current) => ({ ...current, [key]: value }));
  const type = (key: keyof typeof text) => (value: string) =>
    setText((current) => ({ ...current, [key]: value }));

  const money = (key: 'price' | 'repairs' | 'customsValue') => {
    const value = parseAmount(text[key]);
    const bad = text[key].trim() !== '' && (value === null || value > MAX_PRICE);
    return {
      value: bad ? null : value,
      error: bad ? 'Enter an amount in US dollars, up to $1,000,000' : null,
    };
  };
  const price = money('price');
  const repairs = money('repairs');
  const customsValue = money('customsValue');
  const days = parseAmount(text.storageDays);
  const daysBad =
    text.storageDays.trim() !== '' && (days === null || days > 365 || !Number.isInteger(days));
  const year = /^\d{4}$/.test(text.year.trim()) ? Number(text.year) : null;
  const yearBad =
    text.year.trim() !== '' && (year === null || year < 1950 || year > currentYear + 1);
  const oldest = oldestYear(rates, currentYear);
  const tooOld =
    choices.condition === 'USED' && !yearBad && year !== null && oldest !== null && year < oldest;

  const invalid = !!(price.error || repairs.error || customsValue.error) || daysBad || yearBad;
  const input: ImportInput = {
    ...choices,
    price: price.value ?? 0,
    year,
    repairs: repairs.value ?? 0,
    storageDays: days ?? 0,
    customsValue: customsValue.value || null,
  };
  const estimate = !invalid && price.value ? estimateImportCost(input, rates) : null;
  const ngn =
    estimate && usdRate
      ? Math.round((estimate.total * usdRate.rate) / NGN_ROUNDING) * NGN_ROUNDING
      : null;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <form
        aria-label="Import cost calculator"
        className="flex min-w-0 flex-col gap-6"
        onSubmit={(e) => e.preventDefault()}
      >
        <Step title="The car">
          <Choice
            legend="Where are you buying it?"
            options={[
              ['AUCTION', 'US auction'],
              ['DEALER', 'Dealer or owner'],
            ]}
            value={choices.source}
            onChange={pick('source')}
          />
          <Choice
            legend="New or used?"
            options={[
              ['USED', 'Used'],
              ['NEW', 'New'],
            ]}
            value={choices.condition}
            onChange={pick('condition')}
          />
          <NumberField
            label={choices.source === 'AUCTION' ? 'Winning bid' : 'Car price'}
            prefix="$"
            placeholder="10,000"
            value={text.price}
            onChange={type('price')}
            error={price.error}
            hint="In US dollars, before any fees"
          />
          <NumberField
            label="Model year"
            placeholder={String(currentYear - 5)}
            value={text.year}
            onChange={type('year')}
            error={yearBad ? `Enter a year up to ${currentYear + 1}` : null}
            hint="Optional: checks the import age limit"
          />
          <Select
            label="Engine size"
            options={ENGINES}
            value={choices.engine}
            onChange={pick('engine')}
          />
          <Select
            label="Vehicle type"
            options={SIZES}
            value={choices.size}
            onChange={pick('size')}
            hint={
              choices.size === 'large'
                ? 'Customs may use a different duty rate for goods vehicles.'
                : undefined
            }
          />
          {tooOld && (
            <p
              role="status"
              className="flex items-start gap-2.5 rounded-lg bg-warning-soft p-4 text-body-sm sm:col-span-2"
            >
              <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0 text-warning" />
              <span>
                Used cars more than {rates.maxAgeYears} years old may not be allowed into Nigeria.
                That means {oldest} or newer this year. Talk to us before you buy this one.
              </span>
            </p>
          )}
        </Step>

        <Step title="Shipping">
          <Select
            label="Distance to the US port"
            options={TRUCKING}
            value={choices.trucking}
            onChange={pick('trucking')}
          />
          <Select
            label="Shipping method"
            options={ROUTES}
            value={choices.route}
            onChange={pick('route')}
            hint={TRANSIT[choices.route]}
          />
          <Select
            label="Delivery in Nigeria"
            options={DELIVERY}
            value={choices.delivery}
            onChange={pick('delivery')}
          />
          <NumberField
            label="Extra days in the port"
            placeholder="0"
            value={text.storageDays}
            onChange={type('storageDays')}
            error={daysBad ? 'Enter a whole number of days, up to 365' : null}
            hint="Days after the free storage period"
          />
        </Step>

        <Step title="Repairs and extras">
          <NumberField
            label="Repairs"
            prefix="$"
            placeholder="0"
            value={text.repairs}
            onChange={type('repairs')}
            error={repairs.error}
            hint="Your own figure for parts and labour"
          />
          <NumberField
            label="Customs value, if you know it"
            prefix="$"
            placeholder="Worked out for you"
            value={text.customsValue}
            onChange={type('customsValue')}
            error={customsValue.error}
            hint="Customs may value the car differently from what you paid"
          />
          <Check
            label={`Pre-purchase inspection (${formatUsd(rates.inspectionFee)})`}
            checked={choices.inspection}
            onChange={pick('inspection')}
          />
          <Check
            label={`Registration and plates (${formatUsd(rates.registrationFee)})`}
            checked={choices.registration}
            onChange={pick('registration')}
          />
        </Step>
      </form>

      <section
        id="estimate"
        aria-labelledby="estimate-title"
        className="flex min-w-0 scroll-mt-28 flex-col gap-5 rounded-xl bg-surface p-5 shadow-lift md:p-6 lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto"
      >
        <div className="flex flex-col gap-1">
          <h2 id="estimate-title" className="font-ui text-label font-semibold text-ink-muted">
            Estimated landed cost
          </h2>
          <div role="status">
            {estimate ? (
              <>
                <p className="font-display text-price text-brand-navy tabular-nums">
                  {formatUsd(estimate.total)}
                </p>
                {ngn !== null && usdRate && (
                  <p className="text-body-sm text-ink-muted tabular-nums">
                    ≈ {formatNgn(ngn)}, at the rate set {formatDate(usdRate.setAt)}
                  </p>
                )}
              </>
            ) : (
              <p className="text-body text-ink-muted">
                {invalid
                  ? 'Correct the highlighted fields to see your estimate.'
                  : `Enter the ${choices.source === 'AUCTION' ? 'winning bid' : 'car price'} to see your estimate.`}
              </p>
            )}
          </div>
        </div>
        {estimate &&
          (whatsappDigits ? (
            <TrackedLink
              event="WHATSAPP_CLICK"
              placement="IMPORT_CALCULATOR"
              href={whatsappLink(whatsappDigits, quoteText(input, estimate))}
              target="_blank"
              rel="noopener"
              className={buttonClass('primary')}
            >
              <MessageCircle aria-hidden size={18} />
              Get an exact quote
            </TrackedLink>
          ) : (
            <ButtonLink href="/contact">Get an exact quote</ButtonLink>
          ))}
        {estimate && <Breakdown estimate={estimate} />}
        <p className="text-body-sm text-ink-muted">
          An estimate, not a quote. Auction houses, shipping lines and Nigeria Customs set the final
          charges. Rates last reviewed {formatDate(reviewedAt)}.
        </p>
      </section>

      {estimate && (
        <a
          href="#estimate"
          className="sticky bottom-3 z-20 flex min-h-11 items-center justify-between gap-4 rounded-full bg-brand-navy px-6 py-3 font-ui text-label font-semibold text-ink-on-navy shadow-pop lg:hidden"
        >
          <span>See the breakdown</span>
          <span className="tabular-nums">{formatUsd(estimate.total)}</span>
        </a>
      )}
    </div>
  );
}

function Breakdown({ estimate }: { estimate: ImportEstimate }) {
  return (
    <div className="flex flex-col gap-4">
      {estimate.groups.map((group) => (
        <div key={group.title} className="flex flex-col gap-2 border-t border-border pt-4">
          <h3 className="flex justify-between gap-4 font-ui text-label font-semibold">
            <span>{group.title}</span>
            <span className="tabular-nums">{formatUsd(group.total)}</span>
          </h3>
          <dl className="flex flex-col gap-1.5 text-body-sm">
            {group.lines.map((l) => (
              <div key={l.label} className="flex justify-between gap-4">
                <dt className="text-ink-muted">
                  {l.label}
                  {l.note && <span className="block text-caption text-ink-subtle">{l.note}</span>}
                </dt>
                <dd className="shrink-0 tabular-nums">{formatUsd(l.amount)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      {!estimate.serviceChargeIncluded && (
        <p className="flex justify-between gap-4 border-t border-border pt-4 text-body-sm text-ink-muted">
          <span>OMO-OYE service charge</span>
          <span>Quoted separately</span>
        </p>
      )}
    </div>
  );
}

function quoteText(input: ImportInput, estimate: ImportEstimate) {
  return [
    "Hello OMO-OYE, I'd like an exact quote to import a car.",
    `${input.source === 'AUCTION' ? 'Winning bid' : 'Car price'}: ${formatUsd(input.price)}`,
    [
      input.year,
      input.condition === 'NEW' ? 'New' : 'Used',
      labelOf(SIZES, input.size),
      labelOf(ENGINES, input.engine),
    ]
      .filter(Boolean)
      .join(', '),
    `Distance to the US port: ${labelOf(TRUCKING, input.trucking)}`,
    `Shipping: ${labelOf(ROUTES, input.route)}`,
    `Delivery: ${labelOf(DELIVERY, input.delivery)}`,
    `Website estimate: ${formatUsd(estimate.total)}`,
  ].join('\n');
}
