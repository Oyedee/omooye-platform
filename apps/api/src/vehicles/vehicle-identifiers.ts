export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/** VEH-011: OMO-00001, OMO-00002, … from a database sequence, so numbers never collide. */
export function formatStockNumber(sequenceValue: bigint | number): string {
  return `OMO-${String(sequenceValue).padStart(5, '0')}`;
}

/**
 * VEH-012: "2022-toyota-camry-omo-00001". The stock number keeps it unique; the slug is
 * set once at creation and never changes, so shared links keep working.
 */
export function buildVehicleSlug(parts: {
  year: number;
  make: string;
  model: string;
  stockNumber: string;
}): string {
  return slugify(`${parts.year} ${parts.make} ${parts.model} ${parts.stockNumber}`);
}
