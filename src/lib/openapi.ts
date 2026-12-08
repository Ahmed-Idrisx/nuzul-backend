import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

import { ErrorCode } from "./errors.js";

export const registry = new OpenAPIRegistry();

export const errorResponseSchema = z
  .object({
    error: z.object({
      code: z.enum(Object.values(ErrorCode) as [ErrorCode, ...ErrorCode[]]),
      message: z.string(),
      details: z.unknown().optional(),
    }),
  })
  .meta({ id: "ErrorResponse" });

export const paginationMetaSchema = z
  .object({
    page: z.number().int(),
    pageSize: z.number().int(),
    total: z.number().int(),
  })
  .meta({ id: "PaginationMeta" });

registry.registerComponent("securitySchemes", "session", {
  type: "apiKey",
  in: "cookie",
  name: "nuzul.session_token",
  description: "Session cookie set by /api/auth/sign-in/email",
});

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: {
      title: "Nuzul API",
      version: "1.0.0",
      description:
        "Platform API. Sign-up, sign-in, email codes, password reset, sessions and 2FA are served by Better Auth under /api/auth.",
    },
    servers: [{ url: "/" }],
  });
}
