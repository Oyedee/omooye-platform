import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { AuthenticatedRequest, SessionUser } from '../auth/auth.types.js';
import { CurrentUser, Public, Roles } from '../auth/decorators.js';
import { ok } from '../common/http/api-response.js';
import { uuid } from '../common/http/params.js';
import { AdminRole } from '../generated/prisma/client.js';
import { CatalogueService } from './catalogue.service.js';
import {
  CreateCategoryDto,
  CreateMakeDto,
  CreateModelDto,
  UpdateCategoryDto,
  UpdateMakeDto,
  UpdateModelDto,
} from './dto/catalogue.dto.js';

/** Replaces Prisma's `_count` with a plain `vehicleCount`. */
function withCount<T extends { _count: { vehicles: number } }>({ _count, ...rest }: T) {
  return { ...rest, vehicleCount: _count.vehicles };
}

/** Public catalogue, API spec §4–5. Only active entries; counts are vehicles on sale. */
@Public()
@SkipThrottle()
@Controller()
export class PublicCatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get('categories')
  async categories() {
    const rows = await this.catalogue.publicCategories();
    return ok(rows.map(withCount), 'Categories retrieved successfully');
  }

  @Get('categories/:slug')
  async category(@Param('slug') slug: string) {
    return ok(withCount(await this.catalogue.publicCategory(slug)), 'Category retrieved');
  }

  @Get('makes')
  async makes() {
    const rows = await this.catalogue.publicMakes();
    return ok(rows.map(withCount), 'Makes retrieved successfully');
  }

  @Get('makes/:id/models')
  async models(@Param('id', uuid) id: string) {
    return ok(await this.catalogue.publicModels(id), 'Models retrieved successfully');
  }

  @Get('makes/:slug')
  async make(@Param('slug') slug: string) {
    return ok(await this.catalogue.publicMake(slug), 'Make retrieved');
  }
}

/**
 * Admin catalogue. Any administrator can read it (the vehicle forms need it); only a
 * Super Administrator can change it (API spec §4–5).
 */
@Controller('admin')
export class AdminCatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get('categories')
  async categories() {
    const rows = await this.catalogue.adminCategories();
    return ok(rows.map(withCount), 'Categories retrieved successfully');
  }

  @Post('categories')
  @Roles(AdminRole.SUPER_ADMIN)
  async createCategory(
    @Body() body: CreateCategoryDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(
      await this.catalogue.createCategory(body, { user, ipAddress: req.ip }),
      'Category created',
    );
  }

  @Patch('categories/:id')
  @Roles(AdminRole.SUPER_ADMIN)
  async updateCategory(
    @Param('id', uuid) id: string,
    @Body() body: UpdateCategoryDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(
      await this.catalogue.updateCategory(id, body, { user, ipAddress: req.ip }),
      'Category updated',
    );
  }

  /** Deactivates; a category is never physically deleted, so its vehicles keep it. */
  @Delete('categories/:id')
  @Roles(AdminRole.SUPER_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deactivateCategory(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.catalogue.deactivateCategory(id, { user, ipAddress: req.ip });
  }

  @Get('makes')
  async makes() {
    const rows = await this.catalogue.adminMakes();
    return ok(
      rows.map(({ models, ...make }) => ({ ...withCount(make), models: models.map(withCount) })),
      'Makes retrieved successfully',
    );
  }

  @Post('makes')
  @Roles(AdminRole.SUPER_ADMIN)
  async createMake(
    @Body() body: CreateMakeDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(await this.catalogue.createMake(body, { user, ipAddress: req.ip }), 'Make created');
  }

  @Patch('makes/:id')
  @Roles(AdminRole.SUPER_ADMIN)
  async updateMake(
    @Param('id', uuid) id: string,
    @Body() body: UpdateMakeDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(
      await this.catalogue.updateMake(id, body, { user, ipAddress: req.ip }),
      'Make updated',
    );
  }

  @Post('models')
  @Roles(AdminRole.SUPER_ADMIN)
  async createModel(
    @Body() body: CreateModelDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(await this.catalogue.createModel(body, { user, ipAddress: req.ip }), 'Model created');
  }

  @Patch('models/:id')
  @Roles(AdminRole.SUPER_ADMIN)
  async updateModel(
    @Param('id', uuid) id: string,
    @Body() body: UpdateModelDto,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(
      await this.catalogue.updateModel(id, body, { user, ipAddress: req.ip }),
      'Model updated',
    );
  }
}
