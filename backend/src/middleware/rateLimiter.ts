import rateLimit from "express-rate-limit";
import { getEnvConfig } from "../config/env.js";

export interface RateLimiterOptions {
  enableInTest?: boolean;
  max?: number;
  windowMs?: number;
}

export function createReviewRateLimiter(
  optionsOrFlag: boolean | RateLimiterOptions = false
) {
  const env = getEnvConfig();
  const options: RateLimiterOptions =
    typeof optionsOrFlag === "boolean"
      ? { enableInTest: optionsOrFlag }
      : optionsOrFlag;

  const enableInTest = options.enableInTest ?? false;

  return rateLimit({
    windowMs: options.windowMs ?? env.rateLimitWindowMs,
    limit: options.max ?? env.rateLimitMax,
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
