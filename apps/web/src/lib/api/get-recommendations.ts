import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

const getRecommendations = async (
  userId: string,
  limit: number = 30,
  days: number = 7,
) => {
  const { data, error } = await api.api.recommendations.get({
    query: {
      userId,
      limit: limit.toString(),
      days: days.toString(),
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
