'use client';

import { CircleAlert, CircleCheck } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useId, useRef, useState } from 'react';
import { type FieldError, submitEnquiry } from '@/lib/browser-api';
import { localDate } from '@/lib/dates';
import { buttonClass } from './button';
import { controlClass, fieldClass, hintClass } from './form-styles';

const TYPES = [
  ['INSPECTION', 'Inspection or test drive'],
  ['PRICE', 'Price question'],
  ['FINANCING', 'Financing question'],
  ['SWAP', 'Swap / trade-in'],
  ['GENERAL', 'General question'],
] as const;

const CHANNELS = [
  ['WHATSAPP', 'WhatsApp'],
  ['PHONE', 'Phone call'],
  ['EMAIL', 'Email'],
] as const;

const TIMES = [
  ['MORNING', 'Morning'],
  ['AFTERNOON', 'Afternoon'],
  ['EVENING', 'Evening'],
] as const;

/** Fields with their own error text on the form. */
const FORM_FIELDS = [
  'fullName',
  'phone',
  'email',
  'enquiryType',
  'message',
  'preferredDate',
  'consent',
];

const newKey = () => crypto.randomUUID();
const today = () => localDate();

const field = fieldClass;
const control = controlClass;
const hint = hintClass;

/**
 * ENQ-011 / FR-006: the website enquiry form. Name, phone, type, message and consent are
 * required; the API checks everything again, sets the source and normalises the phone.
 * One Idempotency-Key per form, so a double click or a retry can't create two enquiries.
 */
export function EnquiryForm({
  vehicle,
  privacyPolicyVersion,
}: {
  vehicle?: { id: string; title: string; stockNumber: string };
  privacyPolicyVersion: string;
}) {
  const id = useId();
  const keyRef = useRef(newKey());
  const summaryRef = useRef<HTMLDivElement>(null);
  const [type, setType] = useState('');
  const [swap, setSwap] = useState(false);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null | undefined>(undefined);

  const errorFor = (name: string) => errors.find((e) => e.field === name)?.message;
  const invalid = (name: string) => (errorFor(name) ? true : undefined);
  const describedBy = (name: string, extra?: string) =>
    [errorFor(name) ? `${id}-${name}-error` : null, extra].filter(Boolean).join(' ') || undefined;
  const errorText = (name: string) =>
    errorFor(name) ? (
      <span id={`${id}-${name}-error`} className="font-sans text-body-sm font-normal text-danger">
        {errorFor(name)}
      </span>
    ) : null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    const text = (name: string) => {
      const value = data.get(name);
      return typeof value === 'string' && value.trim() ? value.trim() : undefined;
    };
    const body = {
      fullName: text('fullName'),
      phone: text('phone') ?? '',
      email: text('email'),
      enquiryType: text('enquiryType'),
      message: text('message'),
      vehicleId: vehicle?.id,
      preferredChannel: text('preferredChannel'),
      preferredTime: text('preferredTime'),
      preferredDate: type === 'INSPECTION' ? text('preferredDate') : undefined,
      hasSwapVehicle: swap || undefined,
      swapMake: swap ? text('swapMake') : undefined,
      swapModel: swap ? text('swapModel') : undefined,
      swapYear: swap && text('swapYear') ? Number(text('swapYear')) : undefined,
      consent: data.get('consent') === 'on',
      marketingOptIn: data.get('marketingOptIn') === 'on',
      website: text('website'),
    };

    // Catch empty required fields here; the API checks everything again.
    const missing: FieldError[] = [];
    if (!body.fullName) missing.push({ field: 'fullName', message: 'Enter your full name' });
    if (!body.phone) missing.push({ field: 'phone', message: 'Enter your phone number' });
    if (!body.enquiryType)
      missing.push({ field: 'enquiryType', message: 'Choose what your enquiry is about' });
    if (!body.message)
      missing.push({ field: 'message', message: 'Tell us what you would like to know' });
    if (!body.consent) {
      missing.push({
        field: 'consent',
        message: 'Please accept the privacy policy so we can contact you',
      });
    }
    if (missing.length) {
      setErrors(missing);
      setMessage('Please check the highlighted fields.');
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }

    setSending(true);
    setErrors([]);
    setMessage(null);
    const result = await submitEnquiry(body, keyRef.current);
    setSending(false);
    if (result.ok) {
      setReference(result.reference);
      keyRef.current = newKey();
      return;
    }
    setErrors(result.errors);
    // Errors about things with no box on the form (the car, for one) go in the message itself.
    const unplaced = result.errors
      .filter((e) => !FORM_FIELDS.includes(e.field))
      .map((e) => e.message);
    setMessage(
      unplaced.length
        ? unplaced.join(' ')
        : result.errors.length
          ? 'Please check the highlighted fields.'
          : result.message,
    );
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  if (reference !== undefined) {
    return (
      <div
        role="status"
        className="flex flex-col gap-3 rounded-xl bg-success-soft p-6 ring-1 ring-success/20"
      >
        <p className="flex items-center gap-2 text-title text-success">
          <CircleCheck aria-hidden size={24} />
          Thank you, we have your enquiry
        </p>
        {reference && (
          <p className="text-body">
            Your reference is <span className="font-mono font-semibold">{reference}</span>. Quote it
            if you call us.
          </p>
        )}
        <p className="text-body text-ink-muted">
          Our sales team will contact you the way you asked. If it is urgent, call us.
        </p>
        <button
          type="button"
          onClick={() => setReference(undefined)}
          className={`${buttonClass('outline')} w-fit`}
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form
      onChange={(event) => {
        // Editing a field clears its error.
        const target = event.target;
        const name =
          target instanceof HTMLInputElement ||
          target instanceof HTMLSelectElement ||
          target instanceof HTMLTextAreaElement
            ? target.name
            : '';
        if (name && errors.some((e) => e.field === name)) {
          setErrors((current) => current.filter((e) => e.field !== name));
        }
      }}
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-5"
      aria-describedby={`${id}-required`}
    >
      <p id={`${id}-required`} className="text-body-sm text-ink-muted">
        {vehicle ? (
          <>
            About the <strong>{vehicle.title}</strong> (
            <span className="font-mono">{vehicle.stockNumber}</span>).{' '}
          </>
        ) : null}
        Fields marked * are required.
      </p>

      {message && (
        <div
          ref={summaryRef}
          tabIndex={-1}
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-danger-soft p-4 text-body text-danger ring-1 ring-danger/20"
        >
          <CircleAlert aria-hidden size={20} className="mt-0.5 shrink-0" />
          {message}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={field}>
          Full name *
          <input
            name="fullName"
            autoComplete="name"
            required
            className={control}
            aria-invalid={invalid('fullName')}
            aria-describedby={describedBy('fullName')}
          />
          {errorText('fullName')}
        </label>
        <label className={field}>
          Phone number *
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            required
            className={control}
            aria-invalid={invalid('phone')}
            aria-describedby={describedBy('phone', `${id}-phone-hint`)}
          />
          <span id={`${id}-phone-hint`} className={hint}>
            Nigerian numbers as you dial them (0803 123 4567); others with the country code.
          </span>
          {errorText('phone')}
        </label>
      </div>

      <label className={field}>
        Email (optional)
        <input
          name="email"
          type="email"
          autoComplete="email"
          className={control}
          aria-invalid={invalid('email')}
          aria-describedby={describedBy('email')}
        />
        {errorText('email')}
      </label>

      <label className={field}>
        What is it about? *
        <select
          name="enquiryType"
          required
          value={type}
          onChange={(e) => setType(e.target.value)}
          className={control}
          aria-invalid={invalid('enquiryType')}
          aria-describedby={describedBy('enquiryType')}
        >
          <option value="" disabled>
            Choose one
          </option>
          {TYPES.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {errorText('enquiryType')}
      </label>

      <label className={field}>
        Your message *
        <textarea
          name="message"
          rows={4}
          required
          maxLength={2000}
          className={control}
          aria-invalid={invalid('message')}
          aria-describedby={describedBy('message')}
        />
        {errorText('message')}
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="font-ui text-label font-semibold">How should we reach you?</legend>
        <div className="flex flex-wrap gap-2">
          {CHANNELS.map(([value, label]) => (
            <label
              key={value}
              className="pressable flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-surface px-4 py-2 text-body shadow-card has-[:checked]:bg-brand-navy has-[:checked]:text-ink-on-navy"
            >
              <input
                type="radio"
                name="preferredChannel"
                value={value}
                className="size-4 accent-brand-orange"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className={field}>
          Best time to call
          <select name="preferredTime" defaultValue="" className={control}>
            <option value="">Any time</option>
            {TIMES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {type === 'INSPECTION' && (
          <label className={field}>
            Preferred date
            <input
              name="preferredDate"
              type="date"
              min={today()}
              className={control}
              aria-invalid={invalid('preferredDate')}
              aria-describedby={describedBy('preferredDate')}
            />
            {errorText('preferredDate')}
          </label>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <label className="flex items-center gap-2 text-body">
          <input
            type="checkbox"
            checked={swap}
            onChange={(e) => setSwap(e.target.checked)}
            className="size-4 accent-brand-navy"
          />
          I have a car to swap
        </label>
        {swap && (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={field}>
              Make
              <input name="swapMake" placeholder="Toyota" className={control} />
            </label>
            <label className={field}>
              Model
              <input name="swapModel" placeholder="Corolla" className={control} />
            </label>
            <label className={field}>
              Year
              <input
                name="swapYear"
                type="number"
                inputMode="numeric"
                min={1950}
                max={2100}
                className={control}
              />
            </label>
          </div>
        )}
      </div>

      {/* Honeypot (hidden from people and screen readers) */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="flex flex-col gap-3 border-t border-border pt-4">
        <label className="flex items-start gap-2 text-body">
          <input
            type="checkbox"
            name="consent"
            required
            className="mt-1 size-4 shrink-0 accent-brand-navy"
            aria-invalid={invalid('consent')}
            aria-describedby={describedBy('consent')}
          />
          <span>
            I agree that OMO-OYE Enterprise may store these details to answer my enquiry, as
            described in the{' '}
            <Link href="/privacy" target="_blank" className="text-link underline">
              privacy policy
            </Link>{' '}
            (version {privacyPolicyVersion}). *
          </span>
        </label>
        {errorText('consent')}
        <label className="flex items-start gap-2 text-body">
          <input
            type="checkbox"
            name="marketingOptIn"
            className="mt-1 size-4 shrink-0 accent-brand-navy"
          />
          <span>Send me news about cars that match what I am looking for (optional).</span>
        </label>
      </div>

      <button
        type="submit"
        disabled={sending}
        className={`${buttonClass('navy', 'lg')} w-full disabled:opacity-60 sm:w-fit`}
      >
        {sending ? 'Sending…' : 'Send enquiry'}
      </button>
    </form>
  );
}
