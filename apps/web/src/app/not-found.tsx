import type { Metadata } from 'next';
import { ButtonLink } from '@/components/button';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { contactFrom } from '@/lib/site';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  const contact = contactFrom(null);
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader contact={contact} />
      <main className="mx-auto flex max-w-3xl flex-1 flex-col items-start gap-6 px-4 py-16 md:px-6">
        <h1 className="font-display text-display-lg">We can&apos;t find that page</h1>
        <p className="text-body-lg text-ink-muted">
          The car may no longer be listed, or the link may be mistyped.
        </p>
        <ButtonLink href="/vehicles">See cars for sale</ButtonLink>
      </main>
      <SiteFooter contact={contact} />
    </div>
  );
}
