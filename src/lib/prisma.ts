import { PrismaPg } from "@prisma/adapter-pg";

import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

// One client per process. On Vercel each function instance keeps its own,
// so the pool stays small and goes through Neon's pooled connection string.
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL, max: 5 });

export const prisma = new PrismaClient({ adapter });
