import { randomUUID } from "node:crypto";

import { apiReference } from "@scalar/express-api-reference";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";

import { env } from "./config/env.js";
import { auth } from "./lib/auth.js";
import { logger } from "./lib/logger.js";
import { buildOpenApiDocument } from "./lib/openapi.js";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.js";
import { modules } from "./routes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const id = (req.headers["x-request-id"] as string) || randomUUID();
        res.setHeader("x-request-id", id);
        return id;
      },
    }),
  );

  // API docs need the Scalar script, so they get no CSP; everything else does.
  app.get("/api/openapi.json", (_req, res) => {
    res.json(buildOpenApiDocument());
  });
  app.use(
    "/api/docs",
    helmet({ contentSecurityPolicy: false }),
    apiReference({ url: "/api/openapi.json", pageTitle: "Nuzul API" }),
  );

  app.use(helmet());
  app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));

  // Better Auth reads the raw body, so it must come before express.json().
  app.all("/api/auth/*splat", toNodeHandler(auth));

  app.use(express.json({ limit: "100kb" }));

  for (const module of modules) app.use(module.basePath, module.router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
