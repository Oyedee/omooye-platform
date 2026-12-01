import { PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateFaqDto {
  @Transform(trim)
  @IsString()
  @MinLength(5, { message: 'Write the question' })
  @MaxLength(255)
  question!: string;

  @Transform(trim)
  @IsString()
  @MinLength(5, { message: 'Write the answer' })
  @MaxLength(4000)
  answer!: string;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class UpdateFaqDto extends PartialType(CreateFaqDto) {}

export class ReorderDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  ids!: string[];
}

export class CreateTestimonialDto {
  /** As the customer agreed to be named, e.g. "Chinedu, Lagos". */
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  customerName!: string;

  @Transform(trim)
  @IsString()
  @MinLength(10, { message: 'Write what the customer said' })
  @MaxLength(1000)
  content!: string;

  /** 1–5 stars, or null for none. */
  @IsOptional()
  @ValidateIf((o: CreateTestimonialDto) => o.rating !== null)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number | null;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class UpdateTestimonialDto extends PartialType(CreateTestimonialDto) {}
