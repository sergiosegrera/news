import type Database from "bun:sqlite";
import type { NewsDB } from "./db";
import type { Item, Source } from "./types";

const init = (db: Database) => {
  db.run(`create table if not exists source (
        id text primary key,
        title text not null,
        favicon_url text,
        description text,
        link text,
        feed_url text not null unique,
        next_run_date datetime
    )`);
  db.run(`create table if not exists item (
        id text primary key,
        title text not null,
        link text not null unique,
        pub_date datetime not null,
        source_id text not null,
        FOREIGN KEY (source_id) REFERENCES source(id)
    )`);
  db.run(`create virtual table if not exists item_vec using vec0(
        item_id text,
        embedding float[512]
    )`);
};

const addItems = (
  db: Database,
  source_id: string,
  items: Omit<Item, "id">[],
) => {
  const stmt = db.prepare(
    `insert or ignore into item (id, title, link, pub_date, source_id) values (?, ?, ?, ?, ?)`,
  );
  const vecStmt = db.prepare(
    `insert into item_vec (item_id, embedding) values (?, ?)`,
  );
  for (const item of items) {
    const id = crypto.randomUUID();

    const stmtResult = stmt.run(
      id,
      item.title,
      item.link,
      item.pub_date.toISOString(),
      source_id,
    );
    // If there is a link unique constraint violation, skip the item
    if (stmtResult.changes === 0) {
      continue;
    }
    vecStmt.run(id, item.embedding);
  }
};

const getItems = (
  db: Database,
  page: number,
  limit: number,
  from: Date,
  to?: Date,
): Item[] => {
  if (to) {
    const stmt = db.query<Item, [string, string, number, number]>(
      `SELECT id, title, link, pub_date FROM item 
			 WHERE pub_date >= ? AND pub_date <= ? 
			 ORDER BY pub_date DESC
			 LIMIT ? OFFSET ?`,
    );
    return stmt.all(from.toISOString(), to.toISOString(), limit, page * limit);
  }
  const stmt = db.query<Item, [string, number, number]>(
    `SELECT id, title, link, pub_date FROM item 
		 WHERE pub_date >= ? 
		 ORDER BY pub_date DESC
		 LIMIT ? OFFSET ?`,
  );
  return stmt.all(from.toISOString(), limit, page * limit);
};

const addSource = (db: Database, source: Omit<Source, "id">) => {
  const id = crypto.randomUUID();
  const stmt = db.prepare(
    `INSERT INTO source (id, title, favicon_url, description, link, feed_url) 
		 VALUES (?, ?, ?, ?, ?, ?)`,
  );
  stmt.run(
    id,
    source.title,
    source.favicon_url ?? null,
    source.description ?? null,
    source.link,
    source.feed_url,
  );

  return id;
};

const getSource = (db: Database, source_id: string): Source => {
  const stmt = db.query<Source, [string]>(
    `SELECT id, title, favicon_url, description, link, feed_url, next_run_date FROM source WHERE id = ?`,
  );
  const source = stmt.get(source_id);
  if (!source) {
    throw new Error(`Source ${source_id} not found`);
  }
  return source;
};

const getSources = (db: Database): Source[] => {
  const stmt = db.query<Source, []>(
    `SELECT id, title, favicon_url, description, link, feed_url, next_run_date FROM source`,
  );
  return stmt.all();
};

const getPendingSources = (db: Database, now: Date) => {
  const stmt = db.query<Source, [string]>(`
    SELECT id, title, favicon_url, description, link, feed_url, next_run_date 
    FROM source 
    WHERE next_run_date <= ?
  `);
  const sources = stmt.all(now.toISOString());
  return sources.map((source) => ({
    ...source,
    next_run_date: new Date(source.next_run_date),
  }));
};

const updateNextRunDate = (
  db: Database,
  source_id: string,
  next_run_date: Date,
) => {
  const stmt = db.prepare(`UPDATE source SET next_run_date = ? WHERE id = ?`);
  stmt.run(next_run_date.toISOString(), source_id);
};

export const createSqliteNewsDB: (db: Database) => NewsDB = (db: Database) => ({
  init: async () => init(db),
  addItems: async (source_id: string, items: Omit<Item, "id">[]) =>
    addItems(db, source_id, items),
  getItems: async (page: number, limit: number, from: Date, to?: Date) =>
    getItems(db, page, limit, from, to),
  addSource: async (source: Omit<Source, "id">) => addSource(db, source),
  getSource: async (source_id: string) => getSource(db, source_id),
  getSources: async () => getSources(db),
  getPendingSources: async (now: Date) => getPendingSources(db, now),
  updateNextRunDate: async (source_id: string, next_run_date: Date) =>
    updateNextRunDate(db, source_id, next_run_date),
});
