'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
  ErrorNotice,
  Field,
  inputClass,
  PageHeader,
} from '@/components/admin/ui';
import { adminPost } from '@/lib/admin/client';
import { useSession } from '@/lib/admin/session';
import {
  type AdminVehicleSummary,
  type EnquiryDetail,
  type TeamMember,
  TYPE_LABEL,
} from '@/lib/admin/types';
import { useAction, useAdminData } from '@/lib/admin/use-api';

const SOURCES = [
  ['PHONE', 'Phone call'],
  ['WHATSAPP', 'WhatsApp conversation'],
  ['SHOWROOM', 'Showroom visit'],
  ['OTHER', 'Other'],
] as const;

/** ENQ-014 (AM-10): write down a conversation that didn't come through the website. */
export default function LogEnquiryPage() {
  const router = useRouter();
  const { can } = useSession();
  const action = useAction();
  const vehicles = useAdminData<AdminVehicleSummary[]>('/admin/vehicles?limit=50');
  const team = useAdminData<TeamMember[]>(can('SUPER_ADMIN') ? '/admin/users' : null);
  const [v, setV] = useState({
    source: 'PHONE',
    fullName: '',
    phone: '',
    email: '',
    enquiryType: 'PRICE',
    message: '',
    vehicleId: '',
    preferredChannel: '',
    preferredTime: '',
    hasSwapVehicle: false,
    swapMake: '',
    swapModel: '',
    swapYear: '',
    assignedToId: '',
  });
  const set = (key: keyof typeof v, value: string | boolean) =>
    setV((current) => ({ ...current, [key]: value }));
  const err = (field: string) => action.error?.fieldError(field);
  const text = (key: keyof typeof v, props: Record<string, unknown> = {}) => (
    <input
      value={v[key] as string}
      onChange={(e) => set(key, e.target.value)}
      className={inputClass}
      {...props}
    />
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const optional = (s: string) => s.trim() || undefined;
    const result = await action.run(() =>
      adminPost<EnquiryDetail>('/admin/enquiries', {
        source: v.source,
        fullName: v.fullName,
        phone: v.phone,
        email: optional(v.email),
        enquiryType: v.enquiryType,
        message: v.message,
        vehicleId: optional(v.vehicleId),
        preferredChannel: optional(v.preferredChannel),
        preferredTime: optional(v.preferredTime),
        hasSwapVehicle: v.hasSwapVehicle || undefined,
        swapMake: v.hasSwapVehicle ? optional(v.swapMake) : undefined,
        swapModel: v.hasSwapVehicle ? optional(v.swapModel) : undefined,
        swapYear: v.hasSwapVehicle && v.swapYear ? Number(v.swapYear) : undefined,
        assignedToId: optional(v.assignedToId),
      }),
    );
    if (result) router.push(`/admin/enquiries/${result.data.id}`);
  }

  return (
    <>
      <PageHeader
        title="Log an enquiry"
        description={
          can('SALES_REPRESENTATIVE')
            ? 'It is assigned to you.'
            : 'For conversations by phone, on WhatsApp or in the showroom.'
        }
      />
      <Card>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <ErrorNotice error={action.error} />
          </div>
          <Field label="How did they get in touch?" required error={err('source')}>
            <select
              value={v.source}
              onChange={(e) => set('source', e.target.value)}
              className={inputClass}
            >
              {SOURCES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="What about?" required error={err('enquiryType')}>
            <select
              value={v.enquiryType}
              onChange={(e) => set('enquiryType', e.target.value)}
              className={inputClass}
            >
              {Object.entries(TYPE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Customer's name" required error={err('fullName')}>
            {text('fullName', { required: true })}
          </Field>
          <Field
            label="Phone"
            required
            error={err('phone')}
            hint="Nigerian numbers as dialled; others with the country code."
          >
            {text('phone', { required: true, type: 'tel' })}
          </Field>
          <Field label="Email" error={err('email')}>
            {text('email', { type: 'email' })}
          </Field>
          <Field label="Vehicle" error={err('vehicleId')}>
            <select
              value={v.vehicleId}
              onChange={(e) => set('vehicleId', e.target.value)}
              className={inputClass}
            >
              <option value="">General enquiry</option>
              {vehicles.data
                ?.filter((car) => car.listingStatus !== 'ARCHIVED')
                .map((car) => (
                  <option key={car.id} value={car.id}>
                    {car.stockNumber} · {car.title}
                  </option>
                ))}
            </select>
          </Field>
          <Field
            label="What did they ask?"
            required
            error={err('message')}
            className="md:col-span-2"
          >
            <textarea
              rows={4}
              required
              value={v.message}
              onChange={(e) => set('message', e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Prefers">
            <select
              value={v.preferredChannel}
              onChange={(e) => set('preferredChannel', e.target.value)}
              className={inputClass}
            >
              <option value="">Not said</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="PHONE">Phone call</option>
              <option value="EMAIL">Email</option>
            </select>
          </Field>
          <Field label="Best time">
            <select
              value={v.preferredTime}
              onChange={(e) => set('preferredTime', e.target.value)}
              className={inputClass}
            >
              <option value="">Not said</option>
              <option value="MORNING">Morning</option>
              <option value="AFTERNOON">Afternoon</option>
              <option value="EVENING">Evening</option>
            </select>
          </Field>
          <div className="flex flex-col gap-3 md:col-span-2">
            <Checkbox
              label="They have a car to swap"
              checked={v.hasSwapVehicle}
              onChange={(e) => set('hasSwapVehicle', e.target.checked)}
            />
            {v.hasSwapVehicle && (
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Make">{text('swapMake')}</Field>
                <Field label="Model">{text('swapModel')}</Field>
                <Field label="Year" error={err('swapYear')}>
                  {text('swapYear', { type: 'number', min: 1950, max: 2100 })}
                </Field>
              </div>
            )}
          </div>
          {can('SUPER_ADMIN') && (
            <Field label="Assign to" error={err('assignedToId')}>
              <select
                value={v.assignedToId}
                onChange={(e) => set('assignedToId', e.target.value)}
                className={inputClass}
              >
                <option value="">Nobody yet</option>
                {team.data
                  ?.filter((u) => u.isActive)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          <div className="md:col-span-2">
            <Button type="submit" variant="primary" disabled={action.busy}>
              {action.busy ? 'Saving…' : 'Save enquiry'}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}
