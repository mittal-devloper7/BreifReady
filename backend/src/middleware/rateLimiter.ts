import rateLimit from "express-rate-limit";
import { getEnvConfig } from "../config/env.js";

export function createReviewRateLimiter(enableInTest = false) {
  const env = getEnvConfig();

  return rateLimit({
    windowMs: env.rateLimitWindowMs,
    limit: env.rateLimitMax,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: () => !enableInTest && process.env.NODE_ENV === "test",
    handler: (_req, res) => {
      res.status(429).json({
        error: "RATE_LIMIT_EXCEEDED",
        message: "Too many audit requests. Please try again later.",
      });
    },
  });
}
