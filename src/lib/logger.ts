import { pino } from "pino";

import { env, isProduction, isTest } from "../config/env.js";

export const logger = pino({
  level: env.LOG_LEVEL ?? (isTest ? "silent" : "info"),
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      'res.headers["set-cookie"]',
    ],
    remove: true,
  },
  ...(isProduction || isTest
    ? {}
    : { transport: { target: "pino-pretty", options: { colorize: true } } }),
});
