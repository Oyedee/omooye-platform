import { ArrowRight, MessageCircle, Phone, Search, Ship, Star } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { ButtonLink, buttonClass } from '@/components/button';
import { Pill, Section } from '@/components/brand-bits';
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
      <section className="bg-surface-sky">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-[3fr_2fr] md:px-6 md:py-16">
          <div className="flex flex-col gap-6">
            <Pill>{brand.descriptor}</Pill>
            {/* CMS-002: the hero can be edited in the dashboard; these are the defaults. */}
            <h1 className="font-display text-display-lg text-heat uppercase md:text-display-xl">
              {hero?.headline ?? 'Cars from the USA, delivered to Nigeria'}
            </h1>
            {(hero ? hero.subheadline : true) && (
              <p className="max-w-prose text-body-lg">
                {hero
                  ? hero.subheadline
                  : 'We buy at Copart, IAA and Manheim and ship from Fontana, California to Nigeria. Prices are in US dollars, with the naira equivalent beside them.'}
              </p>
            )}
            <form
              action="/vehicles"
              method="get"
              role="search"
              className="flex flex-col gap-3 sm:flex-row"
            >
              <label htmlFor="hero-search" className="sr-only">
                Search cars
              </label>
              <input
                id="hero-search"
                type="search"
                name="search"
                placeholder="Search: Camry, Lexus RX, Hiace…"
                className="flex-1 rounded-md border border-border-strong bg-surface px-4 py-3 text-body"
              />
              <button type="submit" className={buttonClass('primary')}>
                <Search aria-hidden size={18} />
                Find a car
              </button>
            </form>
          </div>
          <Image
            src="/brand/omooye-logo.png"
            alt=""
            // Shown at most 384px wide (max-w-sm); the file is 1238 × 768.
            width={384}
            height={238}
            priority
            className="mx-auto h-auto w-full max-w-sm"
          />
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
          <Link
            href="/vehicles"
            className="flex items-center gap-1 font-ui text-label font-semibold text-link"
          >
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
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {withStock.map((category) => (
              <li key={category.id}>
                <Link
                  href={`/categories/${category.slug}`}
                  className="flex h-full flex-col gap-1 rounded-lg border border-border p-4 hover:border-brand-navy"
                >
                  <span className="text-title">{category.name}</span>
                  <span className="text-body-sm text-ink-muted">
                    {category.vehicleCount} {category.vehicleCount === 1 ? 'car' : 'cars'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {brands.length > 0 && (
        <Section title="Brands in stock" tone="sky">
          <ul className="flex flex-wrap gap-3">
            {brands.map((make) => (
              <li key={make.id}>
                <Link
                  href={`/vehicles?make=${make.slug}`}
                  className="inline-block rounded-md border border-border-strong bg-surface px-4 py-2 font-ui text-label font-semibold hover:border-brand-navy"
                >
                  {make.name} <span className="text-ink-muted">({make.vehicleCount})</span>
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
                <figure className="flex h-full flex-col gap-3 rounded-lg bg-surface-raised p-6 shadow-card">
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
                  <blockquote className="flex-1 text-body">&ldquo;{t.content}&rdquo;</blockquote>
                  <figcaption className="font-ui text-label font-semibold">
                    {t.customerName}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Why buy with OMO-OYE">
        <div className="grid gap-8 md:grid-cols-3">
          {[
            {
              Icon: Search,
              title: 'Bought right',
              text: 'We buy at Copart, IAA and Manheim, the largest car auctions in the USA.',
            },
            {
              Icon: Ship,
              title: 'Shipped home',
              text: 'We ship cars, goods and luggage from Fontana, California to Nigeria.',
            },
            {
              Icon: Phone,
              title: 'Straight answers',
              text: 'Every listing shows the price in dollars, the customs duty status and what the price includes.',
            },
          ].map(({ Icon, title, text }) => (
            <div key={title} className="flex flex-col gap-2">
              <Icon aria-hidden size={24} className="text-link" />
              <h3 className="text-title">{title}</h3>
              <p className="text-body text-ink-muted">{text}</p>
            </div>
          ))}
        </div>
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
