import ollama from "ollama";
import type { ParsedItem } from "./rss-parsers";
import type { Item } from "./types";

export const embed = async (text: string): Promise<Float32Array> => {
  if (!text || text.trim().length === 0) {
    throw new Error("Cannot embed empty text");
  }

  const response = await ollama.embed({
    model: "qwen3-embedding:0.6b",
    input: text.trim(),
    dimensions: 512,
  });

  const embedding = response.embeddings[0];

  if (!embedding || embedding.length === 0) {
    throw new Error(
      "Failed to generate embedding - Ollama may not be running or model not loaded",
    );
  }

  // Check for NaN values
  const floatArray = new Float32Array(embedding);
  for (let i = 0; i < floatArray.length; i++) {
    if (Number.isNaN(floatArray[i])) {
      throw new Error("Embedding contains NaN values");
    }
  }

  return floatArray;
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
