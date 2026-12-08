import { beforeEach, describe, expect, it } from "vitest";

import { PERMISSIONS } from "../src/lib/permissions.js";
import { routeTable } from "../src/lib/route.js";
import { api, createUser, resetDatabase } from "./helpers.js";

beforeEach(resetDatabase);

describe("permissions", () => {
  it("refuses an admin route to a user without the permission", async () => {
    const guest = await createUser("guest@nuzul.test");
    const finance = await createUser("finance@nuzul.test", ["finance"]);
    const admin = await createUser("admin@nuzul.test", ["admin"]);

    for (const { cookie } of [guest, finance, admin]) {
      const res = await api().get("/api/v1/admin/roles").set("Cookie", cookie);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
    }
  });

  it("gives the super admin every permission", async () => {
    const { cookie } = await createUser("root@nuzul.test", ["super_admin"]);

    const me = await api().get("/api/v1/me").set("Cookie", cookie);
    expect(me.body.data.permissions).toHaveLength(PERMISSIONS.length);

    const roles = await api().get("/api/v1/admin/roles").set("Cookie", cookie);
    expect(roles.status).toBe(200);
    expect(roles.body.data.map((r: { key: string }) => r.key)).toContain(
      "finance",
    );
  });

  it("merges the permissions of every role a user holds", async () => {
    const { cookie } = await createUser("two@nuzul.test", [
      "support",
      "moderator",
    ]);
    const me = await api().get("/api/v1/me").set("Cookie", cookie);
    expect(me.body.data.permissions).toEqual(
      expect.arrayContaining([
        "bookings.view",
        "users.view",
        "reviews.moderate",
      ]),
    );
    expect(me.body.data.permissions).not.toContain("roles.manage");
  });
});

describe("route table", () => {
  it("asks for a session on every route that is not public", async () => {
    const guarded = routeTable.filter((r) => r.access.type !== "public");
    expect(guarded.length).toBeGreaterThan(0);

    for (const route of guarded) {
      const path = route.path.replace(/:\w+/g, "x");
      const res = await api()[route.method](path).send({});
      expect(res.status, `${route.method} ${route.path}`).toBe(401);
    }
  });
});

describe("errors", () => {
  it("answers health checks", async () => {
    const res = await api().get("/api/v1/health");
    expect(res.body).toEqual({ data: { status: "ok", database: "ok" } });
  });

  it("uses one error shape for unknown routes", async () => {
    const res = await api().get("/api/v1/nope");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
