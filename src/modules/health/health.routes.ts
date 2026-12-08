import { z } from "zod";

import { access } from "../../lib/access.js";
import { prisma } from "../../lib/prisma.js";
import { createRouter } from "../../lib/route.js";

export const healthModule = createRouter("/api/v1/health", "Health");

healthModule.route({
  method: "get",
  path: "/",
  summary: "Check that the API and the database respond",
  access: access.public,
  response: {
    schema: z
      .object({ status: z.literal("ok"), database: z.literal("ok") })
      .meta({ id: "Health" }),
  },
  handler: async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { data: { status: "ok", database: "ok" } as const };
  },
});
