import { hashPassword } from "better-auth/crypto";

import { auth } from "../src/lib/auth.js";
import {
  PERMISSIONS,
  SUPER_ADMIN_ROLE,
  SYSTEM_ROLES,
} from "../src/lib/permissions.js";
import { prisma } from "../src/lib/prisma.js";
import { seedRolesAndPermissions } from "./seed-roles.js";

// The first super admin comes from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.
async function seedSuperAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    console.log("SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set: no admin");
    return;
  }

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    const ctx = await auth.$context;
    const id = ctx.generateId({ model: "user" }) || crypto.randomUUID();
    user = await prisma.user.create({
      data: {
        id,
        email,
        name: "Super Admin",
        firstName: "Super",
        lastName: "Admin",
        emailVerified: true,
        accounts: {
          create: {
            id: ctx.generateId({ model: "account" }) || crypto.randomUUID(),
            accountId: id,
            providerId: "credential",
            // Plain hash: the breach-check wrapper only runs inside requests.
            password: await hashPassword(password),
          },
        },
      },
    });
    console.log(`Created super admin ${email}`);
  }

  const role = await prisma.role.findUniqueOrThrow({
    where: { key: SUPER_ADMIN_ROLE },
  });
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: user.id, roleId: role.id } },
    update: {},
    create: { userId: user.id, roleId: role.id },
  });
}

async function main() {
  await seedRolesAndPermissions();
  console.log(
    `Seeded ${PERMISSIONS.length} permissions and ${SYSTEM_ROLES.length} roles`,
  );
  await seedSuperAdmin();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
