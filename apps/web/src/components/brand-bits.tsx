import type { ReactNode } from 'react';

/** The tagline strip (Auto Sales, Moving, and Exporting): a black rule over a dark-to-steel bar. */
export function TaglineBar({ children }: { children: ReactNode }) {
  return (
    <div className="bg-gradient-to-r from-ink to-tag-steel px-4 py-2.5 text-center font-ui text-eyebrow font-semibold tracking-[0.28em] text-white/90 uppercase">
      {children}
    </div>
  );
}

/** The flyer's kicker label above a headline: a small pill with a heat dot. */
export function Pill({
  children,
  tone = 'navy',
}: {
  children: ReactNode;
  tone?: 'navy' | 'orange';
}) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 font-ui text-eyebrow font-semibold tracking-[0.18em] uppercase ${
        tone === 'navy' ? 'bg-brand-navy/[0.07] text-brand-navy' : 'bg-brand-orange text-on-orange'
      }`}
    >
      {tone === 'navy' && <span aria-hidden className="size-1.5 rounded-full bg-brand-orange" />}
      {children}
    </span>
  );
}

export function Section({
  title,
  kicker,
  action,
  children,
  tone = 'surface',
}: {
  title: string;
  kicker?: string;
  action?: ReactNode;
  children: ReactNode;
  tone?: 'surface' | 'sky';
}) {
  return (
    <section className={tone === 'sky' ? 'bg-surface' : ''}>
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-14 md:px-6 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-3">
            {kicker && <Pill>{kicker}</Pill>}
            <h2 className="font-display text-headline">{title}</h2>
          </div>
          {action}
        </div>
        {children}
      </div>
    </section>
  );
}
