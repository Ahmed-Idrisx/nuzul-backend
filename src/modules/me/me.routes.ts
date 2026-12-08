import { access } from "../../lib/access.js";
import { createRouter } from "../../lib/route.js";
import { meSchema, updateMeBody } from "./me.schemas.js";
import { getMe, updateMe } from "./me.service.js";

export const meModule = createRouter("/api/v1/me", "Me");

meModule.route({
  method: "get",
  path: "/",
  summary: "The signed-in user, with their roles and permissions",
  access: access.authenticated,
  response: { schema: meSchema },
  handler: async ({ user }) => ({ data: await getMe(user.id) }),
});

meModule.route({
  method: "patch",
  path: "/",
  summary: "Update the signed-in user's profile",
  access: access.authenticated,
  request: { body: updateMeBody },
  response: { schema: meSchema },
  handler: async ({ user, body }) => ({ data: await updateMe(user.id, body) }),
});
