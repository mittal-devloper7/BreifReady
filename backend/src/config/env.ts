import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

let envLoaded = false;

function loadEnvFiles(): void {
  if (envLoaded) {
    return;
  }
  envLoaded = true;

  const candidatePaths = [
    fileURLToPath(new URL("../../../.env", import.meta.url)),
    fileURLToPath(new URL("../../.env", import.meta.url)),
  ];

  for (const envPath of candidatePaths) {
    if (existsSync(envPath)) {
      dotenv.config({ path: envPath });
    }
  }
  dotenv.config();
}

export interface EnvConfig {
  port: number;
  geminiApiKey: string | undefined;
  geminiModel: string;
  corsOrigin: string;
  rateLimitWindowMs: number;
  rateLimitMax: number;
  geminiTimeoutMs: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getEnvConfig(): EnvConfig {
  loadEnvFiles();

  const rawGeminiKey = process.env.GEMINI_API_KEY?.trim();
  const rawGoogleKey = process.env.GOOGLE_API_KEY?.trim();
  const candidateKey =
    rawGeminiKey && rawGeminiKey !== "your_gemini_api_key_here"
      ? rawGeminiKey
      : rawGoogleKey && rawGoogleKey !== "your_google_api_key_here"
        ? rawGoogleKey
        : undefined;

  return {
    port: parsePositiveInt(process.env.PORT, 4000),
    geminiApiKey: candidateKey,
    geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
    corsOrigin: process.env.CORS_ORIGIN?.trim() || "http://localhost:5173",
    rateLimitWindowMs: parsePositiveInt(
      process.env.RATE_LIMIT_WINDOW_MS,
      900_000
    ),
    rateLimitMax: parsePositiveInt(process.env.RATE_LIMIT_MAX, 30),
    geminiTimeoutMs: parsePositiveInt(process.env.GEMINI_TIMEOUT_MS, 25_000),
  };
}
