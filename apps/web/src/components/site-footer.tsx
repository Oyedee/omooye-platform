import { MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import { brand } from '@/lib/brand';
import { type Contact, mapsLink } from '@/lib/site';
import type { PublicSettings } from '@/lib/types';
import { SocialLinks } from './social-links';
import { TaglineBar } from './brand-bits';

/** The navy ContactBand from the flyers: phone first and large, address under it. */
export function SiteFooter({
  contact,
  socialLinks = {},
}: {
  contact: Contact;
  socialLinks?: PublicSettings['socialLinks'];
}) {
  return (
    <footer className="mt-12">
      <div className="rounded-t-band bg-brand-navy text-ink-on-navy">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-[2fr_1fr] md:px-6">
          <div className="flex flex-col gap-3">
            <a
              href={contact.phoneHref}
              className="flex items-center gap-3 text-headline hover:underline"
            >
              <Phone aria-hidden size={28} />
              {contact.phoneDisplay}
            </a>
            <a
              href={mapsLink(contact.address)}
              className="flex items-center gap-3 text-body hover:underline"
              rel="noopener"
              target="_blank"
            >
              <MapPin aria-hidden size={20} />
              {contact.address}
            </a>
            <p className="mt-2 max-w-prose text-body-sm opacity-80">{brand.promise}</p>
            <SocialLinks links={socialLinks} tone="navy" />
          </div>
          <nav aria-label="Footer" className="flex flex-col gap-2 font-ui text-label">
            <Link href="/vehicles" className="hover:underline">
              Cars for sale
            </Link>
            <Link href="/about" className="hover:underline">
              About OMO-OYE
            </Link>
            <Link href="/contact" className="hover:underline">
              Contact and directions
            </Link>
            <Link href="/privacy" className="hover:underline">
              Privacy policy
            </Link>
          </nav>
        </div>
      </div>
      <TaglineBar>{brand.descriptor}</TaglineBar>
      <p className="bg-ink py-3 text-center text-caption text-white/70">
        © {new Date().getFullYear()} {brand.name}
      </p>
    </footer>
  );
}
