import type { Request } from 'express';
import type { AdminRole } from '../generated/prisma/client.js';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
}

export interface AuthenticatedRequest extends Request {
  user?: SessionUser;
  sessionTokenHash?: string;
}
