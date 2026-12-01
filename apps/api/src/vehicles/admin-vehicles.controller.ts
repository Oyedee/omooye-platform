import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { AuthenticatedRequest, SessionUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { INVENTORY_ROLES } from '../auth/roles.js';
import { ok, paginated } from '../common/http/api-response.js';
import { uuid } from '../common/http/params.js';
import { ChangeAvailabilityDto } from './dto/change-availability.dto.js';
import { CreateVehicleDto } from './dto/create-vehicle.dto.js';
import { ListVehiclesQuery } from './dto/list-vehicles.query.js';
import { SetFeaturedDto } from './dto/set-featured.dto.js';
import { UpdateVehicleDto } from './dto/update-vehicle.dto.js';
import { VehicleLifecycleService } from './lifecycle/vehicle-lifecycle.service.js';
import { toAdminVehicle, toAdminVehicleSummary } from './vehicle.mapper.js';
import { VehiclesService } from './vehicles.service.js';

/** Admin vehicle endpoints, API spec §3. Reading is open to every admin role. */
@Controller('admin/vehicles')
export class AdminVehiclesController {
  constructor(
    private readonly vehicles: VehiclesService,
    private readonly lifecycle: VehicleLifecycleService,
  ) {}

  @Post()
  @Roles(...INVENTORY_ROLES)
  async create(
    @Body() body: CreateVehicleDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.vehicles.create(body, { user, ipAddress: req.ip });
    return ok(toAdminVehicle(vehicle), 'Vehicle created');
  }

  @Get()
  async list(@Query() query: ListVehiclesQuery) {
    const { items, total } = await this.vehicles.list(query);
    return paginated(
      items.map(toAdminVehicleSummary),
      { page: query.page, limit: query.limit, total },
      'Vehicles retrieved successfully',
    );
  }

  @Get(':id')
  async get(@Param('id', uuid) id: string) {
    return ok(toAdminVehicle(await this.vehicles.getOrThrow(id)), 'Vehicle retrieved successfully');
  }

  @Patch(':id')
  @Roles(...INVENTORY_ROLES)
  async update(
    @Param('id', uuid) id: string,
    @Body() body: UpdateVehicleDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.vehicles.update(id, body, { user, ipAddress: req.ip });
    return ok(toAdminVehicle(vehicle), 'Vehicle updated');
  }

  /** Publishes; `warnings` lists advice that doesn't block, such as too few photos (AM-05). */
  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @Roles(...INVENTORY_ROLES)
  async publish(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const { vehicle, warnings } = await this.lifecycle.publish(id, { user, ipAddress: req.ip });
    return { ...ok(toAdminVehicle(vehicle), 'Vehicle published'), warnings };
  }

  @Post(':id/unpublish')
  @HttpCode(HttpStatus.OK)
  @Roles(...INVENTORY_ROLES)
  async unpublish(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.lifecycle.unpublish(id, { user, ipAddress: req.ip });
    return ok(toAdminVehicle(vehicle), 'Vehicle unpublished');
  }

  @Post(':id/archive')
  @HttpCode(HttpStatus.OK)
  @Roles(...INVENTORY_ROLES)
  async archive(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.lifecycle.archive(id, { user, ipAddress: req.ip });
    return ok(toAdminVehicle(vehicle), 'Vehicle archived');
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.OK)
  @Roles(...INVENTORY_ROLES)
  async restore(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.lifecycle.restore(id, { user, ipAddress: req.ip });
    return ok(toAdminVehicle(vehicle), 'Vehicle restored');
  }

  @Patch(':id/feature')
  @Roles(...INVENTORY_ROLES)
  async feature(
    @Param('id', uuid) id: string,
    @Body() body: SetFeaturedDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.lifecycle.setFeatured(id, body.isFeatured, {
      user,
      ipAddress: req.ip,
    });
    return ok(toAdminVehicle(vehicle), body.isFeatured ? 'Vehicle featured' : 'Vehicle unfeatured');
  }

  /** Reserve, release, sell or reverse a sale. Sales Representatives get 403 (BR-024). */
  @Patch(':id/status')
  @Roles(...INVENTORY_ROLES)
  async changeStatus(
    @Param('id', uuid) id: string,
    @Body() body: ChangeAvailabilityDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const vehicle = await this.lifecycle.changeAvailability(id, body, { user, ipAddress: req.ip });
    return ok(toAdminVehicle(vehicle), 'Availability updated');
  }
}
