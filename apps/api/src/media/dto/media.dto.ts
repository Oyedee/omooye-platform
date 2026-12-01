import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';

/** POST /admin/media/signature */
export class UploadSignatureDto {
  @IsUUID()
  vehicleId!: string;
}

/** POST /admin/vehicles/:id/images: the public_id Cloudinary returned to the browser. */
export class AttachImageDto {
  @IsString()
  @Matches(/^[\w\-/]{1,255}$/, { message: 'publicId is not a Cloudinary public ID' })
  publicId!: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(200)
  altText?: string;
}

/** PATCH /admin/vehicles/:id/images/reorder: every image id, in display order. */
export class ReorderImagesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('4', { each: true })
  imageIds!: string[];
}
