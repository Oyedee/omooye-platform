import { Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { AvailabilityStatus } from '../../generated/prisma/client.js';

/** PATCH /admin/vehicles/:id/status (AM-13). Which fields apply depends on the move. */
export class ChangeAvailabilityDto {
  @IsEnum(AvailabilityStatus)
  availabilityStatus!: AvailabilityStatus;

  /** Required to reserve. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  reservedUntil?: Date;

  /** When selling; defaults to now. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  soldAt?: Date;

  /** When selling: the enquiry that led to the sale, for this vehicle. */
  @IsOptional()
  @IsUUID()
  soldEnquiryId?: string;

  /** Required to reverse a sale; goes to the audit log. */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason?: string;
}
