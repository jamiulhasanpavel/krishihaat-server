import app from "./app.js";
import { closeDB, connectDB } from "./config/db.js";
import env from "./config/env.js";
import { pathToFileURL } from "node:url";

function listen(port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port);
    server.once("listening", () => resolve(server));
    server.once("error", reject);
  });
}

function registerShutdownHandlers(server) {
  let shuttingDown = false;

  const shutdown = () => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    server.close(async (error) => {
      if (error) {
        console.error("Failed to close the HTTP server");
        process.exitCode = 1;
      }

      try {
        await closeDB();
      } catch (closeError) {
        const errorName = closeError && closeError.name ? closeError.name : "Error";
        console.error(`Failed to close the MongoDB connection (${errorName})`);
        process.exitCode = 1;
      }
    });
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

async function startServer() {
  await connectDB();
  const server = await listen(env.port);
  registerShutdownHandlers(server);
  console.log(`Server listening on port ${env.port}`);
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer().catch((error) => {
    const errorName = error && error.name ? error.name : "Error";
    console.error(`Server startup failed (${errorName})`);
    process.exitCode = 1;
  });
}

export { startServer };
