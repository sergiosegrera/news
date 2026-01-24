import { openai } from "@ai-sdk/openai";
import { embedMany } from "ai";
import ollama from "ollama";
import CONFIG from "./config";
import type { ParsedItem } from "./rss-parsers";
import type { Item } from "./types";

export const embed = async (text: string): Promise<Float32Array> => {
  if (!text || text.trim().length === 0) {
    throw new Error("Cannot embed empty text");
  }

  let embedding: number[];

  if (CONFIG.IS_DEVELOPMENT) {
    // Use Ollama in development
    const response = await ollama.embed({
      model: "qwen3-embedding:0.6b",
      input: text.trim(),
      dimensions: CONFIG.EMBEDDING_DIMENSIONS,
    });

    const ollamaEmbedding = response.embeddings[0];

    if (!ollamaEmbedding || ollamaEmbedding.length === 0) {
      throw new Error(
        "Failed to generate embedding - Ollama may not be running or model not loaded",
      );
    }

    embedding = ollamaEmbedding;
  } else {
    // Use OpenAI in production via AI SDK
    const { embeddings } = await embedMany({
      model: openai.embedding("text-embedding-3-small"),
      values: [text.trim()],
    });

    const openaiEmbedding = embeddings[0];

    if (!openaiEmbedding || openaiEmbedding.length === 0) {
      throw new Error("Failed to generate embedding from OpenAI");
    }

    embedding = openaiEmbedding;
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
