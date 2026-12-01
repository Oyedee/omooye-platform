import Image from 'next/image';
import Link from 'next/link';
import { brand } from '@/lib/brand';

export function SiteHeader() {
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <Link href="/" aria-label={`${brand.name} home`} className="shrink-0">
          <Image
            src="/brand/omooye-logo-compact.png"
            alt={brand.name}
            width={766}
            height={466}
            priority
            className="h-24 w-auto"
          />
        </Link>
        <a
          href={brand.phoneHref}
          className="rounded-md bg-action px-4 py-3 font-ui text-label font-semibold text-on-action hover:bg-action-hover"
        >
          Call now
        </a>
      </div>
    </header>
  );
}
