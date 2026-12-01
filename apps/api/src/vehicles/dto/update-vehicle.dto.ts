import { PartialType } from '@nestjs/mapped-types';
import { CreateVehicleDto } from './create-vehicle.dto.js';

/** PATCH /admin/vehicles/:id. Status, publishing and featuring have their own endpoints. */
export class UpdateVehicleDto extends PartialType(CreateVehicleDto) {}
