import { openai } from "@ai-sdk/openai";
import { embed } from "ai";
import ollama from "ollama";
import CONFIG from "./config";
import type { ParsedItem } from "./rss-parsers";
import type { Item } from "./types";

export const generateEmbedding = async (text: string): Promise<number[]> => {
  if (!text || text.trim().length === 0) {
    throw new Error("Cannot embed empty text");
  }

  let result_embedding: number[];

  if (CONFIG.IS_DEVELOPMENT) {
    // Use Ollama in development
    const response = await ollama.embed({
      model: "qwen3-embedding:0.6b",
      input: text.trim(),
      dimensions: CONFIG.EMBEDDING_DIMENSIONS,
    });

    const embedding = response.embeddings[0];

    if (!embedding || embedding.length === 0) {
      throw new Error(
        "Failed to generate embedding - Ollama may not be running or model not loaded",
      );
    }

    result_embedding = embedding;
  } else {
    // Use OpenAI in production via AI SDK
    const { embedding } = await embed({
      model: openai.embedding("text-embedding-3-small"),
      value: text.trim(),
      experimental_telemetry: {
        isEnabled: true,
      },
    });

    if (!embedding || embedding.length === 0) {
      throw new Error("Failed to generate embedding from OpenAI");
    }

    result_embedding = embedding;
  }

  // Check for NaN values
  return result_embedding;
};

export const embedItem = async (
  item: ParsedItem,
): Promise<Omit<Item, "id">> => {
  const embedding = await generateEmbedding(item.title);

  return {
    title: item.title,
    link: item.link,
    pub_date: item.pub_date,
    embedding,
  };
};
