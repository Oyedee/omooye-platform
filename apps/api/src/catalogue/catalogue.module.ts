import { Module } from '@nestjs/common';
import { AdminCatalogueController, PublicCatalogueController } from './catalogue.controllers.js';
import { CatalogueService } from './catalogue.service.js';

@Module({
  controllers: [PublicCatalogueController, AdminCatalogueController],
  providers: [CatalogueService],
})
export class CatalogueModule {}
