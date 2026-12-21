import { ArrowUpRight, MapPin, Phone } from 'lucide-react';
import Link from 'next/link';
import { brand } from '@/lib/brand';
import { type Contact, mapsLink } from '@/lib/site';
import type { PublicSettings } from '@/lib/types';
import { SocialLinks } from './social-links';
import { TaglineBar } from './brand-bits';

const LINKS = [
  { href: '/vehicles', label: 'Cars for sale' },
  { href: '/about', label: 'About OMO-OYE' },
  { href: '/contact', label: 'Contact and directions' },
  { href: '/privacy', label: 'Privacy policy' },
];

/** The navy ContactBand from the flyers: phone first and large, address under it. */
export function SiteFooter({
  contact,
  socialLinks = {},
}: {
  contact: Contact;
  socialLinks?: PublicSettings['socialLinks'];
}) {
  return (
    <footer className="mt-16">
      <div className="relative overflow-hidden rounded-t-band bg-brand-navy text-ink-on-navy">
        {/* The heat line from the flyers' contact band */}
        <div aria-hidden className="h-1.5 bg-gradient-to-r from-brand-red to-brand-orange" />
        <div className="mx-auto max-w-6xl px-4 md:px-6">
          <div className="grid gap-10 py-12 md:grid-cols-[2fr_1fr] md:py-16">
            <div className="flex flex-col gap-4">
              <p className="font-ui text-eyebrow font-semibold tracking-[0.18em] text-white/70 uppercase">
                Talk to us
              </p>
              <a
                href={contact.phoneHref}
                className="flex w-fit items-center gap-3 font-display text-display-lg tabular-nums hover:text-brand-orange"
              >
                <Phone aria-hidden className="size-8 shrink-0 md:size-10" />
                {contact.phoneDisplay}
              </a>
              <a
                href={mapsLink(contact.address)}
                className="flex w-fit items-center gap-2 text-body text-white/85 hover:text-white hover:underline"
                rel="noopener"
                target="_blank"
              >
                <MapPin aria-hidden size={18} />
                {contact.address}
              </a>
              <p className="mt-2 max-w-prose text-body-sm text-white/70">{brand.promise}</p>
              <SocialLinks links={socialLinks} tone="navy" />
            </div>
            <nav aria-label="Footer" className="flex flex-col gap-1 font-ui text-label">
              {LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex items-center justify-between gap-2 border-b border-white/10 py-3 text-white/85 hover:text-white"
                >
                  {link.label}
                  <ArrowUpRight
                    aria-hidden
                    size={16}
                    className="opacity-50 transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                  />
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </div>
      <TaglineBar>{brand.descriptor}</TaglineBar>
      <p className="bg-ink py-3 text-center text-caption text-white/70">
        © {new Date().getFullYear()} {brand.name}
      </p>
    </footer>
  );
}
