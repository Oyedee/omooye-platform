import 'server-only';
import type {
  Category,
  Faq,
  ImportRates,
  Make,
  MakeWithModels,
  PageMeta,
  PublicSettings,
  Testimonial,
  VehicleCard,
  VehicleDetail,
} from './types';

/** Server-side base URL; falls back to the browser one for local development. */
export const API_URL =
  process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

/** How long (seconds) a page may serve cached API data before refreshing it. */
const REVALIDATE = 60;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface Envelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PageMeta;
}

async function get<T>(path: string): Promise<Envelope<T>> {
  const response = await fetch(`${API_URL}${path}`, { next: { revalidate: REVALIDATE } });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(response.status, body?.message ?? response.statusText);
  }
  return (await response.json()) as Envelope<T>;
}

/** For page sections that can be left out if the API is down, so the page still renders. */
async function orFallback<T>(load: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await load();
  } catch (error) {
    console.error(`API unavailable: ${(error as Error).message}`);
    return fallback;
  }
}

export async function getVehicles(query: URLSearchParams) {
  const qs = query.toString();
  const { data, meta } = await get<VehicleCard[]>(`/vehicles${qs ? `?${qs}` : ''}`);
  return { vehicles: data, meta: meta! };
}

export const getVehicle = async (slug: string) =>
  (await get<VehicleDetail>(`/vehicles/${encodeURIComponent(slug)}`)).data;

export const getFeatured = () =>
  orFallback(async () => (await get<VehicleCard[]>('/vehicles/featured')).data, []);

export const getRecent = () =>
  orFallback(async () => (await get<VehicleCard[]>('/vehicles/recent')).data, []);

export const getSimilar = (id: string) =>
  orFallback(async () => (await get<VehicleCard[]>(`/vehicles/similar/${id}`)).data, []);

export const getSitemapVehicles = () =>
  orFallback(
    async () => (await get<{ slug: string; updatedAt: string }[]>('/vehicles/sitemap')).data,
    [],
  );

export const getCategories = () =>
  orFallback(async () => (await get<Category[]>('/categories')).data, []);

export const getCategory = async (slug: string) =>
  (await get<Category>(`/categories/${encodeURIComponent(slug)}`)).data;

export const getMakes = () => orFallback(async () => (await get<Make[]>('/makes')).data, []);

export const getMake = (slug: string) =>
  orFallback(
    async () => (await get<MakeWithModels>(`/makes/${encodeURIComponent(slug)}`)).data,
    null,
  );

export const getSettings = () =>
  orFallback(async () => (await get<PublicSettings>('/settings/public')).data, null);

/** The import cost calculator's rates, and when they were last changed or checked. */
export const getImportRates = () =>
  orFallback(
    async () =>
      (await get<{ rates: ImportRates; reviewedAt: string }>('/settings/import-rates')).data,
    null,
  );

export const getFaqs = () => orFallback(async () => (await get<Faq[]>('/faqs')).data, []);

export const getTestimonials = () =>
  orFallback(async () => (await get<Testimonial[]>('/testimonials')).data, []);
