import { healthModule } from "./modules/health/health.routes.js";
import { meModule } from "./modules/me/me.routes.js";
import { rolesModule } from "./modules/roles/roles.routes.js";

// Every module's router; each is mounted on the basePath it was created with.
export const modules = [healthModule, meModule, rolesModule];
