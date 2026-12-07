import { createApp } from "./app.js";
import { getEnvConfig } from "./config/env.js";

const env = getEnvConfig();
const app = createApp();

app.listen(env.port, "0.0.0.0", () => {
  console.info(
    JSON.stringify({
      event: "server_started",
      service: "briefready-api",
      host: "0.0.0.0",
      port: env.port,
      model: env.geminiModel,
      hasGeminiKey: Boolean(env.geminiApiKey),
    })
  );
});
