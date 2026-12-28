import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ImportRates } from './import-rates.dto.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** null clears an optional setting; undefined leaves it alone. */
const unlessNull = <T>(property: keyof T) => ValidateIf((o: T) => o[property] !== null);

export class OpeningHours {
  /** e.g. "Mon–Fri" */
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  label!: string;

  /** e.g. "9am–6pm" or "Closed" */
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  hours!: string;
}

const https = { protocols: ['https'], require_protocol: true };
const httpsMessage = { message: 'Use a full https:// link' };

/** A blank link means "not set". */
const blankToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class SocialLinks {
  @IsOptional() @Transform(blankToUndefined) @IsUrl(https, httpsMessage) facebook?: string;
  @IsOptional() @Transform(blankToUndefined) @IsUrl(https, httpsMessage) instagram?: string;
  @IsOptional() @Transform(blankToUndefined) @IsUrl(https, httpsMessage) tiktok?: string;
  @IsOptional() @Transform(blankToUndefined) @IsUrl(https, httpsMessage) youtube?: string;
  @IsOptional() @Transform(blankToUndefined) @IsUrl(https, httpsMessage) x?: string;
}

export class HomepageHero {
  @Transform(trim)
  @IsString()
  @MinLength(3, { message: 'Write a headline' })
  @MaxLength(80, { message: 'Keep the headline under 80 characters' })
  headline!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(240, { message: 'Keep the text under 240 characters' })
  subheadline?: string;
}

/** The small line under the logo, e.g. "Enterprise", to match the registered business name. */
export class LogoSubtitle {
  @Transform(trim)
  @IsString()
  @MinLength(1, { message: 'Write the text to show under the logo' })
  @MaxLength(40, { message: 'Keep it under 40 characters' })
  text!: string;

  @IsBoolean()
  italic!: boolean;
}

/**
 * PATCH /admin/settings (CMS-001, CMS-002, CMS-005, CMS-008). Send only what changes; null
 * clears an optional setting. The privacy policy version follows the code, not this form.
 */
export class UpdateSettingsDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  dealershipName?: string;

  /** Shown as typed, for example "+1 909 529 9988". */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(30)
  phone?: string;

  /** The one WhatsApp number (FR-005); stored in E.164. */
  @IsOptional()
  @unlessNull<UpdateSettingsDto>('whatsappNumber')
  @Transform(trim)
  @IsString()
  @MaxLength(30)
  whatsappNumber?: string | null;

  @IsOptional()
  @unlessNull<UpdateSettingsDto>('email')
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Enter a valid email address' })
  email?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MinLength(5)
  @MaxLength(255)
  address?: string;

  @IsOptional()
  @unlessNull<UpdateSettingsDto>('businessHours')
  @IsArray()
  @ArrayMaxSize(7)
  @ValidateNested({ each: true })
  @Type(() => OpeningHours)
  businessHours?: OpeningHours[] | null;

  @IsOptional()
  @unlessNull<UpdateSettingsDto>('socialLinks')
  @ValidateNested()
  @Type(() => SocialLinks)
  socialLinks?: SocialLinks | null;

  @IsOptional()
  @unlessNull<UpdateSettingsDto>('homepageHero')
  @ValidateNested()
  @Type(() => HomepageHero)
  homepageHero?: HomepageHero | null;

  /** null goes back to the default, "Enterprise" in italics. */
  @IsOptional()
  @unlessNull<UpdateSettingsDto>('logoSubtitle')
  @ValidateNested()
  @Type(() => LogoSubtitle)
  logoSubtitle?: LogoSubtitle | null;

  /** The import cost calculator's rates; null goes back to the defaults. */
  @IsOptional()
  @unlessNull<UpdateSettingsDto>('importRates')
  @ValidateNested()
  @Type(() => ImportRates)
  importRates?: ImportRates | null;

  /** The About page's text; paragraphs separated by blank lines. */
  @IsOptional()
  @unlessNull<UpdateSettingsDto>('aboutText')
  @Transform(trim)
  @IsString()
  @MinLength(20, { message: 'Write at least a sentence or two' })
  @MaxLength(4000)
  aboutText?: string | null;

  /** AM-18: naira per US dollar. Bounds catch a missing or extra zero. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(100, { message: 'That rate looks too low. Enter naira per one US dollar.' })
  @Max(10_000, { message: 'That rate looks too high. Enter naira per one US dollar.' })
  usdRate?: number;

  /** AM-07 */
  @IsOptional()
  @IsInt()
  @Min(6)
  @Max(120)
  customerRetentionMonths?: number;
}
