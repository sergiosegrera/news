import type { SQL } from "bun";
import * as pgvector from "pgvector";
import CONFIG from "./config";
import type { NewsDB } from "./db";
import type { Item, Source, User } from "./types";

const init = async (sql: SQL) => {
  await sql`create extension if not exists vector`;

  await sql`
    create table if not exists source (
      source_id text primary key,
      title text not null,
      favicon_url text,
      description text,
      link text,
      feed_url text not null unique,
      next_run_date timestamptz
    )
  `;

  await sql.unsafe(`
    create table if not exists item (
      item_id text primary key,
      title text not null,
      link text not null unique,
      pub_date timestamptz not null,
      source_id text not null references source(source_id),
      embedding vector(${CONFIG.EMBEDDING_DIMENSIONS})
    )
  `);

  await sql`
    create index if not exists item_embedding_idx
    on item using ivfflat (embedding vector_cosine_ops)
    with (lists = 100)
  `;

  await sql.unsafe(`
    create table if not exists "user" (
      user_id text primary key,
      created_at timestamptz not null,
      embedding vector(${CONFIG.EMBEDDING_DIMENSIONS})
    )
  `);

  await sql`
    create table if not exists user_interaction (
      user_interaction_id text primary key default gen_random_uuid(),
      user_id text not null references "user"(user_id),
      item_id text not null references item(item_id),
      timestamp timestamptz not null
    )
  `;
};

const addItems = async (
  sql: SQL,
  source_id: string,
  items: Omit<Item, "id">[],
) => {
  for (const item of items) {
    const item_id = crypto.randomUUID();
    const embedding = pgvector.toSql(Array.from(item.embedding));

    await sql`
      insert into item (item_id, title, link, pub_date, source_id, embedding)
      values (${item_id}, ${item.title}, ${item.link}, ${item.pub_date}, ${source_id}, ${embedding})
      on conflict (link) do nothing
    `;
  }
};

const getItems = async (
  sql: SQL,
  page: number,
  limit: number,
  from: Date,
  to?: Date,
): Promise<Omit<Item, "embedding">[]> => {
  const offset = page * limit;

  if (to) {
    return await sql<Omit<Item, "embedding">[]>`
      select item_id as id, title, link, pub_date
      from item
      where pub_date >= ${from} and pub_date <= ${to}
      order by pub_date desc
      limit ${limit} offset ${offset}
    `;
  }

  return await sql<Omit<Item, "embedding">[]>`
    select item_id as id, title, link, pub_date
    from item
    where pub_date >= ${from}
    order by pub_date desc
    limit ${limit} offset ${offset}
  `;
};

const addSource = async (
  sql: SQL,
  source: Omit<Source, "id" | "next_run_date">,
): Promise<string> => {
  const source_id = crypto.randomUUID();

  await sql`
    insert into source (source_id, title, favicon_url, description, link, feed_url)
    values (${source_id}, ${source.title}, ${source.favicon_url ?? null}, ${source.description ?? null}, ${source.link}, ${source.feed_url})
  `;

  return source_id;
};

const getSource = async (sql: SQL, source_id: string): Promise<Source> => {
  const [source] = await sql`
    select source_id as id, title, favicon_url, description, link, feed_url, next_run_date
    from source
    where source_id = ${source_id}
  `;

  if (!source) {
    throw new Error(`Source ${source_id} not found`);
  }

  return source as Source;
};

const getSources = async (sql: SQL): Promise<Source[]> => {
  return await sql`
    select source_id as id, title, favicon_url, description, link, feed_url, next_run_date
    from source
  `;
};

const getPendingSources = async (sql: SQL, now: Date): Promise<Source[]> => {
  return await sql`
    select source_id as id, title, favicon_url, description, link, feed_url, next_run_date
    from source
    where next_run_date <= ${now}
  `;
};

const updateNextRunDate = async (
  sql: SQL,
  source_id: string,
  next_run_date: Date,
) => {
  await sql`
    update source
    set next_run_date = ${next_run_date}
    where source_id = ${source_id}
  `;
};

const getOrCreateUser = async (
  sql: SQL,
  user_id: string = "default",
): Promise<User> => {
  const [existingUser] = await sql`
    select user_id, created_at, embedding
    from "user"
    where user_id = ${user_id}
  `;

  if (existingUser) {
    return {
      id: existingUser.user_id,
      created_at: existingUser.created_at,
      user_embedding: existingUser.embedding
        ? pgvector.fromSql(existingUser.embedding)
        : new Array(CONFIG.EMBEDDING_DIMENSIONS).fill(0),
    };
  }

  const zeroEmbedding = new Array(CONFIG.EMBEDDING_DIMENSIONS).fill(0);
  const embedding = pgvector.toSql(zeroEmbedding);

  await sql`
    insert into "user" (user_id, created_at, embedding)
    values (${user_id}, ${new Date()}, ${embedding})
  `;

  return {
    id: user_id,
    user_embedding: zeroEmbedding,
    created_at: new Date(),
  };
};

const updateUserEmbedding = async (
  sql: SQL,
  user_id: string,
  new_embedding: number[],
) => {
  const embedding = pgvector.toSql(new_embedding);

  await sql`
    update "user"
    set embedding = ${embedding}
    where user_id = ${user_id}
  `;
};

const recordInteraction = async (
  sql: SQL,
  user_id: string,
  item_id: string,
  timestamp: Date = new Date(),
) => {
  await sql`
    insert into user_interaction (user_id, item_id, timestamp)
    values (${user_id}, ${item_id}, ${timestamp})
  `;
};

const getUserInteractionHistory = async (
  sql: SQL,
  user_id: string,
): Promise<Array<{ item_id: string; embedding: number[] }>> => {
  const rows = await sql`
    select ui.item_id, i.embedding
    from user_interaction ui
    join item i on ui.item_id = i.item_id
    where ui.user_id = ${user_id}
    order by ui.timestamp desc
    limit 50
  `;

  return rows.map((row: any) => ({
    item_id: row.item_id,
    embedding: pgvector.fromSql(row.embedding),
  }));
};

const getRankedItems = async (
  sql: SQL,
  user_embedding: number[],
  limit: number = 30,
  from: Date,
  to?: Date,
  offset: number = 0,
): Promise<
  Array<{
    id: string;
    title: string;
    link: string;
    pub_date: Date;
    similarity: number;
    source_id: string;
  }>
> => {
  // Validate embedding has correct dimensions
  if (
    !user_embedding ||
    user_embedding.length !== CONFIG.EMBEDDING_DIMENSIONS
  ) {
    console.warn(
      `Invalid user embedding length: ${user_embedding?.length ?? 0}, using zero vector`,
    );
    user_embedding = new Array(CONFIG.EMBEDDING_DIMENSIONS).fill(0);
  }
  const embedding = pgvector.toSql(user_embedding);

  if (to) {
    return await sql`
      select item_id as id, title, link, pub_date, source_id,
             1 - (embedding <=> ${embedding}) as similarity
      from item
      where pub_date >= ${from} and pub_date <= ${to}
      order by embedding <=> ${embedding}
      limit ${limit}
      offset ${offset}
    `;
  }

  return await sql`
    select item_id as id, title, link, pub_date, source_id,
           1 - (embedding <=> ${embedding}) as similarity
    from item
    where pub_date >= ${from}
    order by embedding <=> ${embedding}
    limit ${limit}
    offset ${offset}
  `;
};

const getItemEmbedding = async (
  sql: SQL,
  item_id: string,
): Promise<number[] | null> => {
  const [result] = await sql`
    select embedding
    from item
    where item_id = ${item_id}
  `;

  if (!result?.embedding) {
    return null;
  }

  return pgvector.fromSql(result.embedding);
};

const getRankedItemsWithEmbeddings = async (
  sql: SQL,
  user_embedding: number[],
  limit: number = 30,
  from: Date,
  to?: Date,
): Promise<
  Array<{
    id: string;
    title: string;
    link: string;
    pub_date: Date;
    similarity: number;
    embedding: number[];
  }>
> => {
  const embedding = pgvector.toSql(user_embedding);

  let rows: Array<{
    item_id: string;
    title: string;
    link: string;
    pub_date: Date;
    similarity: number;
    embedding: number[];
  }>;

  if (to) {
    rows = await sql`
      select item_id as id, title, link, pub_date, embedding,
             1 - (embedding <=> ${embedding}) as similarity
      from item
      where pub_date >= ${from} and pub_date <= ${to}
      order by embedding <=> ${embedding}
      limit ${limit}
    `;
  } else {
    rows = await sql`
      select item_id as id, title, link, pub_date, embedding,
             1 - (embedding <=> ${embedding}) as similarity
      from item
      where pub_date >= ${from}
      order by embedding <=> ${embedding}
      limit ${limit}
    `;
  }

  return rows.map((row) => ({
    id: row.item_id,
    title: row.title,
    link: row.link,
    pub_date: row.pub_date,
    similarity: row.similarity,
    embedding: pgvector.fromSql(row.embedding),
  }));
};

const SEARCH_TOLERANCE = 0.2;

const searchItems = async (
  sql: SQL,
  search_embedding: number[],
): Promise<Omit<Item, "embedding">[]> => {
  const embedding = pgvector.toSql(search_embedding);

  const rows = await sql`
    select item_id as id, title, link, pub_date
    from item
    where 1 - (embedding <=> ${embedding}) > ${SEARCH_TOLERANCE}
    order by embedding <=> ${embedding}
    limit 10
  `;

  return rows;
};

export const createPgNewsDB = (sql: SQL): NewsDB => ({
  init: () => init(sql),
  addItems: (source_id, items) => addItems(sql, source_id, items),
  getItems: (page, limit, from, to) => getItems(sql, page, limit, from, to),
  addSource: (source) => addSource(sql, source),
  getSource: (source_id) => getSource(sql, source_id),
  getSources: () => getSources(sql),
  getPendingSources: (now) => getPendingSources(sql, now),
  updateNextRunDate: (source_id, next_run_date) =>
    updateNextRunDate(sql, source_id, next_run_date),
  getOrCreateUser: (user_id) => getOrCreateUser(sql, user_id),
  updateUserEmbedding: (user_id, new_embedding) =>
    updateUserEmbedding(sql, user_id, new_embedding),
  recordInteraction: (user_id, item_id, timestamp) =>
    recordInteraction(sql, user_id, item_id, timestamp),
  getUserInteractionHistory: (user_id) =>
    getUserInteractionHistory(sql, user_id),
  getRankedItems: (user_embedding, limit, from, to, offset) =>
    getRankedItems(sql, user_embedding, limit, from, to, offset),
  getRankedItemsWithEmbeddings: (user_embedding, limit, from, to) =>
    getRankedItemsWithEmbeddings(sql, user_embedding, limit, from, to),
  getItemEmbedding: (item_id) => getItemEmbedding(sql, item_id),
  searchItems: (search_embedding) => searchItems(sql, search_embedding),
});
