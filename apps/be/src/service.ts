import type { NewsDB } from "./db";
import { embedItem } from "./embed";
import { parseFeedInfo, parseFeedItems } from "./rss-parsers";

// 1 hour
const FETCH_INTERVAL = 1000 * 60 * 60;

export const addSource = async (db: NewsDB, feed_url: string) => {
  console.log(`Adding source ${feed_url}`);
  const feedInfo = await parseFeedInfo(feed_url);

  const source_id = await db.addSource(feedInfo);
  console.log(`Added source ${feedInfo.title} (${source_id})`);

  // Run Feed
  await runFeed(db, source_id);
};

export const runFeed = async (db: NewsDB, source_id: string) => {
  console.log(`Running feed ${source_id}`);

  try {
    const source = await db.getSource(source_id);
    console.log(`Fetching feed ${source.feed_url} (${source.id})`);

    const feedItems = await parseFeedItems(source.feed_url);
    console.log(`Found ${feedItems.length} items`);

    // Filter out items with empty titles
    const validItems = feedItems.filter(
      (item) => item.title && item.title.trim().length > 0,
    );
    console.log(`${validItems.length} items have valid titles`);

    // Embed items, skipping any that fail
    const items = [];
    for (const item of validItems) {
      try {
        const embedded = await embedItem(item);
        items.push(embedded);
      } catch (err) {
        console.warn(`Failed to embed item "${item.title}": ${err}`);
      }
    }
    console.log(`Embedded ${items.length} items`);

    if (items.length > 0) {
      await db.addItems(source.id, items);
      console.log(`Added ${items.length} items`);
    } else {
      console.log("No items to add");
    }

    const next_run_date = new Date(Date.now() + FETCH_INTERVAL);

    await db.updateNextRunDate(source.id, next_run_date);
    console.log(
      `Created next run for ${source.id} at ${next_run_date.toLocaleString()}`,
    );
  } catch (error) {
    console.error(`Failed to run feed ${source_id}: ${error}`);
    // retry after 1 hour
    const next_run_date = new Date(Date.now() + FETCH_INTERVAL);

    await db.updateNextRunDate(source_id, next_run_date);
    console.log(
      `Created next run for ${source_id} at ${next_run_date.toLocaleString()}`,
    );
  }
};

export const runPending = async (db: NewsDB) => {
  const sources = await db.getPendingSources(new Date());
  console.log(`Found ${sources.length} pending sources`);

  await Promise.all(sources.map((source) => runFeed(db, source.id)));
};

// const search = async (
//   query: string,
// ): Promise<(Omit<Item, "embedding"> & { distance: number })[]> => {
//   const response = await ollama.embed({
//     model: "qwen3-embedding:0.6b",
//     input: query,
//     dimensions: 512,
//   });

//   const embedding = response.embeddings[0];
//   if (!embedding) {
//     throw new Error("Could not generate embedding for search query");
//   }

//   // We select the item details and the distance from the vector search
//   const stmt = conn.query<
//     {
//       id: string;
//       title: string;
//       link: string;
//       pub_date: Date;
//       distance: number;
//     },
//     [Float32Array]
//   >(
//     `select item.id, item.title, item.link, item.pub_date, distance
//       from item_vec
//       join item on item.id = item_vec.item_id
//       where embedding match ? and k = 10
//       order by distance`,
//   );

//   return stmt.all(new Float32Array(embedding));
// };
