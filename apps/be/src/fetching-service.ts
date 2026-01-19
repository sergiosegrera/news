import { Database } from "bun:sqlite";
import * as sqliteVec from "sqlite-vec";
import * as service from "./service";
import { createSqliteNewsDB } from "./sqlite-db";

declare var self: Worker;

export interface FetchingService {
  start(): Promise<void>;
}

const FETCH_INTERVAL = 5000;

const init = (conn: Database) => {
  sqliteVec.load(conn);
  return createSqliteNewsDB(conn);
};

const start = async (db: ReturnType<typeof createSqliteNewsDB>) => {
  await db.init();

  postMessage("started");

  while (true) {
    postMessage("running");
    await service.runPending(db);
    await Bun.sleep(FETCH_INTERVAL);
  }
};

export const createFetchingService = (
  dbPath: string = "news.db",
): FetchingService => {
  const conn = new Database(dbPath);
  const db = init(conn);

  return {
    start: () => start(db),
  };
};

// Auto-start when run as a worker
const fetchingService = createFetchingService();
fetchingService.start();
