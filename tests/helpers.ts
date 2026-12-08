import request from "supertest";

import { seedRolesAndPermissions } from "../prisma/seed-roles.js";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { sentMails } from "../src/services/mail.js";

export const app = createApp();
export const api = () => request(app);

// Better Auth rejects state-changing requests without a trusted Origin.
const ORIGIN = process.env.FRONTEND_URL ?? "http://localhost:3000";

export const PASSWORD = "Test-password-123";

export async function resetDatabase() {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(", ");
  if (list) await prisma.$executeRawUnsafe(`TRUNCATE ${list} CASCADE`);
  sentMails.length = 0;
  await seedRolesAndPermissions();
}

export function authPost(path: string, body: object, cookie?: string) {
  const req = api().post(path).set("Origin", ORIGIN).send(body);
  return cookie ? req.set("Cookie", cookie) : req;
}

export function lastCodeFor(email: string) {
  const mail = [...sentMails].reverse().find((m) => m.to === email);
  const code = mail?.text.match(/\b(\d{6})\b/)?.[1];
  if (!code) throw new Error(`No code was mailed to ${email}`);
  return code;
}

export async function signUp(email: string, password = PASSWORD) {
  return authPost("/api/auth/sign-up/email", {
    email,
    password,
    name: "-",
    firstName: "Test",
    lastName: "User",
  });
}

export async function signIn(email: string, password = PASSWORD) {
  const res = await authPost("/api/auth/sign-in/email", { email, password });
  const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  return { res, cookie: cookies.map((c) => c.split(";")[0]).join("; ") };
}

/** A verified, signed-in user; optionally holding platform roles. */
export async function createUser(email: string, roleKeys: string[] = []) {
  await signUp(email);
  await authPost("/api/auth/email-otp/verify-email", {
    email,
    otp: lastCodeFor(email),
  });

  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  for (const key of roleKeys) {
    const role = await prisma.role.findUniqueOrThrow({ where: { key } });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: role.id },
    });
  }

  const { cookie } = await signIn(email);
  return { user, cookie };
}
