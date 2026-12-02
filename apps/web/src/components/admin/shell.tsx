'use client';

import {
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
  { href: '/admin/settings', label: 'Settings', Icon: Settings, roles: ['SUPER_ADMIN'] },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, logout } = useSession();
  const pathname = usePathname();
  const items = NAV.filter((item) => item.roles.includes(user.role));
  const active = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);

  const links = (
    <ul className="flex flex-col gap-1">
      {items.map(({ href, label, Icon }) => (
        <li key={href}>
          <Link
            href={href}
            aria-current={active(href) ? 'page' : undefined}
            className="flex items-center gap-3 rounded-md px-3 py-2 font-ui text-label font-semibold hover:bg-white/10 aria-[current=page]:bg-white aria-[current=page]:text-brand-navy"
          >
            <Icon aria-hidden size={18} />
            {label}
          </Link>
        </li>
      ))}
      <li>
        <a
          href="/"
          target="_blank"
          rel="noopener"
          className="flex items-center gap-3 rounded-md px-3 py-2 font-ui text-label hover:bg-white/10"
        >
          <ExternalLink aria-hidden size={18} />
          View website
        </a>
      </li>
    </ul>
  );

  const account = (
    <div className="flex flex-col gap-2 border-t border-white/20 pt-4">
      <p className="text-body-sm">
        {user.name}
        <span className="block text-caption opacity-75">{ROLE_LABEL[user.role]}</span>
      </p>
      <button
        type="button"
        onClick={logout}
        className="flex items-center gap-2 font-ui text-label hover:underline"
      >
        <LogOut aria-hidden size={16} />
        Sign out
      </button>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden flex-col gap-6 bg-brand-navy p-4 text-ink-on-navy lg:sticky lg:top-0 lg:flex lg:h-dvh">
        <Link href="/admin" className="rounded-md bg-white p-2">
          <Image
            src="/brand/omooye-logo-compact.png"
            alt="OMO-OYE dashboard"
            width={132}
            height={80}
            className="mx-auto h-16 w-auto"
          />
        </Link>
        <nav aria-label="Dashboard" className="flex-1 overflow-y-auto">
          {links}
        </nav>
        {account}
      </aside>

      <details className="group bg-brand-navy text-ink-on-navy lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 font-ui text-label font-semibold [&::-webkit-details-marker]:hidden">
          OMO-OYE dashboard
          <span className="flex items-center gap-2">
            <Menu aria-hidden size={20} />
            Menu
          </span>
        </summary>
        <nav aria-label="Dashboard" className="flex flex-col gap-4 px-4 pb-4">
          {links}
          {account}
        </nav>
      </details>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:px-8">
        {children}
      </main>
    </div>
  );
}
