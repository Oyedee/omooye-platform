import type { ImportRates } from './dto/import-rates.dto.js';

/** When the defaults below were last checked against their sources. */
export const IMPORT_RATES_REVIEWED = '2026-12-28T00:00:00.000Z';

/**
 * The import cost calculator's rates until a Super Admin saves their own (setting
 * `import_rates`). All money is in US dollars.
 *
 * - Auction fees: IAA's Standard Volume buyer fee table (4 Nov 2024), title fee and Copart's
 *   gate, environmental and live-bid fees as reported by third parties in Nov 2026.
 * - Customs: 20% duty, 7% surcharge on the duty, 0.5% ETLS, 7.5% VAT, and since 1 July 2026 a
 *   levy of 5% (used) or 10% (new) and a green tax of 2% or 4% by engine size. Reports differ on
 *   the used-car levy (the gazette is said to show 10%) and on the 4% FOB charge (some list a 1%
 *   CISS instead), so check them with a licensed customs agent.
 * - Trucking, freight, port, agent, delivery and registration: planning figures inside the ranges
 *   forwarders published in 2026. Freight by vehicle size, export papers, inspection and storage
 *   are estimates to replace with the dealership's own prices.
 * - Service charge: 0 means "not set", and the calculator says it is quoted separately.
 */
export const DEFAULT_IMPORT_RATES: ImportRates = {
  auctionBuyerFees: (
    [
      [0, 25],
      [50, 45],
      [100, 80],
      [200, 130],
      [300, 137.5],
      [350, 145],
      [400, 175],
      [450, 185],
      [500, 205],
      [550, 210],
      [600, 240],
      [700, 270],
      [800, 295],
      [900, 320],
      [1000, 375],
      [1200, 395],
      [1300, 410],
      [1400, 430],
      [1500, 445],
      [1600, 465],
      [1700, 485],
      [1800, 510],
      [2000, 535],
      [2400, 570],
      [2500, 610],
      [3000, 655],
      [3500, 705],
      [4000, 725],
      [4500, 750],
      [5000, 775],
      [5500, 800],
      [6000, 825],
      [6500, 845],
      [7000, 880],
      [7500, 900],
      [8000, 925],
      [8500, 945],
      [10000, 1000],
    ] as const
  ).map(([from, fee]) => ({ from, fee })),
  auctionBuyerPercentFrom: 15_000,
  auctionBuyerPercent: 7.5,
  auctionBidFees: (
    [
      [0, 0],
      [100, 50],
      [500, 65],
      [1000, 85],
      [1500, 95],
      [2000, 110],
      [4000, 125],
      [6000, 145],
      [8000, 160],
    ] as const
  ).map(([from, fee]) => ({ from, fee })),
  auctionGateFee: 95,
  auctionEnvironmentalFee: 15,
  auctionTitleFee: 20,

  trucking: { under100: 200, under500: 500, under1000: 850, over1000: 1200 },
  freight: {
    containerWest: { car: 2300, suv: 2600, large: 3200 },
    containerEast: { car: 1900, suv: 2200, large: 2800 },
    roro: { car: 1450, suv: 1700, large: 2200 },
  },
  exportDocsFee: 150,
  insurancePercent: 1.5,
  inspectionFee: 150,

  dutyPercent: 20,
  surchargePercent: 7,
  levyUsedPercent: 5,
  levyNewPercent: 10,
  greenTaxMidPercent: 2,
  greenTaxLargePercent: 4,
  etlsPercent: 0.5,
  fobPercent: 4,
  vatPercent: 7.5,
  maxAgeYears: 12,

  terminalFee: 300,
  clearingAgentFee: 350,
  storagePerDay: 50,
  deliveryLagos: 150,
  deliveryOther: 400,
  registrationFee: 100,

  serviceFee: 0,
  serviceFeePercent: 0,
};

/** Saved rates over the defaults, so a rate added later still has a value. */
export function importRates(value: unknown): ImportRates {
  return typeof value === 'object' && value !== null
    ? { ...DEFAULT_IMPORT_RATES, ...(value as Partial<ImportRates>) }
    : DEFAULT_IMPORT_RATES;
}

/** Fee tables must start at $0 and rise, or a bid could match the wrong row. */
export const tiersInOrder = (tiers: { from: number }[]) =>
  tiers[0]?.from === 0 && tiers.every((tier, i) => i === 0 || tier.from > tiers[i - 1]!.from);
