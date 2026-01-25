import { openai } from "@ai-sdk/openai";
import { cors } from "@elysiajs/cors";
import { opentelemetry } from "@elysiajs/opentelemetry";
import { streamText } from "ai";
import { Elysia, t } from "elysia";
import z from "zod";
import type { NewsDB } from "./db";
import { generateEmbedding } from "./embed";
import logfire from "./log";
import type { UserEmbeddingService } from "./user-embedding-service";

const mapTime = (time: string) => {
  const now = Date.now();
  switch (time) {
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

export const createApp = (
  db: NewsDB,
  embeddingService: UserEmbeddingService,
  addSource: (db: NewsDB, feedUrl: string) => Promise<void>,
) => {
  return new Elysia()
    .use(
      cors({
        origin: true,
        methods: ["GET", "POST", "OPTIONS"],
        allowedHeaders: true,
        credentials: true,
        maxAge: 86400,
      }),
    )
    .use(
      opentelemetry({
        serviceName: "news-be",
      }),
    )
    .get("/api/status", () => ({ status: "ok" }))
    .get("/api/item", async ({ query }) => {
      const page = parseInt(query.page || "0", 10);
      const limit = parseInt(query.limit || "30", 10);
      const time = query.t || "day";

      const items = await db.getItems(page, limit, mapTime(time));
      return [...items];
    })
    .get("/api/source", async () => {
      const sources = await db.getSources();
      return [...sources];
    })
    .post(
      "/api/source",
      async ({ body, set }) => {
        if (!body.url) {
          set.status = 400;
          return { error: "URL is required" };
        }

        await addSource(db, body.url);
        return { success: true };
      },
      {
        body: t.Object({
          url: t.String(),
        }),
      },
    )
    .get("/api/recommendations", async ({ query, set }) => {
      const userId = query.userId || "anonymous";
      const limit = parseInt(query.limit || "10", 10);
      const days = parseInt(query.days || "7", 10);
      const offset = parseInt(query.offset || "0", 10);

      try {
        const items = await embeddingService.getRankedItems(
          userId,
          limit,
          days,
          offset,
        );
        return [...items];
      } catch (err) {
        set.status = 500;
        return { error: (err as Error).message };
      }
    })
    .post(
      "/api/interactions/click",
      async ({ body, set }) => {
        if (!body.itemId) {
          set.status = 400;
          return { error: "itemId is required" };
        }

        try {
          const userId = body.userId || "anonymous";
          await embeddingService.handleUserClick(userId, body.itemId);
          return { success: true };
        } catch (err) {
          console.error(err);
          set.status = 500;
          return { error: (err as Error).message };
        }
      },
      {
        body: t.Object({
          userId: t.Optional(t.String()),
          itemId: t.String(),
        }),
      },
    )
    .post(
      "/api/search",
      async ({ body }) => {
        const { query } = body;

        const embedding = await generateEmbedding(query);

        const items = await db.searchItems(embedding);

        logfire.log("search", {
          query,
          items,
        });

        return [...items];
      },
      {
        body: t.Object({
          query: t.String(),
        }),
      },
    );
};

export type App = ReturnType<typeof createApp>;
