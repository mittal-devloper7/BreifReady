import type { NextFunction, Request, Response } from "express";

interface BodyParserSyntaxError extends SyntaxError {
  status?: number;
  type?: string;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const syntaxErr = err as BodyParserSyntaxError;
  if (
    syntaxErr instanceof SyntaxError &&
    syntaxErr.status === 400 &&
    syntaxErr.type === "entity.parse.failed"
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
