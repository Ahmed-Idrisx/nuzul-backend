import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Prisma CLI commands read the same .env file as the app.
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations need a direct connection; Neon's pooler does not support them.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
