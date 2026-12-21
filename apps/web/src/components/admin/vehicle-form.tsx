'use client';

import { type FormEvent, useMemo, useState } from 'react';
import { AdminApiError } from '@/lib/admin/client';
import type { AdminVehicle, Category, Make } from '@/lib/admin/types';
import { conditionLabel, sourceLabel } from '@/lib/format';
import { Button, Checkbox, ErrorNotice, Field, inputClass } from './ui';

const CONDITIONS = Object.entries(conditionLabel);
const SOURCES = [['', 'Not recorded'], ...Object.entries(sourceLabel)] as const;
const CUSTOMS = [
  ['CLEARED', 'Duty paid'],
  ['NOT_CLEARED', 'Duty not paid'],
  ['NOT_APPLICABLE', 'Not applicable'],
] as const;
const REGISTRATION = [
  ['UNREGISTERED', 'Not registered'],
  ['REGISTERED', 'Registered'],
] as const;
const TRANSMISSIONS = ['AUTOMATIC', 'MANUAL', 'CVT'];
const FUELS = ['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC'];
const PRICE_INCLUDES = [
  ['CUSTOMS_DUTY', 'Customs duty'],
  ['REGISTRATION', 'Registration'],
  ['PLATE_NUMBERS', 'Plate numbers'],
  ['DELIVERY', 'Delivery'],
] as const;

interface Values {
  title: string;
  makeId: string;
  modelId: string;
  categoryId: string;
  year: string;
  price: string;
  priceNegotiable: boolean;
  priceIncludes: string[];
  condition: string;
  source: string;
  vin: string;
  customsStatus: string;
  registrationStatus: string;
  platesIncluded: boolean;
  transmission: string;
  fuelType: string;
  mileage: string;
  mileageUnit: string;
  exteriorColor: string;
  interiorColor: string;
  description: string;
  features: string;
  specifications: string;
  videoUrl: string;
}

function initialValues(v?: AdminVehicle): Values {
  return {
    title: v?.title ?? '',
    makeId: v?.make.id ?? '',
    modelId: v?.model.id ?? '',
    categoryId: v?.category.id ?? '',
    year: v ? String(v.year) : '',
    price: v ? String(v.price) : '',
    priceNegotiable: v?.priceNegotiable ?? false,
    priceIncludes: v?.priceIncludes ?? [],
    condition: v?.condition ?? 'USED_CLEAN',
    source: v?.source ?? '',
    vin: v?.vin ?? '',
    customsStatus: v?.customsStatus ?? 'NOT_CLEARED',
    registrationStatus: v?.registrationStatus ?? 'UNREGISTERED',
    platesIncluded: v?.platesIncluded ?? false,
    transmission: v?.transmission ?? 'AUTOMATIC',
    fuelType: v?.fuelType ?? 'PETROL',
    mileage: v?.mileage === null || v?.mileage === undefined ? '' : String(v.mileage),
    mileageUnit: v?.mileageUnit ?? 'MI',
    exteriorColor: v?.exteriorColor ?? '',
    interiorColor: v?.interiorColor ?? '',
    description: v?.description ?? '',
    features: (v?.features ?? []).join('\n'),
    specifications: Object.entries(v?.specifications ?? {})
      .map(([key, value]) => `${key}: ${value}`)
      .join('\n'),
    videoUrl: v?.videoUrl ?? '',
  };
}

/** Form values → the API's body (VEH-002). Empty optional fields are left out. */
function toPayload(values: Values) {
  const optional = (value: string) => value.trim() || undefined;
  const specs = Object.fromEntries(
    values.specifications
      .split('\n')
      .map((line) => line.split(':'))
      .filter((parts) => parts.length >= 2 && parts[0]!.trim())
      .map(([key, ...rest]) => [key!.trim(), rest.join(':').trim()]),
  );
  return {
    title: values.title.trim(),
    makeId: values.makeId,
    modelId: values.modelId,
    categoryId: values.categoryId,
    year: Number(values.year),
    price: Number(values.price),
    priceNegotiable: values.priceNegotiable,
    priceIncludes: values.priceIncludes,
    condition: values.condition,
    source: optional(values.source),
    vin: optional(values.vin),
    customsStatus: values.customsStatus,
    registrationStatus: values.registrationStatus,
    platesIncluded: values.platesIncluded,
    transmission: optional(values.transmission),
    fuelType: optional(values.fuelType),
    mileage: values.mileage === '' ? undefined : Number(values.mileage),
    mileageUnit: values.mileageUnit,
    exteriorColor: optional(values.exteriorColor),
    interiorColor: optional(values.interiorColor),
    description: values.description.trim(),
    features: values.features
      .split('\n')
      .map((f) => f.trim())
      .filter(Boolean),
    specifications: specs,
    videoUrl: optional(values.videoUrl),
  };
}

/**
 * ADM-005, ADM-006: add or edit a vehicle. Editing sends only the fields that changed, so
 * the audit log lists exactly what moved. Stock number, slug and currency are the API's.
 */
export function VehicleForm({
  vehicle,
  makes,
  categories,
  readOnly = false,
  onSubmit,
}: {
  vehicle?: AdminVehicle;
  makes: Make[];
  categories: Category[];
  readOnly?: boolean;
  onSubmit: (body: Record<string, unknown>) => Promise<unknown>;
}) {
  const initial = useMemo(() => initialValues(vehicle), [vehicle]);
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<AdminApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setSaved(false);
    setValues((current) => ({ ...current, [key]: value }));
  };
  const err = (field: string) => error?.fieldError(field);

  const make = makes.find((m) => m.id === values.makeId);
  const models = make?.models.filter((m) => m.isActive || m.id === values.modelId) ?? [];
  const suggestedTitle = [
    values.year,
    make?.name,
    models.find((m) => m.id === values.modelId)?.name,
  ]
    .filter(Boolean)
    .join(' ');

  const payload = toPayload(values);
  const changes = vehicle
    ? Object.fromEntries(
        Object.entries(payload).filter(
          ([key, value]) =>
            JSON.stringify(value ?? null) !==
            JSON.stringify((toPayload(initial) as Record<string, unknown>)[key] ?? null),
        ),
      )
    : payload;
  const dirty = Object.keys(changes).length > 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!dirty) return;
    setBusy(true);
    setError(null);
    try {
      // On edit, a cleared optional field is sent as null so the API clears it.
      const body = vehicle
        ? Object.fromEntries(
            Object.entries(changes).map(([k, v]) => [k, v === undefined ? null : v]),
          )
        : changes;
      await onSubmit(body);
      setSaved(true);
    } catch (e) {
      setError(e instanceof AdminApiError ? e : new AdminApiError(0, (e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  const select = (key: keyof Values, options: readonly (readonly [string, string])[]) => (
    <select
      value={values[key] as string}
      onChange={(e) => set(key, e.target.value as never)}
      className={inputClass}
      disabled={readOnly}
    >
      {options.map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
  const text = (key: keyof Values, props: Record<string, unknown> = {}) => (
    <input
      value={values[key] as string}
      onChange={(e) => set(key, e.target.value as never)}
      className={inputClass}
      disabled={readOnly}
      {...props}
    />
  );
  const titleCase = (v: string) => v.charAt(0) + v.slice(1).toLowerCase();

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <ErrorNotice error={error} />

      <fieldset className="grid gap-4 md:grid-cols-3" disabled={readOnly}>
        <legend className="mb-2 text-title">The car</legend>
        <Field label="Make" required error={err('makeId')}>
          <select
            value={values.makeId}
            onChange={(e) => {
              set('makeId', e.target.value);
              set('modelId', '');
            }}
            className={inputClass}
            required
          >
            <option value="">Choose a make</option>
            {makes
              .filter((m) => m.isActive || m.id === values.makeId)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Model" required error={err('modelId')}>
          <select
            value={values.modelId}
            onChange={(e) => set('modelId', e.target.value)}
            className={inputClass}
            required
            disabled={!make}
          >
            <option value="">{make ? 'Choose a model' : 'Choose a make first'}</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Year" required error={err('year')}>
          {text('year', {
            type: 'number',
            inputMode: 'numeric',
            min: 1950,
            max: new Date().getFullYear() + 1,
            required: true,
          })}
        </Field>
        <Field label="Category" required error={err('categoryId')}>
          <select
            value={values.categoryId}
            onChange={(e) => set('categoryId', e.target.value)}
            className={inputClass}
            required
          >
            <option value="">Choose a category</option>
            {categories
              .filter((c) => c.isActive || c.id === values.categoryId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Condition" required error={err('condition')}>
          {select('condition', CONDITIONS)}
        </Field>
        <Field label="Source" hint="Where we bought it." error={err('source')}>
          {select('source', SOURCES)}
        </Field>
        <Field
          label="Listing title"
          required
          error={err('title')}
          hint={
            suggestedTitle && values.title !== suggestedTitle ? (
              <button
                type="button"
                className="text-link underline decoration-link/30 underline-offset-4 hover:decoration-link"
                onClick={() => set('title', suggestedTitle)}
              >
                Use &ldquo;{suggestedTitle}&rdquo;
              </button>
            ) : undefined
          }
        >
          {text('title', { required: true, maxLength: 255 })}
        </Field>
      </fieldset>

      <fieldset className="grid gap-4 md:grid-cols-3" disabled={readOnly}>
        <legend className="mb-2 text-title">Price (USD)</legend>
        <Field label="Price in US dollars" required error={err('price')}>
          {text('price', { type: 'number', inputMode: 'decimal', min: 1, step: 1, required: true })}
        </Field>
        <div className="flex items-end pb-2">
          <Checkbox
            label="Price is negotiable"
            checked={values.priceNegotiable}
            onChange={(e) => set('priceNegotiable', e.target.checked)}
          />
        </div>
        <fieldset className="flex flex-col gap-1 md:col-span-3">
          <legend className="font-ui text-label font-semibold">The price includes</legend>
          <div className="flex flex-wrap gap-4">
            {PRICE_INCLUDES.map(([value, label]) => (
              <Checkbox
                key={value}
                label={label}
                checked={values.priceIncludes.includes(value)}
                onChange={(e) =>
                  set(
                    'priceIncludes',
                    e.target.checked
                      ? [...values.priceIncludes, value]
                      : values.priceIncludes.filter((v) => v !== value),
                  )
                }
              />
            ))}
          </div>
        </fieldset>
      </fieldset>

      <fieldset className="grid gap-4 md:grid-cols-3" disabled={readOnly}>
        <legend className="mb-2 text-title">Documents</legend>
        <Field
          label="VIN or chassis number"
          error={err('vin')}
          hint="Needed to publish. Only the last 6 characters are shown on the website."
        >
          {text('vin', { className: `${inputClass} font-mono uppercase`, maxLength: 30 })}
        </Field>
        <Field label="Customs duty" required error={err('customsStatus')}>
          {select('customsStatus', CUSTOMS)}
        </Field>
        <Field label="Registration" required error={err('registrationStatus')}>
          {select('registrationStatus', REGISTRATION)}
        </Field>
        <div className="md:col-span-3">
          <Checkbox
            label="Plate numbers included"
            checked={values.platesIncluded}
            onChange={(e) => set('platesIncluded', e.target.checked)}
          />
        </div>
      </fieldset>

      <fieldset className="grid gap-4 md:grid-cols-3" disabled={readOnly}>
        <legend className="mb-2 text-title">Details</legend>
        <Field label="Mileage" error={err('mileage')}>
          <div className="flex gap-2">
            {text('mileage', { type: 'number', inputMode: 'numeric', min: 0 })}
            <select
              aria-label="Mileage unit"
              value={values.mileageUnit}
              onChange={(e) => set('mileageUnit', e.target.value)}
              className={`${inputClass} w-24`}
            >
              <option value="MI">mi</option>
              <option value="KM">km</option>
            </select>
          </div>
        </Field>
        <Field label="Transmission" error={err('transmission')}>
          {select(
            'transmission',
            [...new Set([...TRANSMISSIONS, values.transmission].filter(Boolean))].map(
              (v) => [v, titleCase(v)] as const,
            ),
          )}
        </Field>
        <Field label="Fuel" error={err('fuelType')}>
          {select(
            'fuelType',
            [...new Set([...FUELS, values.fuelType].filter(Boolean))].map(
              (v) => [v, titleCase(v)] as const,
            ),
          )}
        </Field>
        <Field label="Exterior colour" error={err('exteriorColor')}>
          {text('exteriorColor', { maxLength: 100 })}
        </Field>
        <Field label="Interior colour" error={err('interiorColor')}>
          {text('interiorColor', { maxLength: 100 })}
        </Field>
        <Field
          label="Walkaround video"
          error={err('videoUrl')}
          hint="An https YouTube or Instagram link."
        >
          {text('videoUrl', { type: 'url', placeholder: 'https://www.youtube.com/watch?v=…' })}
        </Field>
        <Field label="Description" required error={err('description')} className="md:col-span-3">
          <textarea
            rows={5}
            value={values.description}
            onChange={(e) => set('description', e.target.value)}
            className={inputClass}
            required
            minLength={10}
          />
        </Field>
        <Field
          label="Features"
          hint="One per line."
          error={err('features')}
          className="md:col-span-2"
        >
          <textarea
            rows={5}
            value={values.features}
            onChange={(e) => set('features', e.target.value)}
            className={inputClass}
            placeholder={'Leather seats\nReverse camera'}
          />
        </Field>
        <Field
          label="Specifications"
          hint="One per line, as name: value."
          error={err('specifications')}
        >
          <textarea
            rows={5}
            value={values.specifications}
            onChange={(e) => set('specifications', e.target.value)}
            className={inputClass}
            placeholder={'Engine: 2.5L\nDoors: 4'}
          />
        </Field>
      </fieldset>

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant={vehicle ? 'navy' : 'primary'} disabled={busy || !dirty}>
            {busy ? 'Saving…' : vehicle ? 'Save changes' : 'Create draft'}
          </Button>
          {saved && (
            <span role="status" className="text-body-sm text-success">
              Saved.
            </span>
          )}
          {vehicle && dirty && !busy && (
            <span className="text-body-sm text-ink-muted">Unsaved changes</span>
          )}
        </div>
      )}
    </form>
  );
}
