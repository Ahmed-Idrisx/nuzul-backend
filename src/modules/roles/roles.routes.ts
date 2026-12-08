import { z } from "zod";

import { access } from "../../lib/access.js";
import { PERMISSIONS } from "../../lib/permissions.js";
import { prisma } from "../../lib/prisma.js";
import { createRouter } from "../../lib/route.js";

// Read-only for now; creating and editing roles comes with the team screens
// (phase 3).
export const rolesModule = createRouter("/api/v1/admin", "Roles");

const roleSchema = z
  .object({
    id: z.string(),
    key: z.string(),
    nameAr: z.string(),
    nameEn: z.string(),
    isSystem: z.boolean(),
    permissions: z.array(z.enum(PERMISSIONS)),
    memberCount: z.number().int(),
  })
  .meta({ id: "Role" });

rolesModule.route({
  method: "get",
  path: "/permissions",
  summary: "Every permission a role can hold",
  access: access.permission("roles.manage"),
  response: { schema: z.array(z.enum(PERMISSIONS)) },
  handler: () => ({ data: [...PERMISSIONS] }),
});

rolesModule.route({
  method: "get",
  path: "/roles",
  summary: "Platform roles with their permissions",
  access: access.permission("roles.manage"),
  response: { schema: z.array(roleSchema) },
  handler: async () => {
    const roles = await prisma.role.findMany({
      orderBy: { createdAt: "asc" },
      include: {
        permissions: { select: { permissionKey: true } },
        _count: { select: { users: true } },
      },
    });

    return {
      data: roles.map((role) => ({
        id: role.id,
        key: role.key,
        nameAr: role.nameAr,
        nameEn: role.nameEn,
        isSystem: role.isSystem,
        permissions: role.permissions.map(
          (p) => p.permissionKey as (typeof PERMISSIONS)[number],
        ),
        memberCount: role._count.users,
      })),
    };
  },
});
