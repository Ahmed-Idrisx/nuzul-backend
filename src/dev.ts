import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";

// Local development only; on Vercel, src/index.ts is the entry point.
createApp().listen(env.PORT, () => {
  logger.info(`Nuzul API on http://localhost:${env.PORT} (docs: /api/docs)`);
});
