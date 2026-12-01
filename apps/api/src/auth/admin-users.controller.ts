import { Controller, Delete, HttpCode, HttpStatus, Param, Req } from '@nestjs/common';
import { uuid } from '../common/http/params.js';
import { AdminRole } from '../generated/prisma/client.js';
import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest, SessionUser } from './auth.types.js';
import { CurrentUser, Roles } from './decorators.js';

@Controller('admin/users')
@Roles(AdminRole.SUPER_ADMIN)
export class AdminUsersController {
  constructor(private readonly auth: AuthService) {}

  /** AUTH-009 (AM-14): sign a user out on every device. */
  @Delete(':id/sessions')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSessions(
    @Param('id', uuid) id: string,
    @CurrentUser() user: SessionUser,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.auth.revokeAllSessions(id, { user, ipAddress: req.ip });
  }
}
