import { z } from "zod";

import { PERMISSIONS } from "../../lib/permissions.js";

const name = z.string().trim().min(2).max(50);

export const meSchema = z
  .object({
    id: z.string(),
    email: z.email(),
    emailVerified: z.boolean(),
    firstName: z.string(),
    lastName: z.string(),
    phone: z.string().nullable(),
    image: z.string().nullable(),
    locale: z.enum(["ar", "en"]),
    twoFactorEnabled: z.boolean(),
    roles: z.array(z.string()),
    permissions: z.array(z.enum(PERMISSIONS)),
    createdAt: z.iso.datetime(),
  })
  .meta({ id: "Me" });

export const updateMeBody = z
  .object({
    firstName: name,
    lastName: name,
    // International format, e.g. +201001234567.
    phone: z
      .string()
      .trim()
      .regex(/^\+[1-9]\d{7,14}$/)
      .nullable(),
    locale: z.enum(["ar", "en"]),
  })
  .partial()
  .meta({ id: "UpdateMeBody" });
