import { SQL } from "bun";
import CONFIG from "./config";
import type { NewsDB } from "./db";
import log, { configure } from "./log";
import { createPgNewsDB } from "./pg-db";
import * as service from "./service";

// Configure Logfire for this worker context
configure({ serviceName: "fetching-service", environment: CONFIG.NODE_ENV });

declare var self: Worker;

export interface FetchingService {
  start(): Promise<void>;
}

const FETCH_INTERVAL = 5000;

const init = (conn: SQL) => {
  return createPgNewsDB(conn);
};

const start = async (db: NewsDB) => {
  await db.init();

  log.info("Fetching service started");

  while (true) {
    await service.runPending(db);
    await Bun.sleep(FETCH_INTERVAL);
  }
};

export const createFetchingService = (db_url: string): FetchingService => {
  const conn = new SQL(db_url);
  const db = init(conn);

  return {
    start: () => start(db),
  };
};

const db_url = process.env.DATABASE_URL;
if (!db_url) {
  throw new Error("DATABASE_URL is not set");
}

// Auto-start when run as a worker
const fetchingService = createFetchingService(db_url);

fetchingService.start();
