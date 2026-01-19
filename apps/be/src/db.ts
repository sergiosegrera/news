import type { Item, Source } from "./types";

export interface NewsDB {
  init(): Promise<void>;
  addItems(source_id: string, items: Omit<Item, "id">[]): Promise<void>;
  getItems(page: number, limit: number, from: Date, to?: Date): Promise<Item[]>;
  addSource(source: Omit<Source, "id" | "next_run_date">): Promise<string>;
  getSource(source_id: string): Promise<Source>;
  getSources(): Promise<Source[]>;
  getPendingSources(now: Date): Promise<Source[]>;
  updateNextRunDate(source_id: string, next_run_date: Date): Promise<void>;
}
