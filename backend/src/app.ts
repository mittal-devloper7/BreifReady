import cors from "cors";
import express, { type Express } from "express";
import { getEnvConfig } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { createReviewRateLimiter } from "./middleware/rateLimiter.js";
import { createReviewRouter } from "./routes/reviewRoutes.js";
import { AuditService } from "./services/auditService.js";
import type { BriefExtractor } from "./services/geminiExtractor.js";

export interface AppDependencies {
  extractor?: BriefExtractor;
  enableRateLimitInTest?: boolean;
}

export function createApp(deps: AppDependencies = {}): Express {
  const env = getEnvConfig();
  const app = express();

  const allowedOrigins = env.corsOrigin
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  app.use(
    cors({
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    })
  );

  app.use(express.json({ limit: "32kb" }));

  const auditService = new AuditService({ extractor: deps.extractor });
  const rateLimiter = createReviewRateLimiter(deps.enableRateLimitInTest);

  app.use("/api/review", rateLimiter);
  app.use("/api", createReviewRouter(auditService));
  app.use(errorHandler);

  return app;
}
