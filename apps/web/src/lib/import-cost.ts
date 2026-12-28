import type { FeeTier, ImportRates, ImportRoute, VehicleSize } from './types';

/**
 * The import cost estimate: every charge from the US seller to the buyer's door in Nigeria.
 * Pure arithmetic in US dollars. The rates come from the API, where a Super Admin edits them.
 */
export interface ImportInput {
  /** The winning bid or agreed price. */
  price: number;
  source: 'AUCTION' | 'DEALER';
  condition: 'USED' | 'NEW';
  year: number | null;
  engine: 'SMALL' | 'MID' | 'LARGE' | 'ELECTRIC';
  size: VehicleSize;
  trucking: keyof ImportRates['trucking'];
  route: ImportRoute;
  delivery: 'PORT' | 'LAGOS' | 'OTHER';
  inspection: boolean;
  registration: boolean;
  repairs: number;
  /** Days in the port after the free days run out. */
  storageDays: number;
  /** The CIF value Customs has assessed, if the buyer knows it. */
  customsValue: number | null;
}

export interface CostLine {
  label: string;
  amount: number;
  note?: string;
}

export interface CostGroup {
  title: string;
  lines: CostLine[];
  total: number;
}

export interface ImportEstimate {
  groups: CostGroup[];
  total: number;
  /** Cost, insurance and freight: what Customs charges duty on. */
  cif: number;
  /** False until the dealership sets its service charge; the total then leaves it out. */
  serviceChargeIncluded: boolean;
}

/** The fee on the last row at or below the amount. */
export function tierFee(tiers: FeeTier[], amount: number) {
  let fee = 0;
  for (const tier of tiers) {
    if (tier.from > amount) break;
    fee = tier.fee;
  }
  return fee;
}

const pct = (value: number) => `${value}%`;

export function estimateImportCost(input: ImportInput, rates: ImportRates): ImportEstimate {
  // Each line is a whole dollar before it's added, so the lines always sum to the totals shown.
  const line = (label: string, amount: number, note?: string): CostLine => ({
    label,
    amount: Math.round(amount),
    note,
  });
  const sum = (lines: CostLine[]) => lines.reduce((total, l) => total + l.amount, 0);
  const share = (base: number, percent: number) => (base * percent) / 100;
  const { price } = input;

  const purchase = [line('Car price', price)];
  if (input.source === 'AUCTION') {
    const buyerFee =
      price >= rates.auctionBuyerPercentFrom
        ? share(price, rates.auctionBuyerPercent)
        : tierFee(rates.auctionBuyerFees, price);
    purchase.push(
      line('Auction buyer fee', buyerFee, 'Set by the auction house, by price'),
      line('Online bidding fee', tierFee(rates.auctionBidFees, price)),
      line(
        'Gate, title and environmental fees',
        rates.auctionGateFee + rates.auctionTitleFee + rates.auctionEnvironmentalFee,
      ),
    );
  }
  if (input.inspection) purchase.push(line('Pre-purchase inspection', rates.inspectionFee));

  const inland = [
    line('Trucking to the US port', rates.trucking[input.trucking]),
    line('Export papers and US customs filing', rates.exportDocsFee),
  ];
  const freight = line('Ocean freight', rates.freight[input.route][input.size]);
  const insurance = line(
    'Marine insurance',
    share(price, rates.insurancePercent),
    `${pct(rates.insurancePercent)} of the car price`,
  );
  const shipping = [...inland, freight, insurance];

  const cif = input.customsValue ?? sum(purchase) + sum(shipping);
  const fob = Math.max(0, cif - freight.amount - insurance.amount);
  const duty = line(
    'Import duty',
    share(cif, rates.dutyPercent),
    `${pct(rates.dutyPercent)} of the customs value`,
  );
  const levyPercent = input.condition === 'NEW' ? rates.levyNewPercent : rates.levyUsedPercent;
  const greenPercent = { SMALL: 0, ELECTRIC: 0 } as Record<ImportInput['engine'], number>;
  greenPercent.MID = rates.greenTaxMidPercent;
  greenPercent.LARGE = rates.greenTaxLargePercent;
  const customs = [
    duty,
    line(
      'Surcharge',
      share(duty.amount, rates.surchargePercent),
      `${pct(rates.surchargePercent)} of the duty`,
    ),
    line(
      `Import levy, ${input.condition === 'NEW' ? 'new' : 'used'} car`,
      share(cif, levyPercent),
      `${pct(levyPercent)} of the customs value`,
    ),
    line(
      'Green tax',
      share(cif, greenPercent[input.engine]),
      `${pct(greenPercent[input.engine])} for this engine size`,
    ),
    line('ECOWAS levy (ETLS)', share(cif, rates.etlsPercent), pct(rates.etlsPercent)),
    line(
      'Customs FOB charge',
      share(fob, rates.fobPercent),
      `${pct(rates.fobPercent)} of the value before freight and insurance`,
    ),
  ].filter((l) => l.amount > 0);
  customs.push(
    line(
      'VAT',
      share(cif + sum(customs), rates.vatPercent),
      `${pct(rates.vatPercent)} of the customs value and the charges above`,
    ),
  );

  const nigeria = [
    line('Terminal and shipping line charges', rates.terminalFee),
    line('Clearing agent', rates.clearingAgentFee),
  ];
  if (input.storageDays > 0) {
    nigeria.push(
      line(
        'Port storage',
        input.storageDays * rates.storagePerDay,
        `${input.storageDays} ${input.storageDays === 1 ? 'day' : 'days'} after the free period`,
      ),
    );
  }
  if (input.delivery === 'LAGOS') nigeria.push(line('Delivery in Lagos', rates.deliveryLagos));
  if (input.delivery === 'OTHER') nigeria.push(line('Delivery outside Lagos', rates.deliveryOther));

  const finishing: CostLine[] = [];
  if (input.repairs > 0) finishing.push(line('Repairs', input.repairs, 'Your own figure'));
  if (input.registration) finishing.push(line('Registration and plates', rates.registrationFee));
  const serviceChargeIncluded = rates.serviceFee > 0 || rates.serviceFeePercent > 0;
  if (serviceChargeIncluded) {
    finishing.push(
      line('OMO-OYE service charge', rates.serviceFee + share(price, rates.serviceFeePercent)),
    );
  }

  const groups = [
    { title: 'Buying the car', lines: purchase },
    { title: 'Shipping to Nigeria', lines: shipping },
    { title: 'Duty and taxes', lines: customs },
    { title: 'Port and clearing', lines: nigeria },
    { title: 'Repairs, plates and service', lines: finishing },
  ]
    .filter((group) => group.lines.length > 0)
    .map((group) => ({ ...group, total: sum(group.lines) }));
  return {
    groups,
    total: groups.reduce((total, group) => total + group.total, 0),
    cif,
    serviceChargeIncluded,
  };
}

/** The oldest model year a used car may have, or null when the limit is off. */
export const oldestYear = (rates: ImportRates, currentYear: number) =>
  rates.maxAgeYears > 0 ? currentYear - rates.maxAgeYears : null;

/** "12,500" or "$12500.50" → a number; anything else → null. */
export function parseAmount(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, '');
  return /^\d+(\.\d*)?$/.test(cleaned) ? Number(cleaned) : null;
}
