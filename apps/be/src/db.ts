import type { Item, Source, User } from "./types";

export interface NewsDB {
  init(): Promise<void>;
  addItems(source_id: string, items: Omit<Item, "id">[]): Promise<void>;
  getItems(page: number, limit: number, from: Date, to?: Date): Promise<Item[]>;
  addSource(source: Omit<Source, "id" | "next_run_date">): Promise<string>;
  getSource(source_id: string): Promise<Source>;
  getSources(): Promise<Source[]>;
  getPendingSources(now: Date): Promise<Source[]>;
  updateNextRunDate(source_id: string, next_run_date: Date): Promise<void>;
  // User embedding functions
  getOrCreateUser(user_id?: string): Promise<User>;
  updateUserEmbedding(user_id: string, new_embedding: Float32Array): Promise<void>;
  recordInteraction(user_id: string, item_id: string, timestamp?: Date): Promise<void>;
  getUserInteractionHistory(user_id: string): Promise<Array<{ item_id: string; embedding: Float32Array }>>;
  // Ranking functions
  getRankedItems(user_embedding: Float32Array, limit: number, from: Date, to?: Date): Promise<Array<{ id: string; title: string; link: string; pub_date: Date; similarity: number }>>;
  getRankedItemsWithEmbeddings(user_embedding: Float32Array, limit: number, from: Date, to?: Date): Promise<Array<{ id: string; title: string; link: string; pub_date: Date; similarity: number; embedding: Float32Array }>>;
  getItemEmbedding(item_id: string): Promise<Float32Array | null>;
}
