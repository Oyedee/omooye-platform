import { describe, expect, it } from 'vitest';
import { estimateImportCost, type ImportInput, parseAmount, tierFee } from './import-cost';
import type { ImportRates } from './types';

const sizes = { car: 1500, suv: 1700, large: 2200 };
const rates: ImportRates = {
  auctionBuyerFees: [
    { from: 0, fee: 25 },
    { from: 5000, fee: 775 },
    { from: 10000, fee: 1000 },
  ],
  auctionBuyerPercentFrom: 15000,
  auctionBuyerPercent: 7.5,
  auctionBidFees: [
    { from: 0, fee: 0 },
    { from: 8000, fee: 160 },
  ],
  auctionGateFee: 95,
  auctionEnvironmentalFee: 15,
  auctionTitleFee: 20,
  trucking: { under100: 200, under500: 500, under1000: 850, over1000: 1200 },
  freight: { containerWest: sizes, containerEast: sizes, roro: sizes },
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
const input: ImportInput = {
  price: 10000,
  source: 'AUCTION',
  condition: 'USED',
  year: 2020,
  engine: 'MID',
  size: 'car',
  trucking: 'under500',
  route: 'roro',
  delivery: 'LAGOS',
  inspection: false,
  registration: true,
  repairs: 800,
  storageDays: 0,
  customsValue: null,
};
const run = (change: Partial<ImportInput> = {}, rate: Partial<ImportRates> = {}) =>
  estimateImportCost({ ...input, ...change }, { ...rates, ...rate });
const amount = (estimate: ReturnType<typeof run>, label: string) =>
  estimate.groups.flatMap((g) => g.lines).find((l) => l.label.startsWith(label))?.amount;

describe('estimateImportCost', () => {
  it('works out a used auction car line by line', () => {
    const e = run();
    // 10,000 + 1,000 + 160 + 130 fees; 500 trucking + 150 papers + 1,500 freight + 150 insurance
    expect(e.cif).toBe(13590);
    expect(amount(e, 'Import duty')).toBe(2718);
    expect(amount(e, 'Surcharge')).toBe(190);
    expect(amount(e, 'Import levy')).toBe(680);
    expect(amount(e, 'Green tax')).toBe(272);
    expect(amount(e, 'ECOWAS')).toBe(68);
    expect(amount(e, 'Customs FOB')).toBe(478); // 4% of 11,940
    expect(amount(e, 'VAT')).toBe(1350); // 7.5% of 13,590 + 4,406
    expect(e.total).toBe(13590 + 4406 + 1350 + 800 + 900);
  });

  it('always adds up to the lines shown', () => {
    for (const price of [333, 7777.77, 14999.99, 48123]) {
      const e = run({ price, engine: 'LARGE' });
      expect(e.groups.flatMap((g) => g.lines).reduce((t, l) => t + l.amount, 0)).toBe(e.total);
    }
  });

  it('charges a percentage buyer fee from the threshold, and none away from auctions', () => {
    expect(amount(run({ price: 14999 }), 'Auction buyer fee')).toBe(1000);
    expect(amount(run({ price: 20000 }), 'Auction buyer fee')).toBe(1500);
    expect(amount(run({ source: 'DEALER' }), 'Auction buyer fee')).toBeUndefined();
  });

  it('uses the new-car levy, and no green tax for small or electric engines', () => {
    expect(amount(run({ condition: 'NEW' }), 'Import levy')).toBe(1359);
    expect(amount(run({ engine: 'SMALL' }), 'Green tax')).toBeUndefined();
    expect(amount(run({ engine: 'ELECTRIC' }), 'Green tax')).toBeUndefined();
  });

  it('charges duty on the value Customs assessed when it is known', () => {
    const e = run({ customsValue: 20000 });
    expect(amount(e, 'Import duty')).toBe(4000);
    expect(amount(e, 'Customs FOB')).toBe(734); // 4% of 20,000 less freight and insurance
    expect(amount(run({ customsValue: 500 }), 'Customs FOB')).toBeUndefined();
  });

  it('includes a service charge only once the dealership sets one', () => {
    expect(run().serviceChargeIncluded).toBe(false);
    const e = run({}, { serviceFee: 300, serviceFeePercent: 2 });
    expect(e.serviceChargeIncluded).toBe(true);
    expect(amount(e, 'OMO-OYE service charge')).toBe(500);
  });
});

it('finds the fee row for a bid', () => {
  expect(tierFee(rates.auctionBuyerFees, 4999.99)).toBe(25);
  expect(tierFee(rates.auctionBuyerFees, 5000)).toBe(775);
});

it('reads amounts as people type them', () => {
  expect(parseAmount('$12,500')).toBe(12500);
  expect(parseAmount('')).toBeNull();
  expect(parseAmount('-5')).toBeNull();
  expect(parseAmount('12k')).toBeNull();
});
