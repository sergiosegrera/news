import CONFIG from "./config";
import type { NewsDB } from "./db";

/**
 * User Embedding Service
 *
 * This service manages user embeddings and updates them based on interactions.
 * The user embedding starts as a zero vector and gets updated based on the
 * embeddings of items the user interacts with.
 *
 * Algorithm:
 * 1. Start with zero vector (or existing user embedding)
 * 2. When user clicks an item, add the item's embedding to the user embedding
 * 3. Apply exponential decay to normalize and prevent unbounded growth
 * 4. The updated user embedding represents the user's evolving interests
 */

export interface UserEmbeddingService {
  handleUserClick(userId: string, itemId: string): Promise<void>;
  refreshUserEmbedding(userId: string): Promise<void>;
  getUserStats(userId: string): Promise<{
    interactionCount: number;
    avgEmbeddingMagnitude: number;
    hasInteractions: boolean;
  }>;
  getRankedItems(
    userId: string,
    limit?: number,
    days?: number,
    offset?: number,
  ): Promise<
    Array<{
      id: string;
      title: string;
      link: string;
      pub_date: Date;
      similarity: number;
      source_id: string;
    }>
  >;
  cosineDistance(userEmbedding: number[], itemEmbedding: number[]): number;
}

/**
 * Update user embedding algorithm
 * - Applies exponential decay to existing embedding
 * - Adds new item embedding scaled by learning rate
 */
const updateEmbedding = (
  currentEmbedding: number[],
  itemEmbedding: number[],
  learningRate: number,
  decayFactor: number,
): number[] => {
  for (let i = 0; i < CONFIG.EMBEDDING_DIMENSIONS; i++) {
    // Apply decay to existing interests
    const decayed = currentEmbedding[i]! * decayFactor;

    // Add new interest scaled by learning rate
    const added = itemEmbedding[i]! * learningRate;

    currentEmbedding[i] = decayed + added;
  }

  return currentEmbedding;
};

/**
 * Get similarity between user embedding and item embedding using cosine distance
 * Returns value between 0 (identical) and 2 (opposite), with 1 being orthogonal
 */
const cosineDistance = (
  userEmbedding: number[],
  itemEmbedding: number[],
): number => {
  let dotProduct = 0;
  let userMagnitude = 0;
  let itemMagnitude = 0;

  for (let i = 0; i < CONFIG.EMBEDDING_DIMENSIONS; i++) {
    dotProduct += userEmbedding[i]! * itemEmbedding[i]!;
    userMagnitude += userEmbedding[i]! * userEmbedding[i]!;
    itemMagnitude += itemEmbedding[i]! * itemEmbedding[i]!;
  }

  if (userMagnitude === 0 || itemMagnitude === 0) {
    return 1; // Orthogonal
  }

  const cosine =
    dotProduct / (Math.sqrt(userMagnitude) * Math.sqrt(itemMagnitude));
  // Normalize to [0, 2] range
  return 1 - cosine;
};

/**
 * Handle a user click on an item
 * Updates the user embedding based on the item's content
 */
const handleUserClick = async (
  db: NewsDB,
  userId: string,
  itemId: string,
  learningRate: number,
  decayFactor: number,
): Promise<void> => {
  // Get or create user
  const user = await db.getOrCreateUser(userId);

  // Get item embedding directly from database
  const itemEmbedding = await db.getItemEmbedding(itemId);

  if (!itemEmbedding) {
    throw new Error(`Item ${itemId} has no embedding`);
  }

  // Update user embedding: apply decay and add item embedding
  const updatedEmbedding = updateEmbedding(
    user.user_embedding,
    itemEmbedding,
    learningRate,
    decayFactor,
  );

  // Record the interaction
  await db.recordInteraction(userId, itemId);

  // Update the user embedding in database
  await db.updateUserEmbedding(userId, updatedEmbedding);
};

/**
 * Refresh user embedding based on all interaction history
 * This recalculates the user embedding from scratch using all past interactions
 */
const refreshUserEmbedding = async (
  db: NewsDB,
  userId: string,
): Promise<void> => {
  // Ensure user exists
  await db.getOrCreateUser(userId);
  const history = await db.getUserInteractionHistory(userId);

  if (history.length === 0) {
    // No interactions, keep current embedding
    return;
  }

  // Start with zero vector
  const newEmbedding = new Array(CONFIG.EMBEDDING_DIMENSIONS).fill(0);

  // Average all item embeddings from interaction history
  for (const { embedding } of history) {
    for (let i = 0; i < CONFIG.EMBEDDING_DIMENSIONS; i++) {
      newEmbedding[i] += embedding[i];
    }
  }

  // Normalize
  for (let i = 0; i < CONFIG.EMBEDDING_DIMENSIONS; i++) {
    newEmbedding[i] = newEmbedding[i] / history.length;
  }

  await db.updateUserEmbedding(userId, newEmbedding);
};

/**
 * Get user profile statistics
 */
const getUserStats = async (
  db: NewsDB,
  userId: string,
): Promise<{
  interactionCount: number;
  avgEmbeddingMagnitude: number;
  hasInteractions: boolean;
}> => {
  const history = await db.getUserInteractionHistory(userId);

  if (history.length === 0) {
    return {
      interactionCount: 0,
      avgEmbeddingMagnitude: 0,
      hasInteractions: false,
    };
  }

  let totalMagnitude = 0;
  for (const { embedding } of history) {
    let mag = 0;
    for (let i = 0; i < CONFIG.EMBEDDING_DIMENSIONS; i++) {
      mag += embedding[i]! * embedding[i]!;
    }
    totalMagnitude += Math.sqrt(mag);
  }

  return {
    interactionCount: history.length,
    avgEmbeddingMagnitude: totalMagnitude / history.length,
    hasInteractions: true,
  };
};

/**
 * Get items ranked by similarity to user (without needing full item info from DB)
 */
const getRankedItems = async (
  db: NewsDB,
  userId: string,
  limit: number = 30,
  days: number = 7,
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
  const user = await db.getOrCreateUser(userId);
  const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  return await db.getRankedItems(
    user.user_embedding,
    limit,
    from,
    undefined,
    offset,
  );
};

export const createUserEmbeddingService = (
  db: NewsDB,
  learningRate: number = 0.1,
  decayFactor: number = 0.99,
): UserEmbeddingService => ({
  handleUserClick: (userId: string, itemId: string) =>
    handleUserClick(db, userId, itemId, learningRate, decayFactor),
  refreshUserEmbedding: (userId: string) => refreshUserEmbedding(db, userId),
  getUserStats: (userId: string) => getUserStats(db, userId),
  getRankedItems: (
    userId: string,
    limit?: number,
    days?: number,
    offset?: number,
  ) => getRankedItems(db, userId, limit, days, offset),
  cosineDistance: (userEmbedding: number[], itemEmbedding: number[]) =>
    cosineDistance(userEmbedding, itemEmbedding),
});
