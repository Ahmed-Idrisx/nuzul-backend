import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { emailOTP, haveIBeenPwned, twoFactor } from "better-auth/plugins";

import { env, isProduction, isTest } from "../config/env.js";
import { sendMail } from "../services/mail.js";
import { prisma } from "./prisma.js";

const OTP_SUBJECTS = {
  "email-verification": "Nuzul: verify your email | تأكيد الإيميل",
  "sign-in": "Nuzul: your sign-in code | كود الدخول",
  "forget-password": "Nuzul: reset your password | تغيير الباسورد",
  "change-email": "Nuzul: confirm your new email | تأكيد الإيميل الجديد",
} as const;

export const auth = betterAuth({
  appName: "Nuzul",
  // Browsers reach the API through the frontend's /api rewrite.
  baseURL: env.FRONTEND_URL,
  basePath: "/api/auth",
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.FRONTEND_URL],
  database: prismaAdapter(prisma, { provider: "postgresql" }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: false,
    revokeSessionsOnPasswordReset: true,
  },

  user: {
    additionalFields: {
      firstName: { type: "string", required: true, input: true },
      lastName: { type: "string", required: true, input: true },
      phone: { type: "string", required: false, input: true },
      locale: {
        type: "string",
        required: false,
        input: true,
        defaultValue: "ar",
      },
      status: {
        type: "string",
        required: false,
        input: false,
        defaultValue: "ACTIVE",
      },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh the expiry once a day
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const { firstName, lastName } = user as {
            firstName?: string;
            lastName?: string;
          };
          return {
            data: {
              ...user,
              name: [firstName, lastName].filter(Boolean).join(" ").trim(),
            },
          };
        },
      },
    },
    session: {
      create: {
        // A suspended account cannot open a new session.
        before: async (session) => {
          const user = await prisma.user.findUnique({
            where: { id: session.userId },
            select: { status: true, deletedAt: true },
          });
          if (!user || user.status !== "ACTIVE" || user.deletedAt) {
            throw new APIError("FORBIDDEN", {
              code: "ACCOUNT_SUSPENDED",
              message: "This account is suspended",
            });
          }
        },
      },
    },
  },

  rateLimit: {
    // Off in tests, which sign in many times a minute from one address.
    enabled: !isTest,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/email-otp/*": { window: 60, max: 3 },
      "/forget-password/*": { window: 60, max: 3 },
      "/two-factor/*": { window: 60, max: 5 },
    },
  },

  advanced: {
    cookiePrefix: "nuzul",
    useSecureCookies: isProduction,
    defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
    // Behind the Vercel proxy the client IP is in x-forwarded-for.
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
  },

  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 10 * 60,
      allowedAttempts: 5,
      sendVerificationOnSignUp: true,
      overrideDefaultEmailVerification: true,
      storeOTP: "hashed",
      async sendVerificationOTP({ email, otp, type }) {
        await sendMail({
          to: email,
          subject: OTP_SUBJECTS[type],
          text: `Your code is ${otp}. It expires in 10 minutes.\nالكود بتاعك ${otp}، وصالح لمدة 10 دقايق.`,
        });
      },
    }),
    twoFactor({ issuer: "Nuzul" }),
    // Rejects passwords found in known breaches (k-anonymity: only a hash
    // prefix leaves the server). Skipped in tests to avoid network calls.
    ...(isTest ? [] : [haveIBeenPwned()]),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
