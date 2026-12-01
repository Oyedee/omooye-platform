import { Module } from '@nestjs/common';
import { VehiclesModule } from '../vehicles/vehicles.module.js';
import { CloudinaryService } from './cloudinary.service.js';
import { MediaController } from './media.controller.js';
import { MediaService } from './media.service.js';

@Module({
  imports: [VehiclesModule],
  controllers: [MediaController],
  providers: [CloudinaryService, MediaService],
})
export class MediaModule {}
