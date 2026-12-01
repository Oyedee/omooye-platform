import type { Metadata } from 'next';
import { Inventory, type SearchParams } from '@/components/inventory';

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const filtered = Object.keys(params).some((key) => key !== 'page');
  return {
    title: 'Cars for sale',
    description:
      'Cars for sale from US auctions, delivered to Nigeria. Filter by make, price in US dollars, year, mileage and customs duty status.',
    alternates: { canonical: '/vehicles' },
    // Filtered result pages are endless variations; keep them out of search indexes.
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function VehiclesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 md:px-6">
      <h1 className="font-display text-display-lg">Cars for sale</h1>
      <Inventory params={await searchParams} basePath="/vehicles" />
    </div>
  );
}
