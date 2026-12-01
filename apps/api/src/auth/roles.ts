import { AdminRole } from '../generated/prisma/client.js';

/** Roles that may change inventory (BR-014, BR-024). */
export const INVENTORY_ROLES = [AdminRole.SUPER_ADMIN, AdminRole.INVENTORY_MANAGER];
