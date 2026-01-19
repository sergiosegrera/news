import { Database } from "bun:sqlite";
import * as sqliteVec from "sqlite-vec";
import { addSource } from "./src/service";
import { createSqliteNewsDB } from "./src/sqlite-db";

// Database.setCustomSQLite("/usr/local/opt/sqlite3/lib/libsqlite3.dylib");
// const feed = "https://news.ycombinator.com/rss"
Database.setCustomSQLite("/opt/homebrew/opt/sqlite/lib/libsqlite3.dylib");

const conn = new Database("news.db");
sqliteVec.load(conn);

// Migrate the database
const db = createSqliteNewsDB(conn);

await db.init();

// Start the fetching service in a worker
const worker = new Worker("./src/fetching-service.ts");
worker.onmessage = (e) => {
  console.log(e.data);
};
worker.onerror = (e) => {
  console.error(e.message);
};

const mapTime = (t: string) => {
  const now = Date.now();
  switch (t) {
    case "day":
      return new Date(now - 24 * 60 * 60 * 1000);
    case "week":
      return new Date(now - 7 * 24 * 60 * 60 * 1000);
    case "month":
      return new Date(now - 30 * 24 * 60 * 60 * 1000);
    case "year":
      return new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    default:
      return new Date();
  }
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "http://localhost:3001",
  "Access-Control-Allow-Methods": "GET, POST",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Credentials": "true",
  "Access-Control-Max-Age": "86400",
  "Content-Type": "application/json",
};

Bun.serve({
  port: 3000,
  routes: {
    "/api/status": {
      GET: async () => {
        return new Response(JSON.stringify({ status: "ok" }), {
          headers: CORS_HEADERS,
        });
      },
    },
    "/api/item": {
      GET: async (req) => {
        const url = new URL(req.url);

        const page = url.searchParams.get("page") || "0";
        const limit = url.searchParams.get("limit") || "30";
        const t = url.searchParams.get("t") || "day";

        const items = await db.getItems(
          parseInt(page, 10),
          parseInt(limit, 10),
          mapTime(t),
        );
        return new Response(JSON.stringify(items), {
          headers: CORS_HEADERS,
        });
      },
    },
    "/api/source": {
      GET: async () => {
        const sources = await db.getSources();
        return new Response(JSON.stringify(sources), {
          headers: CORS_HEADERS,
        });
      },
      POST: async (req) => {
        const body = (await req.json()) as { url: string };

        if (!body.url) {
          return new Response(JSON.stringify({ error: "URL is required" }), {
            headers: CORS_HEADERS,
            status: 400,
          });
        }

        const source = await addSource(db, body.url);

        return new Response(JSON.stringify(source), {
          headers: CORS_HEADERS,
        });
      },
    },
  },
});

console.log("Server running on port 3000");
