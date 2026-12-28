'use client';

import {
  Calculator,
  Car,
  ChartColumn,
  CircleHelp,
  ExternalLink,
  FolderTree,
  Gauge,
  LogOut,
  Menu,
  MessageSquare,
  Quote,
  Settings,
  Tags,
  Users,
} from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useSession } from '@/lib/admin/session';
import { ROLE_LABEL, type Role } from '@/lib/admin/types';
import { MobileMenu } from '@/components/mobile-menu';

const ALL: Role[] = ['SUPER_ADMIN', 'INVENTORY_MANAGER', 'SALES_REPRESENTATIVE'];

/** ADM-010: each role sees the screens it can use. The API enforces the same rules. */
const NAV: { href: string; label: string; Icon: typeof Car; roles: Role[] }[] = [
  { href: '/admin', label: 'Overview', Icon: Gauge, roles: ALL },
  { href: '/admin/vehicles', label: 'Vehicles', Icon: Car, roles: ALL },
  { href: '/admin/enquiries', label: 'Enquiries', Icon: MessageSquare, roles: ALL },
  { href: '/admin/customers', label: 'Customers', Icon: Users, roles: ALL },
  {
    href: '/admin/categories',
    label: 'Categories',
    Icon: FolderTree,
    roles: ['SUPER_ADMIN', 'INVENTORY_MANAGER'],
  },
  {
    href: '/admin/makes',
    label: 'Makes and models',
    Icon: Tags,
    roles: ['SUPER_ADMIN', 'INVENTORY_MANAGER'],
  },
  {
    href: '/admin/analytics',
    label: 'Analytics',
    Icon: ChartColumn,
    roles: ['SUPER_ADMIN', 'INVENTORY_MANAGER'],
  },
  { href: '/admin/faqs', label: 'FAQs', Icon: CircleHelp, roles: ['SUPER_ADMIN'] },
  { href: '/admin/testimonials', label: 'Testimonials', Icon: Quote, roles: ['SUPER_ADMIN'] },
  {
    href: '/admin/import-rates',
    label: 'Import rates',
    Icon: Calculator,
    roles: ['SUPER_ADMIN'],
  },
  { href: '/admin/settings', label: 'Settings', Icon: Settings, roles: ['SUPER_ADMIN'] },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, logout } = useSession();
  const pathname = usePathname();
  const items = NAV.filter((item) => item.roles.includes(user.role));
  const active = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);

  const initials = user.name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const links = (
    <ul className="flex flex-col gap-0.5">
      {items.map(({ href, label, Icon }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={active(href) ? 'page' : undefined}
            className="group relative flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 font-ui text-label font-medium text-ink-muted transition-colors duration-150 ease-out hover:bg-surface-sunken hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:font-semibold aria-[current=page]:text-brand-navy aria-[current=page]:shadow-card"
          >
            <Icon
              aria-hidden
              size={18}
              className="shrink-0 text-ink-subtle group-hover:text-ink group-aria-[current=page]:text-brand-orange"
            />
            {label}
          </Link>
        </li>
      ))}
      <li className="mt-2 border-t border-border pt-2">
        <a
          href="/"
          target="_blank"
          rel="noopener"
          className="flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 font-ui text-label font-medium text-ink-muted hover:bg-surface-sunken hover:text-ink"
        >
          <ExternalLink aria-hidden size={18} className="text-ink-subtle" />
          View website
        </a>
      </li>
    </ul>
  );

  const account = (
    <div className="flex items-center gap-3 rounded-xl bg-surface p-3 shadow-card">
      <span
        aria-hidden
        className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-navy font-ui text-caption font-semibold text-ink-on-navy"
      >
        {initials}
      </span>
      <p className="min-w-0 flex-1 text-body-sm font-semibold">
        <span className="block truncate">{user.name}</span>
        <span className="block text-caption font-normal text-ink-muted">
          {ROLE_LABEL[user.role]}
        </span>
      </p>
      <button
        type="button"
        onClick={logout}
        aria-label="Sign out"
        title="Sign out"
        className="pressable grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-danger"
      >
        <LogOut aria-hidden size={16} />
      </button>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="hidden flex-col gap-6 border-r border-border bg-canvas p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <Link href="/admin" className="flex items-center gap-3 px-2 pt-1">
          <Image
            src="/brand/omooye-logo-compact.png"
            alt="OMO-OYE dashboard"
            width={79}
            height={48}
            className="h-12 w-auto"
          />
          <span className="font-ui text-caption font-semibold tracking-[0.16em] text-ink-subtle uppercase">
            Dashboard
          </span>
        </Link>
        <nav aria-label="Dashboard" className="-mx-1 flex-1 overflow-y-auto px-1">
          {links}
        </nav>
        {account}
      </aside>

      <MobileMenu className="group sticky top-0 z-30 border-b border-border bg-canvas/90 backdrop-blur-md lg:hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 py-2 font-ui text-label font-semibold [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            <Image
              src="/brand/omooye-logo-compact.png"
              alt=""
              width={59}
              height={36}
              className="h-9 w-auto"
            />
            OMO-OYE dashboard
          </span>
          <span className="flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 shadow-card">
            <Menu aria-hidden size={18} />
            Menu
          </span>
        </summary>
        <nav aria-label="Dashboard" className="flex flex-col gap-4 px-4 pb-4">
          {links}
          {account}
        </nav>
      </MobileMenu>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-8 md:py-10">
        {children}
      </main>
    </div>
  );
}
