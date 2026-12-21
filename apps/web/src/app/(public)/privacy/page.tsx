import type { Metadata } from 'next';
import { getSettings } from '@/lib/api';
import { brand } from '@/lib/brand';
import { contactFrom, PRIVACY_POLICY_VERSION } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'How OMO-OYE Enterprise collects, uses and protects your personal information.',
  alternates: { canonical: '/privacy' },
};

/**
 * AM-07 / FR-007. Describes what the platform actually does. Changing it means a new
 * PRIVACY_POLICY_VERSION here and the same value in the `privacy_policy_version` setting.
 */
export default async function PrivacyPage() {
  const contact = contactFrom(await getSettings());
  const h2 = 'mt-4 font-display text-headline';
  return (
    <article className="mx-auto my-8 flex max-w-3xl flex-col gap-5 rounded-xl bg-surface px-6 py-10 text-body-lg shadow-card md:px-12 md:py-14">
      <h1 className="font-display text-display-lg">Privacy policy</h1>
      <p className="text-body text-ink-muted">Version {PRIVACY_POLICY_VERSION}</p>

      <p>
        {brand.name} (&ldquo;we&rdquo;) sells cars bought at US auctions and ships cars, goods and
        luggage from {contact.address} to Nigeria. This policy explains what we do with the details
        you give us on this website, in line with the Nigeria Data Protection Act 2023.
      </p>

      <h2 className={h2}>What we collect</h2>
      <ul className="list-disc pl-6 marker:text-brand-orange">
        <li>
          When you send an enquiry: your name, phone number, email if you give it, your message, the
          car you asked about, how and when you would like us to contact you, and any car you want
          to swap.
        </li>
        <li>The date and time you agreed to this policy, and which version you agreed to.</li>
        <li>Whether you asked to hear about cars that match what you are looking for.</li>
        <li>
          When you call or message us and we write the conversation down: the same kinds of details.
        </li>
      </ul>

      <h2 className={h2}>Why we use it</h2>
      <p>
        To answer your enquiry, arrange inspections, and sell and deliver your car. We use your
        details for news about cars only if you ticked that box, and you can ask us to stop at any
        time.
      </p>

      <h2 className={h2}>Visit statistics</h2>
      <p>
        We count page views and clicks on our WhatsApp and phone buttons to see which cars interest
        people. Your browser keeps a random ID for this. We store only a scrambled form of it that
        changes every day, so we cannot follow you from one day to the next. We do not store your IP
        address and we do not use advertising trackers.
      </p>

      <h2 className={h2}>Who sees it</h2>
      <p>
        Our own staff, to answer you. Companies that run our website, database and email for us
        process it on our behalf. We do not sell your details.
      </p>

      <h2 className={h2}>How long we keep it</h2>
      <p>
        If we have not heard from you for 24 months, we remove your name, phone number, email and
        messages automatically. We keep only anonymous counts, such as how many enquiries we
        received.
      </p>

      <h2 className={h2}>Your rights</h2>
      <p>
        You can ask for a copy of the details we hold about you, ask us to correct them, ask us to
        delete them, or withdraw your consent. Call us on{' '}
        <a href={contact.phoneHref} className="text-link underline">
          {contact.phoneDisplay}
        </a>
        {contact.email && (
          <>
            {' '}
            or email{' '}
            <a href={`mailto:${contact.email}`} className="text-link underline">
              {contact.email}
            </a>
          </>
        )}
        . If you are unhappy with how we handle your details, you can complain to the Nigeria Data
        Protection Commission.
      </p>
    </article>
  );
}
