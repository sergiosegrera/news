const CONFIG = {
  NODE_ENV: Bun.env.NODE_ENV || "development",
  IS_DEVELOPMENT: (Bun.env.NODE_ENV || "development") === "development",
  OPENAI_API_KEY: Bun.env.OPENAI_API_KEY,
  EMBEDDING_DIMENSIONS:
    (Bun.env.NODE_ENV || "development") === "development" ? 512 : 1536,
  DATABASE_URL: Bun.env.DATABASE_URL,
} as const;

export default CONFIG;
