import { Menu, Phone } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { brand } from '@/lib/brand';
import type { Contact } from '@/lib/site';
import { buttonClass } from './button';

const NAV = [
  { href: '/vehicles', label: 'Cars for sale' },
  { href: '/about', label: 'About us' },
  { href: '/contact', label: 'Contact' },
];

/**
 * WEB-001, WEB-009. A sticky bar: logo, a pill group of links, and the phone number as the
 * one call to action. The mobile menu is a <details> element, so it works without JavaScript.
 */
export function SiteHeader({ contact }: { contact: Contact }) {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-canvas/85 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/75">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2 md:px-6">
        <Link href="/" aria-label={`${brand.name} home`} className="shrink-0">
          <Image
            src="/brand/omooye-logo-compact.png"
            alt={brand.name}
            // Displayed at most 64px tall (h-16); the file is 766 × 466.
            width={105}
            height={64}
            priority
            className="h-14 w-auto md:h-16"
          />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-3 md:flex">
          <ul className="flex items-center gap-1 rounded-full bg-surface p-1 shadow-card">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="pressable block rounded-full px-4 py-2 font-ui text-label font-semibold text-ink-muted hover:bg-surface-sunken hover:text-ink"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <a href={contact.phoneHref} className={buttonClass('navy')}>
            <Phone aria-hidden size={18} />
            <span className="tabular-nums">{contact.phoneDisplay}</span>
          </a>
        </nav>
        <details className="group relative md:hidden">
          <summary
            className="pressable flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full bg-surface px-4 py-2 font-ui text-label font-semibold shadow-card [&::-webkit-details-marker]:hidden"
            aria-label="Menu"
          >
            <Menu aria-hidden size={20} />
            Menu
          </summary>
          <nav
            aria-label="Main"
            className="absolute right-0 z-40 mt-2 flex w-72 origin-top-right flex-col gap-1 rounded-xl bg-surface-raised p-2 shadow-pop"
          >
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-4 py-3 font-ui text-label font-semibold hover:bg-surface-sunken"
              >
                {item.label}
              </Link>
            ))}
            <a href={contact.phoneHref} className={`${buttonClass('navy')} mt-1`}>
              <Phone aria-hidden size={18} />
              Call {contact.phoneDisplay}
            </a>
          </nav>
        </details>
      </div>
    </header>
  );
}
