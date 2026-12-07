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
  rateLimitMax?: number;
  corsOrigin?: string;
}

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, "");
}

export function createApp(deps: AppDependencies = {}): Express {
  const env = getEnvConfig();
  const app = express();

  app.disable("x-powered-by");

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });

  const rawCorsOrigin = deps.corsOrigin ?? env.corsOrigin;
  const allowedOrigins = rawCorsOrigin
    .split(",")
    .map(normalizeOrigin)
    .filter((origin) => origin.length > 0);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = normalizeOrigin(origin);
        callback(null, allowedOrigins.includes(normalized));
      },
    })
  );

  app.use(express.json({ limit: "32kb" }));

  const auditService = new AuditService({ extractor: deps.extractor });
  const rateLimiter = createReviewRateLimiter({
    enableInTest: deps.enableRateLimitInTest,
    max: deps.rateLimitMax,
  });

  app.use("/api/review", rateLimiter);
  app.use("/api", createReviewRouter(auditService));
  app.use(errorHandler);

  return app;
}
