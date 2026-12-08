import type { z } from "zod";

import { getUserAccess } from "../../lib/access.js";
import { notFound } from "../../lib/errors.js";
import { prisma } from "../../lib/prisma.js";
import type { meSchema, updateMeBody } from "./me.schemas.js";

type Me = z.input<typeof meSchema>;

export async function getMe(userId: string): Promise<Me> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound("User not found");

  const { roles, permissions } = await getUserAccess(userId);

  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerified,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    image: user.image,
    locale: user.locale,
    twoFactorEnabled: user.twoFactorEnabled,
    roles,
    permissions,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function updateMe(
  userId: string,
  input: z.output<typeof updateMeBody>,
): Promise<Me> {
  const current = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { firstName: true, lastName: true },
  });

  const firstName = input.firstName ?? current.firstName;
  const lastName = input.lastName ?? current.lastName;

  await prisma.user.update({
    where: { id: userId },
    data: { ...input, name: `${firstName} ${lastName}` },
  });

  return getMe(userId);
}
