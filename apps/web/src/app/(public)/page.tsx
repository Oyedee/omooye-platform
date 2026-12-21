import { ArrowRight, MessageCircle, Phone, Search, Ship, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { ButtonLink, buttonClass } from '@/components/button';
import { Section } from '@/components/brand-bits';
import { ServicesContent } from '@/components/services';
import { TrackedLink } from '@/components/tracked-link';
import { VehicleGrid } from '@/components/vehicle-card';
import {
  getCategories,
  getFeatured,
  getMakes,
  getRecent,
  getSettings,
  getTestimonials,
} from '@/lib/api';
import { brand } from '@/lib/brand';
import { shippingSummary } from '@/lib/services';
import { contactFrom, whatsappLink } from '@/lib/site';

export const revalidate = 60;

/** WEB-002 / FR-001. Testimonials join this page with the content-management epic. */
export default async function HomePage() {
  const [featured, recent, categories, makes, settings, testimonials] = await Promise.all([
    getFeatured(),
    getRecent(),
    getCategories(),
    getMakes(),
    getSettings(),
    getTestimonials(),
  ]);
  const hero = settings?.homepageHero ?? null;
  const contact = contactFrom(settings);
  const recentOnly = recent.filter((v) => !featured.some((f) => f.id === v.id)).slice(0, 6);
  const withStock = categories.filter((c) => c.vehicleCount > 0);
  const brands = makes.filter((m) => m.vehicleCount > 0);

  return (
    <>
      {/* The flyer hero: a navy panel, the condensed heat headline and the emblem */}
      <section className="mx-auto max-w-6xl px-4 pt-4 md:px-6 md:pt-6">
        <div className="relative isolate overflow-hidden rounded-xl bg-brand-navy text-ink-on-navy">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(120%_80%_at_85%_10%,var(--navy-500)_0%,transparent_60%)]"
          />
          <div className="grid items-center gap-8 px-6 py-10 md:grid-cols-[3fr_2fr] md:px-12 md:py-16">
            <div className="flex flex-col gap-6">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1 font-ui text-eyebrow font-semibold tracking-[0.18em] uppercase ring-1 ring-white/15">
                <span aria-hidden className="size-1.5 rounded-full bg-brand-orange" />
                {brand.descriptor}
              </span>
              {/* CMS-002: the hero can be edited in the dashboard; these are the defaults. */}
              <h1 className="font-display text-display-lg text-heat md:text-display-xl">
                {hero?.headline ?? 'Cars from the USA, delivered to Nigeria'}
              </h1>
              {(hero ? hero.subheadline : true) && (
                <p className="max-w-prose text-body-lg text-white/85">
                  {hero
                    ? hero.subheadline
                    : `We buy at Copart, IAA and Manheim. ${shippingSummary} Prices are in US dollars, with the naira equivalent beside them.`}
                </p>
              )}
              <form
                action="/vehicles"
                method="get"
                role="search"
                // The whole pill shows focus (an orange ring), so the input itself has no outline.
                className="flex flex-col gap-2 rounded-xl bg-surface p-2 shadow-pop transition-shadow duration-150 ease-out has-[input:focus-visible]:ring-4 has-[input:focus-visible]:ring-brand-orange/60 sm:flex-row sm:rounded-full"
              >
                <label htmlFor="hero-search" className="sr-only">
                  Search cars
                </label>
                <div className="flex flex-1 items-center gap-3 px-4 text-ink">
                  <Search aria-hidden size={18} className="shrink-0 text-ink-subtle" />
                  <input
                    id="hero-search"
                    type="search"
                    name="search"
                    placeholder="Search: Camry, Lexus RX, Hiace…"
                    className="min-h-11 w-full bg-transparent text-body text-ink placeholder:text-ink-subtle focus-visible:outline-none"
                  />
                </div>
                <button type="submit" className={buttonClass('primary')}>
                  Find a car
                  <ArrowRight aria-hidden size={18} />
                </button>
              </form>
            </div>
            <Image
              src="/brand/omooye-emblem.png"
              alt=""
              // Shown at most 420px wide; the file is 1238 × 603.
              width={420}
              height={205}
              priority
              sizes="(min-width: 768px) 420px, 80vw"
              className="mx-auto h-auto w-full max-w-[420px] drop-shadow-[0_24px_40px_rgba(0,0,0,0.35)]"
            />
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <Section kicker="Featured" title="Hand-picked this week">
          <VehicleGrid vehicles={featured.slice(0, 6)} whatsappDigits={contact.whatsappDigits} />
        </Section>
      )}

      <Section
        kicker="Just arrived"
        title="Recently added"
        tone={featured.length > 0 ? 'sky' : 'surface'}
        action={
          <Link href="/vehicles" className={buttonClass('outline')}>
            See every car
            <ArrowRight aria-hidden size={18} />
          </Link>
        }
      >
        {recentOnly.length > 0 ? (
          <VehicleGrid vehicles={recentOnly} whatsappDigits={contact.whatsappDigits} />
        ) : (
          <p className="text-body text-ink-muted">
            New stock is on its way. Call {contact.phoneDisplay} and tell us the car you want: we
            buy to order.
          </p>
        )}
      </Section>

      {withStock.length > 0 && (
        <Section title="Shop by type">
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {withStock.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/categories/${category.slug}`}
                  className="group pressable flex h-full items-end justify-between gap-3 rounded-lg bg-surface p-5 shadow-card hover:shadow-lift"
                >
                  <span className="flex flex-col gap-1">
                    <span className="font-display text-headline">{category.name}</span>
                    <span className="text-body-sm text-ink-muted tabular-nums">
                      {category.vehicleCount} {category.vehicleCount === 1 ? 'car' : 'cars'}
                    </span>
                  </span>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-sunken text-ink transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover:bg-brand-navy group-hover:text-ink-on-navy">
                    <ArrowRight aria-hidden size={16} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {brands.length > 0 && (
        <Section title="Brands in stock" tone="sky">
          <ul className="flex flex-wrap gap-2">
            {brands.map((make) => (
              <li key={make.id}>
                <Link
                  href={`/vehicles?make=${make.slug}`}
                  className="pressable inline-flex min-h-11 items-center gap-2 rounded-full bg-surface py-2 pr-2 pl-5 font-ui text-label font-semibold shadow-card hover:bg-brand-navy hover:text-ink-on-navy"
                >
                  {make.name}
                  <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-caption text-ink-muted tabular-nums">
                    {make.vehicleCount}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* CMS-003: published testimonials */}
      {testimonials.length > 0 && (
        <Section kicker="Customers" title="What buyers say" tone="sky">
          <ul className="grid gap-6 md:grid-cols-3">
            {testimonials.slice(0, 6).map((t) => (
              <li key={t.id}>
                <figure className="flex h-full flex-col gap-4 rounded-xl bg-surface-raised p-6 shadow-card">
                  {t.rating && (
                    <p
                      className="flex gap-0.5 text-brand-orange"
                      aria-label={`${t.rating} out of 5 stars`}
                    >
                      {Array.from({ length: t.rating }, (_, i) => (
                        <Star key={i} aria-hidden size={16} fill="currentColor" />
                      ))}
                    </p>
                  )}
                  <blockquote className="flex-1 text-body-lg">&ldquo;{t.content}&rdquo;</blockquote>
                  <figcaption className="font-ui text-label font-semibold">
                    {t.customerName}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section
        kicker="Services"
        title="Shipping and services"
        tone="sky"
        action={
          <ButtonLink href="/services" variant="outline">
            More on services
          </ButtonLink>
        }
      >
        <ServicesContent />
      </Section>

      <Section title="Why buy with OMO-OYE">
        <ol className="grid gap-4 md:grid-cols-3">
          {[
            {
              Icon: Search,
              title: 'Bought right',
              text: 'We buy at Copart, IAA and Manheim, the largest car auctions in the USA.',
            },
            {
              Icon: Ship,
              title: 'Shipped home',
              text: shippingSummary,
            },
            {
              Icon: Phone,
              title: 'Straight answers',
              text: 'Every listing shows the price in dollars, the customs duty status and what the price includes.',
            },
          ].map(({ Icon, title, text }, index) => (
            <li key={title} className="flex flex-col gap-4 rounded-xl bg-surface p-6 shadow-card">
              <div className="flex items-center justify-between">
                <span aria-hidden className="font-display text-display-lg text-heat tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="grid size-11 place-items-center rounded-full bg-surface-sky text-link">
                  <Icon aria-hidden size={20} />
                </span>
              </div>
              <h3 className="text-title font-semibold">{title}</h3>
              <p className="text-body text-ink-muted">{text}</p>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/about" variant="outline">
            More about OMO-OYE
          </ButtonLink>
          {contact.whatsappDigits && (
            <TrackedLink
              href={whatsappLink(contact.whatsappDigits, 'Hello OMO-OYE, I am looking for a car.')}
              event="WHATSAPP_CLICK"
              placement="HOMEPAGE"
              className={buttonClass('navy')}
            >
              <MessageCircle aria-hidden size={18} />
              Chat on WhatsApp
            </TrackedLink>
          )}
        </div>
      </Section>
    </>
  );
}
