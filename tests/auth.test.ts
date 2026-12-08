import { beforeEach, describe, expect, it } from "vitest";

import { prisma } from "../src/lib/prisma.js";
import {
  PASSWORD,
  api,
  authPost,
  createUser,
  lastCodeFor,
  resetDatabase,
  signIn,
  signUp,
} from "./helpers.js";

beforeEach(resetDatabase);

describe("sign-up and email verification", () => {
  it("needs the emailed code before the user can sign in", async () => {
    const email = "guest@nuzul.test";
    const signUpRes = await signUp(email);
    expect(signUpRes.status).toBe(200);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(user.name).toBe("Test User");
    expect(user.emailVerified).toBe(false);

    const blocked = await signIn(email);
    expect(blocked.res.status).toBe(403);
    expect(blocked.res.body.code).toBe("EMAIL_NOT_VERIFIED");

    const wrong = await authPost("/api/auth/email-otp/verify-email", {
      email,
      otp: "000000",
    });
    expect(wrong.status).toBe(400);

    const verified = await authPost("/api/auth/email-otp/verify-email", {
      email,
      otp: lastCodeFor(email),
    });
    expect(verified.status).toBe(200);

    const { res, cookie } = await signIn(email);
    expect(res.status).toBe(200);
    expect(cookie).toContain("nuzul.session_token=");
  });

  it("lets an unverified user ask for a new code", async () => {
    const email = "late@nuzul.test";
    await signUp(email);
    const first = lastCodeFor(email);

    const resend = await authPost("/api/auth/email-otp/send-verification-otp", {
      email,
      type: "email-verification",
    });
    expect(resend.status).toBe(200);
    expect(lastCodeFor(email)).toMatch(/^\d{6}$/);
    expect(first).toMatch(/^\d{6}$/);
  });
});

describe("sessions", () => {
  it("serves /me while signed in and 401 after sign-out", async () => {
    const { cookie } = await createUser("me@nuzul.test");

    const me = await api().get("/api/v1/me").set("Cookie", cookie);
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({
      email: "me@nuzul.test",
      firstName: "Test",
      roles: [],
      permissions: [],
    });

    await authPost("/api/auth/sign-out", {}, cookie);
    const after = await api().get("/api/v1/me").set("Cookie", cookie);
    expect(after.status).toBe(401);
    expect(after.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("signs out every device when the password is reset", async () => {
    const email = "reset@nuzul.test";
    const { cookie } = await createUser(email);

    await authPost("/api/auth/forget-password/email-otp", { email });
    const reset = await authPost("/api/auth/email-otp/reset-password", {
      email,
      otp: lastCodeFor(email),
      password: "Another-password-456",
    });
    expect(reset.status).toBe(200);

    const old = await api().get("/api/v1/me").set("Cookie", cookie);
    expect(old.status).toBe(401);

    expect((await signIn(email, PASSWORD)).res.status).toBe(401);
    expect((await signIn(email, "Another-password-456")).res.status).toBe(200);
  });

  it("blocks a suspended account, even with an open session", async () => {
    const email = "suspended@nuzul.test";
    const { cookie } = await createUser(email);
    await prisma.user.update({
      where: { email },
      data: { status: "SUSPENDED" },
    });

    const me = await api().get("/api/v1/me").set("Cookie", cookie);
    expect(me.status).toBe(403);
    expect(me.body.error.code).toBe("ACCOUNT_SUSPENDED");

    const { res } = await signIn(email);
    expect(res.status).toBe(403);
  });
});

describe("profile", () => {
  it("updates the name and keeps the display name in step", async () => {
    const { user, cookie } = await createUser("profile@nuzul.test");

    const res = await api()
      .patch("/api/v1/me")
      .set("Cookie", cookie)
      .send({ firstName: "Mona", phone: "+201001234567", locale: "en" });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      firstName: "Mona",
      phone: "+201001234567",
      locale: "en",
    });

    const saved = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    expect(saved.name).toBe("Mona User");
  });

  it("rejects an invalid phone with field details", async () => {
    const { cookie } = await createUser("phone@nuzul.test");
    const res = await api()
      .patch("/api/v1/me")
      .set("Cookie", cookie)
      .send({ phone: "0100" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details[0].path).toEqual(["phone"]);
  });
});
