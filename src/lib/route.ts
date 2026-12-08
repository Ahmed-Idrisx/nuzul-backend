import type { RouteConfig } from "@asteasolutions/zod-to-openapi";
import { Router, type Request, type Response } from "express";
import { z } from "zod";

import {
  requireActiveUser,
  assertPermissions,
  type Access,
  type AuthUser,
} from "./access.js";
import {
  errorResponseSchema,
  paginationMetaSchema,
  registry,
} from "./openapi.js";

type Method = "get" | "post" | "put" | "patch" | "delete";
type AnyObject = z.ZodType<Record<string, unknown>>;

type Input<S> = S extends z.ZodType ? z.output<S> : undefined;

type HandlerContext<P, Q, B, A extends Access> = {
  params: Input<P>;
  query: Input<Q>;
  body: Input<B>;
  user: A extends { type: "public" } ? null : AuthUser;
  req: Request;
  res: Response;
};

type HandlerResult<R extends z.ZodType> = {
  data: z.input<R>;
  meta?: z.input<typeof paginationMetaSchema>;
};

export type RouteDefinition<
  P extends AnyObject | undefined,
  Q extends AnyObject | undefined,
  B extends z.ZodType | undefined,
  R extends z.ZodType,
  A extends Access,
> = {
  method: Method;
  path: string;
  summary: string;
  access: A;
  request?: { params?: P; query?: Q; body?: B };
  response: { status?: 200 | 201; schema: R; paginated?: boolean };
  handler: (
    ctx: HandlerContext<P, Q, B, A>,
  ) => Promise<HandlerResult<R>> | HandlerResult<R>;
};

// Every route the API serves, for the route-access test.
export const routeTable: { method: Method; path: string; access: Access }[] =
  [];

const toOpenApiPath = (path: string) => path.replace(/:(\w+)/g, "{$1}");

const errorResponse = (description: string) => ({
  description,
  content: { "application/json": { schema: errorResponseSchema } },
});

/**
 * A router whose routes declare access, input and output in one place. The
 * same definition registers the Express handler and the OpenAPI path.
 */
export function createRouter(basePath: string, tag: string) {
  const router = Router();

  function route<
    P extends AnyObject | undefined = undefined,
    Q extends AnyObject | undefined = undefined,
    B extends z.ZodType | undefined = undefined,
    R extends z.ZodType = z.ZodType,
    A extends Access = Access,
  >(def: RouteDefinition<P, Q, B, R, A>) {
    const fullPath = def.path === "/" ? basePath : `${basePath}${def.path}`;
    const status = def.response.status ?? 200;
    routeTable.push({ method: def.method, path: fullPath, access: def.access });

    const isPublic = def.access.type === "public";
    const responseSchema = z.object({
      data: def.response.schema,
      ...(def.response.paginated ? { meta: paginationMetaSchema } : {}),
    });

    const config: RouteConfig = {
      method: def.method,
      path: toOpenApiPath(fullPath),
      tags: [tag],
      summary: def.summary,
      ...(isPublic ? {} : { security: [{ session: [] }] }),
      request: {
        // zod-to-openapi wants ZodObject here; route inputs are always objects.
        params: def.request?.params as never,
        query: def.request?.query as never,
        ...(def.request?.body
          ? {
              body: {
                content: {
                  "application/json": { schema: def.request.body },
                },
              },
            }
          : {}),
      },
      responses: {
        [status]: {
          description: "Success",
          content: { "application/json": { schema: responseSchema } },
        },
        ...(def.request ? { 400: errorResponse("Invalid input") } : {}),
        ...(isPublic
          ? {}
          : {
              401: errorResponse("Not signed in"),
              403: errorResponse("Missing permission or suspended account"),
            }),
      },
    };
    registry.registerPath(config);

    router[def.method](def.path, async (req, res) => {
      const user = isPublic ? null : await requireActiveUser(req);
      if (def.access.type === "permission" && user) {
        await assertPermissions(user.id, def.access.permissions);
      }

      const ctx = {
        params: def.request?.params?.parse(req.params),
        query: def.request?.query?.parse(req.query),
        body: def.request?.body?.parse(req.body),
        user,
        req,
        res,
      } as HandlerContext<P, Q, B, A>;

      const result = await def.handler(ctx);
      res.status(status).json(result);
    });
  }

  return { basePath, router, route };
}
