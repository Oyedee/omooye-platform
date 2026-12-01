import { brand } from '@/lib/brand';

export function ContactBand() {
  return (
    <footer className="rounded-t-band bg-brand-navy text-ink-on-navy">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-12 md:px-6">
        <a href={brand.phoneHref} className="text-headline hover:underline">
          {brand.phoneDisplay}
        </a>
        <p className="text-body">{brand.address}</p>
        <p className="mt-4 font-ui text-caption tracking-[0.28em] uppercase">{brand.descriptor}</p>
      </div>
    </footer>
  );
}
