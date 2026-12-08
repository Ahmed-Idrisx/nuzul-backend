import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

import { Prisma } from "../generated/prisma/client.js";
import { AppError, ErrorCode, notFound } from "../lib/errors.js";

export const notFoundHandler: RequestHandler = (req) => {
  throw notFound(`Route ${req.method} ${req.path} not found`);
};

function toAppError(err: unknown): AppError | undefined {
  if (err instanceof AppError) return err;

  if (err instanceof ZodError) {
    return new AppError(
      ErrorCode.VALIDATION_ERROR,
      400,
      "Invalid input",
      err.issues.map(({ path, code, message }) => ({ path, code, message })),
    );
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return new AppError(ErrorCode.CONFLICT, 409, "Already exists");
    }
    if (err.code === "P2025") return notFound();
  }

  // Body parser errors (bad JSON, body too large) carry a client status.
  const status = (err as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    return new AppError(
      ErrorCode.VALIDATION_ERROR,
      status,
      (err as Error).message,
    );
  }

  return undefined;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const appError = toAppError(err);

  if (!appError) {
    req.log.error({ err }, "Unhandled error");
    res.status(500).json({
      error: {
        code: ErrorCode.INTERNAL_ERROR,
        message: "Something went wrong",
      },
    });
    return;
  }

  res.status(appError.status).json({
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details === undefined ? {} : { details: appError.details }),
    },
  });
};
