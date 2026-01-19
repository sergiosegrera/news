import ollama from "ollama";
import type { ParsedItem } from "./rss-parsers";
import type { Item } from "./types";

export const embed = async (text: string) => {
  const response = await ollama.embed({
    model: "qwen3-embedding:0.6b",
    input: text,
    dimensions: 512,
  });

  return new Float32Array(response.embeddings[0] as number[]);
};

export const embedItem = async (
  item: ParsedItem,
): Promise<Omit<Item, "id">> => {
  const embedding = await embed(item.title);

  return {
    title: item.title,
    link: item.link,
    pub_date: item.pub_date,
    embedding,
  };
};
