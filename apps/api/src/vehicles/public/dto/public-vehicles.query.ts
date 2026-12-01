import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CustomsStatus, VehicleCondition } from '../../../generated/prisma/client.js';

export const PUBLIC_SORTS = ['newest', 'price_asc', 'price_desc', 'year_desc'] as const;
export type PublicSort = (typeof PUBLIC_SORTS)[number];

const SLUG = /^[a-z0-9-]{1,120}$/;
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

/**
 * GET /vehicles filters (API spec §3). Every filter is a URL query parameter, so the website
 * can share and bookmark searches (FR-003). Prices are USD; mileage is km (AM-02, AM-18).
 */
export class PublicVehiclesQuery {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @Matches(SLUG)
  category?: string;

  @IsOptional()
  @Matches(SLUG)
  make?: string;

  @IsOptional()
  @Matches(SLUG)
  model?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1950)
  @Max(2100)
  yearFrom?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1950)
  @Max(2100)
  yearTo?: number;

  @IsOptional()
  @IsEnum(VehicleCondition)
  condition?: VehicleCondition;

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

  /** Kilometres. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minMileage?: number;

  /** Kilometres. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxMileage?: number;

  @IsOptional()
  @IsEnum(CustomsStatus)
  customsStatus?: CustomsStatus;

  @IsOptional()
  @IsIn(PUBLIC_SORTS)
  sort: PublicSort = 'newest';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 12;
}
