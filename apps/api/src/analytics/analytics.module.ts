import { Module } from '@nestjs/common';
import { AnalyticsController, AnalyticsService } from './analytics.controller.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({
  controllers: [AnalyticsController, ReportsController],
  providers: [AnalyticsService, ReportsService],
})
export class AnalyticsModule {}
