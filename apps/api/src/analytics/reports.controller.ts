import { Controller, Get, Query } from '@nestjs/common';
import { IsOptional, Matches } from 'class-validator';
import { Roles } from '../auth/decorators.js';
import { ok } from '../common/http/api-response.js';
import { validationFailed } from '../common/http/errors.js';
import { AdminRole } from '../generated/prisma/client.js';
import { type DateRange, resolveRange } from './range.js';
import { ReportsService } from './reports.service.js';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export class RangeQuery {
  @IsOptional()
  @Matches(DATE, { message: 'Use YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(DATE, { message: 'Use YYYY-MM-DD' })
  to?: string;
}

function rangeOrFail(query: RangeQuery): DateRange {
  const range = resolveRange(query.from, query.to);
  if (typeof range === 'string') throw validationFailed([{ field: 'from', message: range }]);
  return range;
}

/**
 * API spec §10. Super Admins see everything; Inventory Managers see the inventory
 * statistics and popular vehicles (PRD §3.3). Sales Representatives see none.
 */
@Controller('admin/analytics')
@Roles(AdminRole.SUPER_ADMIN)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('overview')
  async overview(@Query() query: RangeQuery) {
    return ok(await this.reports.overview(rangeOrFail(query)), 'Overview');
  }

  @Get('inventory')
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.INVENTORY_MANAGER)
  async inventory(@Query() query: RangeQuery) {
    return ok(await this.reports.inventory(rangeOrFail(query)), 'Inventory');
  }

  @Get('enquiries')
  async enquiries(@Query() query: RangeQuery) {
    return ok(await this.reports.enquiries(rangeOrFail(query)), 'Enquiries');
  }

  @Get('sources')
  async sources(@Query() query: RangeQuery) {
    return ok(await this.reports.sources(rangeOrFail(query)), 'Sources');
  }

  @Get('popular-vehicles')
  @Roles(AdminRole.SUPER_ADMIN, AdminRole.INVENTORY_MANAGER)
  async popular(@Query() query: RangeQuery) {
    return ok(await this.reports.popularVehicles(rangeOrFail(query)), 'Popular vehicles');
  }
}
