import { PERMISSIONS, SYSTEM_ROLES } from "../src/lib/permissions.js";
import { prisma } from "../src/lib/prisma.js";

// Idempotent: safe to run again after changing permissions or roles.
export async function seedRolesAndPermissions() {
  for (const key of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key },
      update: {},
      create: { key },
    });
  }
  // Drop permissions that no longer exist in code.
  await prisma.permission.deleteMany({
    where: { key: { notIn: [...PERMISSIONS] } },
  });

  for (const role of SYSTEM_ROLES) {
    const saved = await prisma.role.upsert({
      where: { key: role.key },
      update: { nameAr: role.nameAr, nameEn: role.nameEn, isSystem: true },
      create: {
        key: role.key,
        nameAr: role.nameAr,
        nameEn: role.nameEn,
        isSystem: true,
      },
    });

    const keys = role.permissions === "all" ? PERMISSIONS : role.permissions;
    await prisma.rolePermission.deleteMany({ where: { roleId: saved.id } });
    await prisma.rolePermission.createMany({
      data: keys.map((permissionKey) => ({ roleId: saved.id, permissionKey })),
    });
  }
}
