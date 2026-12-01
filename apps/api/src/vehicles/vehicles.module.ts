import { Module } from '@nestjs/common';
import { AdminVehiclesController } from './admin-vehicles.controller.js';
import { ReservationExpiryService } from './lifecycle/reservation-expiry.service.js';
import { VehicleLifecycleService } from './lifecycle/vehicle-lifecycle.service.js';
import { VehiclesRepository } from './vehicles.repository.js';
import { VehiclesService } from './vehicles.service.js';

@Module({
  controllers: [AdminVehiclesController],
  providers: [
    VehiclesRepository,
    VehiclesService,
    VehicleLifecycleService,
    ReservationExpiryService,
  ],
  exports: [VehiclesRepository, VehiclesService],
})
export class VehiclesModule {}
