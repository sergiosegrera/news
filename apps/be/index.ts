import { SQL } from "bun";
import { createApp } from "./src/app";
import CONFIG from "./src/config";
import { configure } from "./src/log";
import { createPgNewsDB } from "./src/pg-db";
import { addSource } from "./src/service";
import { createUserEmbeddingService } from "./src/user-embedding-service";

// Configure Logfire
configure({ serviceName: "news-be", environment: CONFIG.NODE_ENV });

if (!CONFIG.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

const conn = new SQL(CONFIG.DATABASE_URL);

// Migrate the database
const db = createPgNewsDB(conn);

await db.init();

// Initialize user embedding service
const embeddingService = createUserEmbeddingService(db);

// Start the fetching service in a worker
const worker = new Worker("./src/fetching-service.ts");
worker.onmessage = (e) => {
  console.log(e.data);
};
worker.onerror = (e) => {
  console.error(e.message);
};

const app = createApp(db, embeddingService, addSource);

app.listen(3000);

console.log(
  `Server running on http://${app.server?.hostname}:${app.server?.port}`,
);

export type { App } from "./src/app";
