import { Module } from '@nestjs/common';
import { AdminVehiclesController } from './admin-vehicles.controller.js';
import { ReservationExpiryService } from './lifecycle/reservation-expiry.service.js';
import { VehicleLifecycleService } from './lifecycle/vehicle-lifecycle.service.js';
import { PublicVehiclesController } from './public/public-vehicles.controller.js';
import { PublicVehiclesService } from './public/public-vehicles.service.js';
import { VehiclesRepository } from './vehicles.repository.js';
import { VehiclesService } from './vehicles.service.js';

@Module({
  controllers: [AdminVehiclesController, PublicVehiclesController],
  providers: [
    VehiclesRepository,
    VehiclesService,
    VehicleLifecycleService,
    ReservationExpiryService,
    PublicVehiclesService,
  ],
  exports: [VehiclesRepository, VehiclesService],
})
export class VehiclesModule {}
