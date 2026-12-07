import { createApp } from "./app.js";
import { getEnvConfig } from "./config/env.js";

const env = getEnvConfig();
const app = createApp();

app.listen(env.port, () => {
  console.info(
    JSON.stringify({
      event: "server_started",
      service: "briefready-api",
      port: env.port,
      model: env.geminiModel,
      hasGeminiKey: Boolean(env.geminiApiKey),
    })
  );
});
