import { Check, Container, Ship } from 'lucide-react';
import { handlings, services, shippingRoutes } from '@/lib/services';

/** Shipping times, what we handle and our services: on the home page and /services. */
export function ServicesContent({ headingLevel = 'h3' }: { headingLevel?: 'h2' | 'h3' }) {
  const Heading = headingLevel;
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <Heading className="text-title font-semibold">
          Shipping times from the USA to Nigeria
        </Heading>
        <ul className="grid gap-4 md:grid-cols-3">
          {shippingRoutes.map((route) => (
            <li
              key={`${route.method}-${route.from}`}
              className="flex flex-col gap-3 rounded-xl bg-surface p-6 shadow-card"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-sky text-link">
                  {route.method === 'RORO' ? (
                    <Ship aria-hidden size={20} />
                  ) : (
                    <Container aria-hidden size={20} />
                  )}
                </span>
                <div className="flex flex-col">
                  <span className="font-ui text-label font-semibold">{route.method}</span>
                  <span className="text-body-sm text-ink-muted">{route.from}</span>
                </div>
              </div>
              <p className="font-display text-headline text-brand-navy">{route.time}</p>
              {route.note && <p className="text-body-sm text-ink-muted">{route.note}</p>}
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="flex flex-col gap-4 rounded-xl bg-surface p-6 shadow-card">
          <Heading className="text-title font-semibold">What we handle</Heading>
          <ul className="flex flex-wrap gap-2">
            {handlings.map((item) => (
              <li
                key={item}
                className="rounded-full bg-surface-sunken px-4 py-2 font-ui text-label font-semibold"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-4 rounded-xl bg-surface p-6 shadow-card">
          <Heading className="text-title font-semibold">Our services</Heading>
          <ul className="flex flex-col gap-3">
            {services.map((service) => (
              <li key={service.title} className="flex gap-3">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-success-soft text-success">
                  <Check aria-hidden size={14} strokeWidth={3} />
                </span>
                <p className="text-body">
                  <span className="font-semibold">{service.title}:</span>{' '}
                  <span className="text-ink-muted">{service.text}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
