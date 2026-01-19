import { Database } from "bun:sqlite";
import * as sqliteVec from "sqlite-vec";
import * as service from "./service";
import { createSqliteNewsDB } from "./sqlite-db";

declare var self: Worker;

const conn = new Database("news.db");
sqliteVec.load(conn);

const db = createSqliteNewsDB(conn);
await db.init();

postMessage("started");

const FETCH_INTERVAL = 5000;

while (true) {
  postMessage("running");
  await service.runPending(db);
  await Bun.sleep(FETCH_INTERVAL);
}
