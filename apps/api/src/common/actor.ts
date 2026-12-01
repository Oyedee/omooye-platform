import type { SessionUser } from '../auth/auth.types.js';

/** Who is making a change, for the audit log. */
export interface Actor {
  user: SessionUser;
  ipAddress?: string;
}
