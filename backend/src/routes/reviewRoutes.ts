import { Router, type NextFunction, type Request, type Response } from "express";
import type { AuditService } from "../services/auditService.js";
import {
  clarifyRequestSchema,
  reviewRequestSchema,
} from "../validation/schemas.js";

function logAnonymizedAuditMetric(
  endpoint: string,
  status: number,
  result: {
    auditMeta: {
      processingTimeMs: number;
      mode: string;
      verifiedQuotes: number;
      downgradedQuotes: number;
    };
  }
): void {
  console.info(
    JSON.stringify({
      endpoint,
      status,
      latencyMs: result.auditMeta.processingTimeMs,
      mode: result.auditMeta.mode,
      verifiedQuotes: result.auditMeta.verifiedQuotes,
      downgradedQuotes: result.auditMeta.downgradedQuotes,
    })
  );
}

export function createReviewRouter(auditService: AuditService): Router {
  const router = Router();

  router.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({
      status: "ok",
      service: "briefready-api",
      timestamp: new Date().toISOString(),
    });
  });

  router.post(
    "/review",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { error, value } = reviewRequestSchema.validate(req.body, {
          abortEarly: false,
          stripUnknown: true,
        });

        if (error) {
          res.status(400).json({
            error: "VALIDATION_ERROR",
            message: error.details.map((d) => d.message).join("; "),
          });
          return;
        }

        const result = await auditService.reviewRequest(value.text);
        logAnonymizedAuditMetric("/api/review", 200, result);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    "/review/clarify",
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const { error, value } = clarifyRequestSchema.validate(req.body, {
          abortEarly: false,
          stripUnknown: true,
        });

        if (error) {
          res.status(400).json({
            error: "VALIDATION_ERROR",
            message: error.details.map((d) => d.message).join("; "),
          });
          return;
        }

        const result = await auditService.clarifyRequest(value);
        logAnonymizedAuditMetric("/api/review/clarify", 200, result);
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
