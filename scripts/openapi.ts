import { writeFileSync } from "node:fs";

import { buildOpenApiDocument } from "../src/lib/openapi.js";
import "../src/routes.js";

// Writes openapi.json, which the frontend generates its API client from.
// CI fails when the committed file is out of date.
writeFileSync(
  "openapi.json",
  `${JSON.stringify(buildOpenApiDocument(), null, 2)}\n`,
);
console.log("openapi.json written");
