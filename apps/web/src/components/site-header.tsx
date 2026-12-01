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

/** WEB-001, WEB-009. The mobile menu is a <details> element, so it works without JavaScript. */
export function SiteHeader({ contact }: { contact: Contact }) {
  const links = NAV.map((item) => (
    <Link
      key={item.href}
      href={item.href}
      className="font-ui text-label font-semibold hover:text-link"
    >
      {item.label}
    </Link>
  ));
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2 md:px-6">
        <Link href="/" aria-label={`${brand.name} home`} className="shrink-0">
          <Image
            src="/brand/omooye-logo-compact.png"
            alt={brand.name}
            // Displayed at most 96px tall (h-24); the file is 766 × 466.
            width={158}
            height={96}
            priority
            className="h-20 w-auto md:h-24"
          />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {links}
          <a href={contact.phoneHref} className={buttonClass('navy')}>
            <Phone aria-hidden size={18} />
            {contact.phoneDisplay}
          </a>
        </nav>
        <details className="group relative md:hidden">
          <summary
            className="flex cursor-pointer list-none items-center gap-2 rounded-md border border-border-strong px-3 py-2 font-ui text-label font-semibold [&::-webkit-details-marker]:hidden"
            aria-label="Menu"
          >
            <Menu aria-hidden size={20} />
            Menu
          </summary>
          <nav
            aria-label="Main"
            className="absolute right-0 z-20 mt-2 flex w-64 flex-col gap-4 rounded-lg bg-surface-raised p-6 shadow-lift"
          >
            {links}
            <a href={contact.phoneHref} className={buttonClass('navy')}>
              <Phone aria-hidden size={18} />
              Call {contact.phoneDisplay}
            </a>
          </nav>
        </details>
      </div>
    </header>
  );
}
