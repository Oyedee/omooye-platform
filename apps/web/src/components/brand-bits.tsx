import type { ReactNode } from 'react';

/** The logo's AUTO, GOODS, SHIPMENT strip: a black rule over a dark-to-steel bar. */
export function TaglineBar({ children }: { children: ReactNode }) {
  return (
    <div className="border-t-4 border-ink bg-gradient-to-r from-ink to-tag-steel px-4 py-2 text-center font-ui text-eyebrow tracking-[0.28em] text-white uppercase">
      {children}
    </div>
  );
}

/** The flyer's kicker label above a headline. */
export function Pill({
  children,
  tone = 'navy',
}: {
  children: ReactNode;
  tone?: 'navy' | 'orange';
}) {
  return (
    <span
      className={`inline-block w-fit rounded-md px-3 py-1 font-ui text-eyebrow font-semibold tracking-[0.2em] uppercase ${
        tone === 'navy' ? 'bg-brand-navy text-ink-on-navy' : 'bg-brand-orange text-on-orange'
      }`}
    >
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
    <section className={tone === 'sky' ? 'bg-surface-sky' : ''}>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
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
