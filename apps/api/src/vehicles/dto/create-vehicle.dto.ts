import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  CustomsStatus,
  MileageUnit,
  RegistrationStatus,
  VehicleCondition,
  VehicleSource,
} from '../../generated/prisma/client.js';

export const PRICE_INCLUDES = [
  'CUSTOMS_DUTY',
  'REGISTRATION',
  'PLATE_NUMBERS',
  'DELIVERY',
] as const;
export type PriceInclude = (typeof PRICE_INCLUDES)[number];

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const VIDEO_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'instagram.com',
  'www.instagram.com',
];

/** POST /admin/vehicles (API spec §3). Stock number, slug and currency are set by the server. */
export class CreateVehicleDto {
  @Transform(trim)
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  title!: string;

  @IsUUID()
  makeId!: string;

  @IsUUID()
  modelId!: string;

  @IsUUID()
  categoryId!: string;

  @IsInt()
  @Min(1950)
  @Max(new Date().getFullYear() + 1)
  year!: number;

  /** USD (AM-18). */
  @IsNumber({ maxDecimalPlaces: 2, allowNaN: false, allowInfinity: false })
  @IsPositive({ message: 'Price must be greater than zero' })
  @Max(1_000_000_000)
  price!: number;

  @IsOptional()
  @IsBoolean()
  priceNegotiable?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(PRICE_INCLUDES, { each: true })
  priceIncludes?: PriceInclude[];

  @IsEnum(VehicleCondition)
  condition!: VehicleCondition;

  /** Where the dealership bought it. Optional; null clears it. */
  @IsOptional()
  @IsEnum(VehicleSource)
  source?: VehicleSource | null;

  /** VIN or chassis number. Optional on a draft, required to publish (BR-016). */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9-]{5,30}$/, {
    message: 'VIN or chassis number must be 5–30 letters, digits or hyphens',
  })
  vin?: string;

  @IsEnum(CustomsStatus)
  customsStatus!: CustomsStatus;

  @IsEnum(RegistrationStatus)
  registrationStatus!: RegistrationStatus;

  @IsOptional()
  @IsBoolean()
  platesIncluded?: boolean;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  transmission?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  fuelType?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5_000_000)
  mileage?: number;

  @IsOptional()
  @IsEnum(MileageUnit)
  mileageUnit?: MileageUnit;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  exteriorColor?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  interiorColor?: string;

  @Transform(trim)
  @IsString()
  @MinLength(10)
  @MaxLength(10_000)
  description!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  features?: string[];

  @IsOptional()
  @IsObject()
  specifications?: Record<string, string | number | boolean>;

  @IsOptional()
  @IsUrl(
    { protocols: ['https'], require_protocol: true, host_whitelist: VIDEO_HOSTS },
    { message: 'Video must be an https YouTube or Instagram link' },
  )
  videoUrl?: string;
}
