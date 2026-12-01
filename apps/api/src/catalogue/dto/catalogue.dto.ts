import { PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SLUG_MESSAGE = 'Slug may contain lowercase letters, digits and single hyphens';

/** Name and an optional slug; the slug is made from the name when left out. */
class Named {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @Transform(trim)
  @Matches(SLUG, { message: SLUG_MESSAGE })
  @MaxLength(120)
  slug?: string;
}

export class CreateCategoryDto extends Named {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateMakeDto extends Named {
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true }, { message: 'Logo must be an https URL' })
  logoUrl?: string;
}

export class UpdateMakeDto extends PartialType(CreateMakeDto) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateModelDto extends Named {
  @IsUUID()
  makeId!: string;
}

/** A model can't move to another make: its vehicles' make would no longer match (BR-021). */
export class UpdateModelDto extends PartialType(Named) {
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
