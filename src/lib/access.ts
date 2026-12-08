import { fromNodeHeaders } from "better-auth/node";
import type { Request } from "express";

import { auth, type AuthSession } from "./auth.js";
import { AppError, ErrorCode, forbidden, unauthenticated } from "./errors.js";
import {
  PERMISSIONS,
  SUPER_ADMIN_ROLE,
  type Permission,
} from "./permissions.js";
import { prisma } from "./prisma.js";

export type AuthUser = AuthSession["user"];

// Who may call a route. Every route must say it explicitly.
export type Access =
  | { type: "public" }
  | { type: "authenticated" }
  | { type: "permission"; permissions: readonly Permission[] };

export const access = {
  public: { type: "public" },
  authenticated: { type: "authenticated" },
  // The caller needs every listed permission.
  permission: (...permissions: Permission[]) =>
    ({ type: "permission", permissions }) as const,
} as const;

export async function getSession(req: Request) {
  return auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
}

export async function requireActiveUser(req: Request): Promise<AuthUser> {
  const session = await getSession(req);
  if (!session) throw unauthenticated();

  // A session opened before a suspension must stop working at once.
  const status = (session.user as { status?: string }).status;
  if (status !== "ACTIVE") {
    throw new AppError(
      ErrorCode.ACCOUNT_SUSPENDED,
      403,
      "This account is suspended",
    );
  }
  return session.user;
}

export async function getUserAccess(userId: string) {
  const rows = await prisma.userRole.findMany({
    where: { userId },
    select: {
      role: {
        select: {
          key: true,
          permissions: { select: { permissionKey: true } },
        },
      },
    },
  });

  const roles = rows.map((r) => r.role.key);
  const permissions = roles.includes(SUPER_ADMIN_ROLE)
    ? [...PERMISSIONS]
    : [
        ...new Set(
          rows.flatMap((r) =>
            r.role.permissions.map((p) => p.permissionKey as Permission),
          ),
        ),
      ];

  return { roles, permissions };
}

export async function assertPermissions(
  userId: string,
  required: readonly Permission[],
) {
  const { permissions } = await getUserAccess(userId);
  const missing = required.filter((p) => !permissions.includes(p));
  if (missing.length > 0) throw forbidden();
}
