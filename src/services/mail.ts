import nodemailer, { type Transporter } from "nodemailer";

import { env, isProduction, isTest } from "../config/env.js";
import { logger } from "../lib/logger.js";

export type Mail = { to: string; subject: string; text: string };

const smtpConfigured = Boolean(
  env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASSWORD,
);

let transporter: Transporter | undefined;

function getTransporter() {
  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT ?? 587,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
  });
  return transporter;
}

// Tests read the mails they triggered from here instead of an inbox.
export const sentMails: Mail[] = [];

export async function sendMail(mail: Mail) {
  if (isTest) {
    sentMails.push(mail);
    return;
  }

  if (!smtpConfigured) {
    if (isProduction) throw new Error("SMTP is not configured");
    // Development without SMTP: print the mail so codes can be copied.
    logger.warn({ mail }, "SMTP not configured, mail not sent");
    return;
  }

  await getTransporter().sendMail({
    from: env.SMTP_FROM ?? env.SMTP_USER,
    ...mail,
  });
}
