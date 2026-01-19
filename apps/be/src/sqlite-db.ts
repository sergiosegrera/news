import type Database from "bun:sqlite";
import type { NewsDB } from "./db";
import type { Item, Source, User } from "./types";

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

  // User table (single user for now, but designed to be extensible)
  db.run(`create table if not exists user (
        id text primary key,
        created_at datetime not null
    )`);

  // User vector storage (user embeddings)
  db.run(`create virtual table if not exists user_vec using vec0(
        user_id text,
        embedding float[512]
    )`);

  // User interaction history table
  db.run(`create table if not exists user_interaction (
        id text primary key,
        user_id text not null,
        item_id text not null,
        timestamp datetime not null,
        FOREIGN KEY (user_id) REFERENCES user(id),
        FOREIGN KEY (item_id) REFERENCES item(id)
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

// User management functions
const getOrCreateUser = (db: Database, user_id: string = "default"): User => {
  // Try to get existing user
  const getUserStmt = db.query<User, [string]>(
    `SELECT id, created_at FROM user WHERE id = ?`,
  );
  const existingUser = getUserStmt.get(user_id);

  if (existingUser) {
    // Get user embedding
    const getEmbeddingStmt = db.query<{ embedding: Float32Array }, [string]>(
      `SELECT embedding FROM user_vec WHERE user_id = ?`,
    );
    const embeddingResult = getEmbeddingStmt.get(user_id);

    return {
      ...existingUser,
      user_embedding: embeddingResult?.embedding || new Float32Array(512),
    };
  }

  // Create new user
  const insertUserStmt = db.prepare(
    `INSERT INTO user (id, created_at) VALUES (?, ?)`,
  );
  insertUserStmt.run(user_id, new Date().toISOString());

  // Initialize user embedding with zeros (will be updated based on interactions)
  const zeroEmbedding = new Float32Array(512);
  const insertVecStmt = db.prepare(
    `INSERT INTO user_vec (user_id, embedding) VALUES (?, ?)`,
  );
  insertVecStmt.run(user_id, zeroEmbedding);

  return {
    id: user_id,
    user_embedding: zeroEmbedding,
    created_at: new Date(),
  };
};

const updateUserEmbedding = (
  db: Database,
  user_id: string,
  new_embedding: Float32Array,
) => {
  const stmt = db.prepare(
    `UPDATE user_vec SET embedding = ? WHERE user_id = ?`,
  );
  stmt.run(new_embedding, user_id);
};

const recordInteraction = (
  db: Database,
  user_id: string,
  item_id: string,
  timestamp: Date = new Date(),
) => {
  const stmt = db.prepare(
    `INSERT INTO user_interaction (user_id, item_id, timestamp) VALUES (?, ?, ?)`,
  );
  stmt.run(user_id, item_id, timestamp.toISOString());
};

// Get user's interaction history with item embeddings
const getUserInteractionHistory = (
  db: Database,
  user_id: string,
): Array<{ item_id: string; embedding: Float32Array }> => {
  const stmt = db.query<
    { item_id: string; embedding: Float32Array },
    [string]
  >(
    `SELECT ui.item_id, iv.embedding
     FROM user_interaction ui
     JOIN item_vec iv ON ui.item_id = iv.item_id
     WHERE ui.user_id = ?
     ORDER BY ui.timestamp DESC
     LIMIT 50`,
  );
  return stmt.all(user_id);
};

// Get ranked items based on user similarity
const getRankedItems = (
  db: Database,
  user_embedding: Float32Array,
  limit: number = 30,
  from: Date,
  to?: Date,
): Array<{ id: string; title: string; link: string; pub_date: Date; similarity: number }> => {
  const fromStr = from.toISOString();
  const toStr = to ? to.toISOString() : null;

  let query: string;
  let params: any[];

  if (toStr) {
    query = `
      SELECT i.id, i.title, i.link, i.pub_date,
             vec_distance_cosine(iv.embedding, ?) as similarity
      FROM item i
      JOIN item_vec iv ON i.id = iv.item_id
      WHERE i.pub_date >= ? AND i.pub_date <= ?
      ORDER BY similarity ASC
      LIMIT ?
    `;
    params = [user_embedding, fromStr, toStr, limit];
  } else {
    query = `
      SELECT i.id, i.title, i.link, i.pub_date,
             vec_distance_cosine(iv.embedding, ?) as similarity
      FROM item i
      JOIN item_vec iv ON i.id = iv.item_id
      WHERE i.pub_date >= ?
      ORDER BY similarity ASC
      LIMIT ?
    `;
    params = [user_embedding, fromStr, limit];
  }

  const stmt = db.query<
    { id: string; title: string; link: string; pub_date: Date; similarity: number },
    any[]
  >(query);

  return stmt.all(...params);
};

// Get item embedding by ID
const getItemEmbedding = (db: Database, item_id: string): Float32Array | null => {
  const stmt = db.query<{ embedding: Float32Array }, [string]>(
    `SELECT embedding FROM item_vec WHERE item_id = ?`,
  );
  const result = stmt.get(item_id);
  return result?.embedding || null;
};

// Get ranked items based on user similarity (includes embeddings for calculations)
const getRankedItemsWithEmbeddings = (
  db: Database,
  user_embedding: Float32Array,
  limit: number = 30,
  from: Date,
  to?: Date,
): Array<{ id: string; title: string; link: string; pub_date: Date; similarity: number; embedding: Float32Array }> => {
  const fromStr = from.toISOString();
  const toStr = to ? to.toISOString() : null;

  let query: string;
  let params: any[];

  if (toStr) {
    query = `
      SELECT i.id, i.title, i.link, i.pub_date, iv.embedding,
             vec_distance_cosine(iv.embedding, ?) as similarity
      FROM item i
      JOIN item_vec iv ON i.id = iv.item_id
      WHERE i.pub_date >= ? AND i.pub_date <= ?
      ORDER BY similarity ASC
      LIMIT ?
    `;
    params = [user_embedding, fromStr, toStr, limit];
  } else {
    query = `
      SELECT i.id, i.title, i.link, i.pub_date, iv.embedding,
             vec_distance_cosine(iv.embedding, ?) as similarity
      FROM item i
      JOIN item_vec iv ON i.id = iv.item_id
      WHERE i.pub_date >= ?
      ORDER BY similarity ASC
      LIMIT ?
    `;
    params = [user_embedding, fromStr, limit];
  }

  const stmt = db.query<
    { id: string; title: string; link: string; pub_date: Date; similarity: number; embedding: Float32Array },
    any[]
  >(query);

  return stmt.all(...params);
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
  getOrCreateUser: async (user_id?: string) => getOrCreateUser(db, user_id),
  updateUserEmbedding: async (user_id: string, new_embedding: Float32Array) =>
    updateUserEmbedding(db, user_id, new_embedding),
  recordInteraction: async (user_id: string, item_id: string, timestamp?: Date) =>
    recordInteraction(db, user_id, item_id, timestamp),
  getUserInteractionHistory: async (user_id: string) =>
    getUserInteractionHistory(db, user_id),
  getRankedItems: async (user_embedding: Float32Array, limit: number, from: Date, to?: Date) =>
    getRankedItems(db, user_embedding, limit, from, to),
  getRankedItemsWithEmbeddings: async (user_embedding: Float32Array, limit: number, from: Date, to?: Date) =>
    getRankedItemsWithEmbeddings(db, user_embedding, limit, from, to),
  getItemEmbedding: async (item_id: string) => getItemEmbedding(db, item_id),
});
