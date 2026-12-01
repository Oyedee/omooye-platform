import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Inventory, type SearchParams } from '@/components/inventory';
import { ApiError, getCategory } from '@/lib/api';

const loadCategory = cache(async (slug: string) => {
  try {
    return await getCategory(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const category = await loadCategory((await params).slug);
  return {
    title: `${category.name} for sale`,
    description:
      category.description ??
      `${category.name} for sale from US auctions, delivered to Nigeria by OMO-OYE Enterprise.`,
    alternates: { canonical: `/categories/${category.slug}` },
  };
}

/** WEB-008: a category's inventory, with the same filters as the main list. */
export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const category = await loadCategory((await params).slug);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 md:px-6">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-display-lg">{category.name} for sale</h1>
        {category.description && (
          <p className="text-body-lg text-ink-muted">{category.description}</p>
        )}
      </div>
      <Inventory
        params={await searchParams}
        basePath={`/categories/${category.slug}`}
        category={category}
      />
    </div>
  );
}
