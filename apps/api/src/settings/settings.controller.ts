import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/decorators.js';
import { ok } from '../common/http/api-response.js';
import { SettingsService } from './settings.service.js';

@Public()
@SkipThrottle()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('import-rates')
  async importRates() {
    return ok(await this.settings.importRates(), 'Import rates retrieved successfully');
  }

  @Get('public')
  async publicSettings() {
    return ok(await this.settings.publicSettings(), 'Settings retrieved successfully');
  }
}
