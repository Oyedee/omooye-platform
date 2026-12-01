import Image from 'next/image';
import { brand } from '@/lib/brand';

// Placeholder homepage: proves the brand tokens, fonts and logo are wired up.
// The full homepage is ticket WEB-002.
export default function HomePage() {
  return (
    <section className="bg-surface-sky">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-2 md:px-6">
        <div className="flex flex-col gap-6">
          <p className="font-ui text-eyebrow tracking-[0.28em] text-ink-muted uppercase">
            {brand.descriptor}
          </p>
          <h1 className="font-display text-display-lg text-heat uppercase md:text-display-xl">
            USA to Nigeria
          </h1>
          <p className="max-w-prose text-body-lg">{brand.promise}</p>
        </div>
        <Image
          src="/brand/omooye-logo.png"
          alt=""
          width={1238}
          height={768}
          priority
          className="mx-auto h-auto w-full max-w-sm"
        />
      </div>
    </section>
  );
}
