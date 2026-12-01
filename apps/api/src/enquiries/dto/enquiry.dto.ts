import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsDate,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  ContactChannel,
  ContactTime,
  EnquirySource,
  EnquiryStatus,
  EnquiryType,
} from '../../generated/prisma/client.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

/** Fields shared by website and staff-logged enquiries (FR-006). */
class EnquiryFields {
  @Transform(trim)
  @IsString({ message: 'Enter your full name' })
  @MinLength(2, { message: 'Enter your full name' })
  @MaxLength(150, { message: 'Keep your name under 150 characters' })
  fullName!: string;

  /** Normalised to E.164 by the service (AM-17). */
  @Transform(trim)
  @IsString({ message: 'Enter your phone number' })
  @MaxLength(30, { message: 'Enter your phone number' })
  phone!: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() || undefined : value,
  )
  @IsEmail({}, { message: 'Enter a valid email address' })
  @MaxLength(255, { message: 'Enter a valid email address' })
  email?: string;

  @IsEnum(EnquiryType, { message: 'Choose what your enquiry is about' })
  enquiryType!: EnquiryType;

  @Transform(trim)
  @IsString({ message: 'Tell us what you would like to know' })
  @MinLength(2, { message: 'Tell us what you would like to know' })
  @MaxLength(2000, { message: 'Keep your message under 2,000 characters' })
  message!: string;

  @IsOptional()
  @IsUUID()
  vehicleId?: string;

  @IsOptional()
  @IsEnum(ContactChannel)
  preferredChannel?: ContactChannel;

  @IsOptional()
  @IsEnum(ContactTime)
  preferredTime?: ContactTime;

  /** YYYY-MM-DD (API spec §1). */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Use the format YYYY-MM-DD' })
  preferredDate?: string;

  /** AM-04: "I have a car to swap", with its make, model and year. */
  @IsOptional()
  @IsBoolean()
  hasSwapVehicle?: boolean;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  swapMake?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  swapModel?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1950)
  @Max(2100)
  swapYear?: number;
}

/** POST /enquiries. The server sets the source (WEBSITE) and consent version (AM-07, AM-10). */
export class WebsiteEnquiryDto extends EnquiryFields {
  @Equals(true, { message: 'Please accept the privacy policy so we can contact you' })
  consent!: boolean;

  @IsOptional()
  @IsBoolean()
  marketingOptIn?: boolean;

  /** Honeypot: hidden from people, filled in by bots. Anything here and nothing is stored. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}

export const STAFF_SOURCES = [
  EnquirySource.PHONE,
  EnquirySource.SHOWROOM,
  EnquirySource.WHATSAPP,
  EnquirySource.OTHER,
] as const;

/** POST /admin/enquiries (AM-10): a conversation staff had by phone, in person or on WhatsApp. */
export class StaffEnquiryDto extends EnquiryFields {
  @IsIn(STAFF_SOURCES, { message: 'Source must be PHONE, SHOWROOM, WHATSAPP or OTHER' })
  source!: (typeof STAFF_SOURCES)[number];

  /** Super Admins and Inventory Managers may assign; Sales Representatives get their own. */
  @IsOptional()
  @IsUUID()
  assignedToId?: string;
}

export class ListEnquiriesQuery {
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
  limit = 20;

  @IsOptional()
  @IsEnum(EnquiryStatus)
  status?: EnquiryStatus;

  @IsOptional()
  @IsEnum(EnquirySource)
  source?: EnquirySource;

  @IsOptional()
  @IsEnum(EnquiryType)
  enquiryType?: EnquiryType;

  /** "true" for swap requests only (AM-04). */
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  hasSwapVehicle?: boolean;

  /** A user id, or "unassigned". */
  @IsOptional()
  @Matches(/^(unassigned|[0-9a-f-]{36})$/)
  assignedTo?: string;

  @IsOptional()
  @IsUUID()
  vehicleId?: string;

  /** Reference, customer name, phone or email. */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class ChangeEnquiryStatusDto {
  @IsEnum(EnquiryStatus)
  status!: EnquiryStatus;
}

export class AssignEnquiryDto {
  /** A user id, or null to unassign. Required, so an empty body can't unassign by accident. */
  @ValidateIf((body: AssignEnquiryDto) => body.assignedToId !== null)
  @IsUUID()
  assignedToId!: string | null;
}

export class AddNoteDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  content!: string;
}

export class SetFollowUpDto {
  /** A date and time, or null to clear it. */
  @ValidateIf((body: SetFollowUpDto) => body.followUpAt !== null)
  @Type(() => Date)
  @IsDate()
  followUpAt!: Date | null;
}
