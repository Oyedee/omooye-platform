import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button';
import { getSettings } from '@/lib/api';
import { contactFrom, mapsLink, whatsappLink } from '@/lib/site';

export const revalidate = 60;

export const metadata: Metadata = {
  title: 'Contact us',
  description:
    'Call, WhatsApp or visit OMO-OYE Enterprise at 16405 Valencia Ave, Fontana, California.',
  alternates: { canonical: '/contact' },
};

/** Opening hours arrive as `{ "Mon–Fri": "9am–6pm", … }` once the CMS epic sets them. */
function hoursRows(value: unknown): [string, string][] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [];
  return Object.entries(value).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
}

/** WEB-012. The enquiry form arrives with the enquiries epic. */
export default async function ContactPage() {
  const settings = await getSettings();
  const contact = contactFrom(settings);
  const hours = hoursRows(settings?.businessHours);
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
          <a href={contact.phoneHref} className="underline">
            {contact.phoneDisplay}
          </a>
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
              {hours.map(([days, time]) => (
                <div key={days} className="contents">
                  <dt>{days}</dt>
                  <dd>{time}</dd>
                </div>
              ))}
            </dl>
          </li>
        )}
      </ul>
      <div className="flex flex-wrap gap-3">
        {contact.whatsappDigits ? (
          <ButtonLink
            href={whatsappLink(contact.whatsappDigits, 'Hello OMO-OYE, I have a question.')}
            size="lg"
            icon={<MessageCircle aria-hidden size={20} />}
          >
            Send us a WhatsApp
          </ButtonLink>
        ) : (
          <ButtonLink href={contact.phoneHref} size="lg" icon={<Phone aria-hidden size={20} />}>
            Call now
          </ButtonLink>
        )}
      </div>
    </div>
  );
}
