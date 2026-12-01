import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { AdminRole } from '../generated/prisma/client.js';
import type { AuthenticatedRequest, SessionUser } from './auth.types.js';

export const IS_PUBLIC_KEY = 'auth:public';
export const ROLES_KEY = 'auth:roles';

/** Opens a route to visitors without a session. Every other route needs one. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Limits a route to these roles. Without it, any signed-in administrator may call it. */
export const Roles = (...roles: AdminRole[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): SessionUser => {
    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user) throw new Error('CurrentUser used on a route without a session');
    return user;
  },
);
