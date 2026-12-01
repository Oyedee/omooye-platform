/**
 * Creates an administrator. The first Super Administrator has to be made this way.
 *
 *   ADMIN_PASSWORD='…' pnpm --filter @omooye/api admin:create --email you@example.com --name "Your Name"
 *
 * --role defaults to SUPER_ADMIN (or INVENTORY_MANAGER, SALES_REPRESENTATIVE).
 * Without ADMIN_PASSWORD you are asked for it.
 */
import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword, MIN_PASSWORD_LENGTH } from '../src/auth/password.js';
import { AdminRole, PrismaClient } from '../src/generated/prisma/client.js';

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    name: { type: 'string' },
    role: { type: 'string', default: AdminRole.SUPER_ADMIN },
  },
});

const email = values.email?.trim().toLowerCase();
const name = values.name?.trim();
const role = values.role as AdminRole;
if (!email || !name) {
  console.error('Usage: admin:create --email <email> --name "<name>" [--role SUPER_ADMIN]');
  process.exit(1);
}
if (!Object.values(AdminRole).includes(role)) {
  console.error(`--role must be one of ${Object.values(AdminRole).join(', ')}`);
  process.exit(1);
}

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  password = await rl.question(`Password for ${email} (min ${MIN_PASSWORD_LENGTH} characters): `);
  rl.close();
}
if (password.length < MIN_PASSWORD_LENGTH) {
  console.error(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is not set');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

try {
  if (await prisma.adminUser.findUnique({ where: { email } })) {
    console.error(`An administrator with email ${email} already exists.`);
    process.exitCode = 1;
  } else {
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.adminUser.create({
        data: { email, name, role, passwordHash: await hashPassword(password) },
      });
      await tx.auditLog.create({
        data: {
          action: 'admin_user.created',
          entityType: 'AdminUser',
          entityId: created.id,
          metadata: { email, role, via: 'cli' },
        },
      });
      return created;
    });
    console.log(`Created ${user.role} ${user.email}`);
  }
} finally {
  await prisma.$disconnect();
}
