import { IsBoolean } from 'class-validator';

/** PATCH /admin/vehicles/:id/feature */
export class SetFeaturedDto {
  @IsBoolean()
  isFeatured!: boolean;
}
