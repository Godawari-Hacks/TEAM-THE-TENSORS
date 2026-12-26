import "dotenv/config";

import { createApp } from "./app.js";
import { initDatabase, disconnectDatabase } from "./db/database.js";
import { env } from "./config/env.js";

async function start() {
  await initDatabase();
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(
      `AI Threat Detector Backend listening on http://localhost:${env.port}`,
    );
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
