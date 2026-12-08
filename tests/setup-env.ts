import { existsSync } from "node:fs";

// Locally the tests use the Neon "test" branch from .env.test; CI sets the
// variables itself and points them at a throwaway Postgres.
process.env.NODE_ENV = "test";
if (existsSync(".env.test")) process.loadEnvFile(".env.test");
