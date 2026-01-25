import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { api } from "./client";

const getRecommendations = async (
  userId: string,
  limit: number = 30,
  days: number = 7,
  offset: number = 0,
) => {
  const { data, error } = await api.api.recommendations.get({
    query: {
      userId,
      limit: limit.toString(),
      days: days.toString(),
      offset: offset.toString(),
    },
  });

  if (error) {
    throw new Error("Failed to fetch recommendations");
  }

  // Handle case where API returns error object
  if (data && "error" in data) {
    throw new Error(data.error);
  }

  return data as Array<{
    id: string;
    title: string;
    link: string;
    pub_date: Date;
    similarity: number;
  }>;
};

export const useRecommendations = (userId: string, enabled: boolean = true) => {
  return useQuery({
    queryKey: ["recommendations", userId],
    queryFn: () => getRecommendations(userId),
    enabled,
  });
};

export const useRecommendationsWithOptions = (
  userId: string,
  limit: number,
  days: number,
  enabled: boolean = true,
) => {
  return useQuery({
    queryKey: ["recommendations", userId, limit, days],
    queryFn: () => getRecommendations(userId, limit, days),
    enabled,
  });
};

export const useInfiniteRecommendations = (
  userId: string,
  limit: number = 10,
  days: number = 7,
  enabled: boolean = true,
) => {
  return useInfiniteQuery({
    queryKey: ["recommendations-infinite", userId, limit, days],
    queryFn: ({ pageParam = 0 }) => getRecommendations(userId, limit, days, pageParam),
    getNextPageParam: (lastPage, allPages) => {
      // If the last page has fewer items than the limit, we've reached the end
      if (lastPage.length < limit) {
        return undefined;
      }
      // Otherwise, return the offset for the next page
      return allPages.length * limit;
    },
    initialPageParam: 0,
    enabled,
  });
};
