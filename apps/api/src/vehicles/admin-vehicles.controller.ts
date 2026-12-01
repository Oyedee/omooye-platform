import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { AuthenticatedRequest, SessionUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { ok, paginated } from '../common/http/api-response.js';
import { AdminRole } from '../generated/prisma/client.js';
import { CreateVehicleDto } from './dto/create-vehicle.dto.js';
import { ListVehiclesQuery } from './dto/list-vehicles.query.js';
import { UpdateVehicleDto } from './dto/update-vehicle.dto.js';
import { toAdminVehicle, toAdminVehicleSummary } from './vehicle.mapper.js';
import { VehiclesService } from './vehicles.service.js';

const INVENTORY_ROLES = [AdminRole.SUPER_ADMIN, AdminRole.INVENTORY_MANAGER];
const uuid = new ParseUUIDPipe({ version: '4' });

/** Admin vehicle endpoints, API spec §3. Reading is open to every admin role. */
@Controller('admin/vehicles')
export class AdminVehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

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
}
