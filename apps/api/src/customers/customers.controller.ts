import { Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import type { AuthenticatedRequest, SessionUser } from '../auth/auth.types.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { ok, paginated } from '../common/http/api-response.js';
import { uuid } from '../common/http/params.js';
import { AdminRole } from '../generated/prisma/client.js';
import { CustomersService } from './customers.service.js';

export class ListCustomersQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 20;

  /** Name, email or phone. */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() || undefined : value))
  @IsString()
  @MaxLength(100)
  search?: string;
}

/** API spec §9. */
@Controller('admin/customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  async list(@Query() query: ListCustomersQuery, @CurrentUser() user: SessionUser) {
    const { items, total } = await this.customers.list(query, { user });
    return paginated(items, { page: query.page, limit: query.limit, total }, 'Customers retrieved');
  }

  @Get(':id')
  async get(@Param('id', uuid) id: string, @CurrentUser() user: SessionUser) {
    return ok(await this.customers.getOrThrow(id, { user }), 'Customer retrieved');
  }

  @Get(':id/enquiries')
  async enquiries(@Param('id', uuid) id: string, @CurrentUser() user: SessionUser) {
    return ok(await this.customers.enquiries(id, { user }), 'Enquiry history');
  }

  @Get(':id/export')
  @Roles(AdminRole.SUPER_ADMIN)
  async export(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(await this.customers.export(id, { user, ipAddress: req.ip }), 'Customer data export');
  }

  @Post(':id/anonymise')
  @HttpCode(HttpStatus.OK)
  @Roles(AdminRole.SUPER_ADMIN)
  async anonymise(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return ok(
      await this.customers.anonymise(id, { user, ipAddress: req.ip }),
      'Customer anonymised',
    );
  }
}
