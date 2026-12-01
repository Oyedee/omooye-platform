import { Controller, Get, Param, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../../auth/decorators.js';
import { ok, paginated } from '../../common/http/api-response.js';
import { uuid } from '../../common/http/params.js';
import { SettingsService } from '../../settings/settings.service.js';
import { PublicVehiclesQuery } from './dto/public-vehicles.query.js';
import { toPublicCard, toPublicDetail } from './public-vehicle.mapper.js';
import { PublicVehiclesService } from './public-vehicles.service.js';

/**
 * Public vehicle endpoints (API spec §3). Not rate-limited: the website renders pages on its
 * server, so every visitor's request arrives from the same address. Fixed paths are declared
 * before `:slug` so they aren't read as slugs.
 */
@Public()
@SkipThrottle()
@Controller('vehicles')
export class PublicVehiclesController {
  constructor(
    private readonly vehicles: PublicVehiclesService,
    private readonly settings: SettingsService,
  ) {}

  @Get()
  async browse(@Query() query: PublicVehiclesQuery) {
    const [{ items, total }, rate] = await Promise.all([
      this.vehicles.browse(query),
      this.settings.usdRate(),
    ]);
    return paginated(
      items.map((v) => toPublicCard(v, rate)),
      { page: query.page, limit: query.limit, total },
      'Vehicles retrieved successfully',
    );
  }

  @Get('featured')
  async featured() {
    const [items, rate] = await Promise.all([this.vehicles.featured(), this.settings.usdRate()]);
    return ok(
      items.map((v) => toPublicCard(v, rate)),
      'Featured vehicles',
    );
  }

  @Get('recent')
  async recent() {
    const [items, rate] = await Promise.all([this.vehicles.recent(), this.settings.usdRate()]);
    return ok(
      items.map((v) => toPublicCard(v, rate)),
      'Recently added vehicles',
    );
  }

  @Get('sitemap')
  async sitemap() {
    return ok(await this.vehicles.sitemap(), 'Sitemap entries');
  }

  @Get('similar/:id')
  async similar(@Param('id', uuid) id: string) {
    const [items, rate] = await Promise.all([this.vehicles.similar(id), this.settings.usdRate()]);
    return ok(
      items.map((v) => toPublicCard(v, rate)),
      'Similar vehicles',
    );
  }

  @Get(':slug')
  async detail(@Param('slug') slug: string) {
    const [vehicle, rate] = await Promise.all([
      this.vehicles.bySlug(slug),
      this.settings.usdRate(),
    ]);
    return ok(toPublicDetail(vehicle, rate), 'Vehicle retrieved successfully');
  }
}
