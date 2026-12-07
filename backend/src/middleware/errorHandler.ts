import type { NextFunction, Request, Response } from "express";

interface BodyParserError extends Error {
  status?: number;
  statusCode?: number;
  type?: string;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const bodyErr = err as BodyParserError;

  if (
    bodyErr?.type === "entity.too.large" ||
    bodyErr?.status === 413 ||
    bodyErr?.statusCode === 413
  ) {
    res.status(413).json({
      error: "PAYLOAD_TOO_LARGE",
      message: "Request payload exceeds the 32KB limit.",
    });
    return;
  }

  if (
    bodyErr instanceof SyntaxError &&
    (bodyErr.status === 400 || bodyErr.statusCode === 400) &&
    bodyErr.type === "entity.parse.failed"
  ) {
    res.status(400).json({
      error: "INVALID_JSON",
      message: "Request body must contain valid JSON.",
    });
    return;
  }

  const errName = err instanceof Error ? err.name : "UnknownError";
  console.error(
    JSON.stringify({
      level: "error",
      errorName: errName,
      message: "Unhandled server error",
    })
  );

  res.status(500).json({
    error: "INTERNAL_SERVER_ERROR",
    message: "An unexpected server error occurred.",
  });
}
