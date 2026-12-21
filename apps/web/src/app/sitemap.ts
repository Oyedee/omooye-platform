import type { MetadataRoute } from 'next';
import { getCategories, getSitemapVehicles } from '@/lib/api';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;

/** WEB-011, AM-06: sold cars drop out after `sold_sitemap_days` (the API decides). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [vehicles, categories] = await Promise.all([getSitemapVehicles(), getCategories()]);
  return [
    { url: SITE_URL, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/vehicles`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/services`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.1 },
    ...categories
      .filter((c) => c.vehicleCount > 0)
      .map((c) => ({
        url: `${SITE_URL}/categories/${c.slug}`,
        changeFrequency: 'daily' as const,
        priority: 0.6,
      })),
    ...vehicles.map((v) => ({
      url: `${SITE_URL}/vehicles/${v.slug}`,
      lastModified: v.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];
}
