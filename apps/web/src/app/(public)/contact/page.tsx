import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import { buttonClass } from '@/components/button';
import { EnquiryForm } from '@/components/enquiry-form';
import { TrackedLink } from '@/components/tracked-link';
import { SocialLinks } from '@/components/social-links';
import { getFaqs, getSettings } from '@/lib/api';
import { contactFrom, mapsLink, PRIVACY_POLICY_VERSION, whatsappLink } from '@/lib/site';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Contact us',
  description:
    'Call, WhatsApp, write to or visit OMO-OYE Enterprise at 16405 Valencia Ave, Fontana, California.',
  alternates: { canonical: '/contact' },
};

/** WEB-012, ENQ-011: contact details and a general enquiry form. */
export default async function ContactPage() {
  const [settings, faqs] = await Promise.all([getSettings(), getFaqs()]);
  const contact = contactFrom(settings);
  const hours = settings?.businessHours ?? [];
  const item = 'flex items-start gap-3 text-body-lg';

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12 md:px-6">
      <h1 className="font-display text-display-lg">Talk to us</h1>
      <p className="text-body-lg text-ink-muted">
        Ask about a car, a shipment or a car you want us to find. Quote the stock number if
        you&apos;re asking about a listing.
      </p>
      <ul className="flex flex-col gap-5">
        <li className={item}>
          <Phone aria-hidden className="mt-1 shrink-0 text-link" />
          <TrackedLink
            href={contact.phoneHref}
            event="PHONE_CLICK"
            placement="CONTACT"
            className="underline"
          >
            {contact.phoneDisplay}
          </TrackedLink>
        </li>
        <li className={item}>
          <MapPin aria-hidden className="mt-1 shrink-0 text-link" />
          <a href={mapsLink(contact.address)} target="_blank" rel="noopener" className="underline">
            {contact.address}
          </a>
        </li>
        {contact.email && (
          <li className={item}>
            <Mail aria-hidden className="mt-1 shrink-0 text-link" />
            <a href={`mailto:${contact.email}`} className="underline">
              {contact.email}
            </a>
          </li>
        )}
        {hours.length > 0 && (
          <li className={item}>
            <Clock aria-hidden className="mt-1 shrink-0 text-link" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-6">
              {hours.map((row) => (
                <div key={row.label} className="contents">
                  <dt>{row.label}</dt>
                  <dd>{row.hours}</dd>
                </div>
              ))}
            </dl>
          </li>
        )}
      </ul>
      <div className="flex flex-wrap gap-3">
        {contact.whatsappDigits ? (
          <TrackedLink
            href={whatsappLink(contact.whatsappDigits, 'Hello OMO-OYE, I have a question.')}
            event="WHATSAPP_CLICK"
            placement="CONTACT"
            className={buttonClass('primary', 'lg')}
          >
            <MessageCircle aria-hidden size={20} />
            Send us a WhatsApp
          </TrackedLink>
        ) : (
          <TrackedLink
            href={contact.phoneHref}
            event="PHONE_CLICK"
            placement="CONTACT"
            className={buttonClass('primary', 'lg')}
          >
            <Phone aria-hidden size={20} />
            Call now
          </TrackedLink>
        )}
      </div>

      <section
        aria-labelledby="write-to-us"
        className="flex flex-col gap-4 border-t border-border pt-8"
      >
        <h2 id="write-to-us" className="font-display text-headline">
          Or write to us
        </h2>
        <EnquiryForm
          privacyPolicyVersion={settings?.privacyPolicyVersion ?? PRIVACY_POLICY_VERSION}
        />
      </section>

      {/* CMS-004 (AM-14): published FAQs, in the dashboard's order */}
      {faqs.length > 0 && (
        <section aria-labelledby="faqs" className="flex flex-col gap-4 border-t border-border pt-8">
          <h2 id="faqs" className="font-display text-headline">
            Questions people ask
          </h2>
          <div className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {faqs.map((faq) => (
              <details key={faq.id} className="group p-4">
                <summary className="cursor-pointer list-none text-title [&::-webkit-details-marker]:hidden">
                  <span className="mr-2 inline-block text-link transition-transform group-open:rotate-90">
                    ›
                  </span>
                  {faq.question}
                </summary>
                <p className="mt-2 pl-5 text-body whitespace-pre-line text-ink-muted">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      )}

      <SocialLinks links={settings?.socialLinks ?? {}} heading="Follow us" />
    </div>
  );
}
