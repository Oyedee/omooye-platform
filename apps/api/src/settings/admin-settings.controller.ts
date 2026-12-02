import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import type { AuthenticatedRequest, SessionUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { ok } from '../common/http/api-response.js';
import { AdminRole } from '../generated/prisma/client.js';
import { AdminSettingsService } from './admin-settings.service.js';
import { UpdateSettingsDto } from './dto/update-settings.dto.js';

/** API spec §11. */
@Controller('admin/settings')
export class AdminSettingsController {
  constructor(private readonly settings: AdminSettingsService) {}

  @Get()
  @Roles(AdminRole.SUPER_ADMIN)
  async get() {
    return ok(await this.settings.get(), 'Settings retrieved');
  }

  @Patch()
  @Roles(AdminRole.SUPER_ADMIN)
  async update(
    @Body() body: UpdateSettingsDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(await this.settings.update(body, { user, ipAddress: req.ip }), 'Settings saved');
  }

  /** CMS-008: for the dashboard's stale-rate warning. Any administrator. */
  @Get('usd-rate')
  async rate() {
    return ok(await this.settings.rateStatus(), 'Exchange rate');
  }

  @Get('usd-rate/history')
  @Roles(AdminRole.SUPER_ADMIN)
  async rateHistory() {
    return ok(await this.settings.rateHistory(), 'Exchange rate history');
  }
}
