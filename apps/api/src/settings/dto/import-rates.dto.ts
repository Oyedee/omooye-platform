import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDefined,
  IsInt,
  IsNumber,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const Range = (max: number, message: string) =>
  applyDecorators(
    IsNumber({ maxDecimalPlaces: 2 }, { message }),
    Min(0, { message }),
    Max(max, { message }),
  );
/** US dollars. */
const Money = () => Range(100_000, 'Enter an amount in US dollars from 0 to 100,000');
const Percent = () => Range(100, 'Enter a percentage from 0 to 100');
const Nested = (type: () => new () => object) =>
  applyDecorators(IsDefined(), ValidateNested(), Type(type));
const Tiers = () =>
  applyDecorators(
    IsArray(),
    ArrayMinSize(1),
    ArrayMaxSize(80),
    ValidateNested({ each: true }),
    Type(() => FeeTier),
  );

/** The fee for bids of `from` dollars and up, until the next row. */
export class FeeTier {
  @Money() from!: number;
  @Money() fee!: number;
}

/** Pickup point to US port, by miles. */
export class TruckingRates {
  @Money() under100!: number;
  @Money() under500!: number;
  @Money() under1000!: number;
  @Money() over1000!: number;
}

export class SizeRates {
  @Money() car!: number;
  @Money() suv!: number;
  @Money() large!: number;
}

export class FreightRates {
  @Nested(() => SizeRates) containerWest!: SizeRates;
  @Nested(() => SizeRates) containerEast!: SizeRates;
  @Nested(() => SizeRates) roro!: SizeRates;
}

/** The import cost calculator's rates, always saved as a whole. Money is in US dollars. */
export class ImportRates {
  @Tiers() auctionBuyerFees!: FeeTier[];
  /** Bids from this amount pay a percentage instead of a table fee. */
  @Money() auctionBuyerPercentFrom!: number;
  @Percent() auctionBuyerPercent!: number;
  @Tiers() auctionBidFees!: FeeTier[];
  @Money() auctionGateFee!: number;
  @Money() auctionEnvironmentalFee!: number;
  @Money() auctionTitleFee!: number;

  @Nested(() => TruckingRates) trucking!: TruckingRates;
  @Nested(() => FreightRates) freight!: FreightRates;
  @Money() exportDocsFee!: number;
  @Percent() insurancePercent!: number;
  @Money() inspectionFee!: number;

  @Percent() dutyPercent!: number;
  /** Of the import duty, not of the car's value. */
  @Percent() surchargePercent!: number;
  @Percent() levyUsedPercent!: number;
  @Percent() levyNewPercent!: number;
  /** Engines of 2,000 to 3,999cc. */
  @Percent() greenTaxMidPercent!: number;
  /** Engines of 4,000cc and above. */
  @Percent() greenTaxLargePercent!: number;
  @Percent() etlsPercent!: number;
  @Percent() fobPercent!: number;
  @Percent() vatPercent!: number;
  /** The oldest used car allowed in; 0 turns the warning off. */
  @IsInt({ message: 'Enter a whole number of years' })
  @Min(0, { message: 'Enter 0 to 50 years' })
  @Max(50, { message: 'Enter 0 to 50 years' })
  maxAgeYears!: number;

  @Money() terminalFee!: number;
  @Money() clearingAgentFee!: number;
  @Money() storagePerDay!: number;
  @Money() deliveryLagos!: number;
  @Money() deliveryOther!: number;
  @Money() registrationFee!: number;

  /** The dealership's own charge: a flat fee plus a percentage of the car's price. */
  @Money() serviceFee!: number;
  @Percent() serviceFeePercent!: number;
}
