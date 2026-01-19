import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { getBaseUrl } from "@/lib/config";

const Recommendation = z.object({
  id: z.string(),
  link: z.string(),
  title: z.string(),
  pub_date: z.string(),
  similarity: z.number().nullable(),
});

const getRecommendations = async (
  userId: string,
  limit: number = 30,
  days: number = 7,
) => {
  const url = new URL(`${getBaseUrl()}/api/recommendations`);

  url.searchParams.set("userId", userId);
  url.searchParams.set("limit", limit.toString());
  url.searchParams.set("days", days.toString());

  const response = await fetch(url);

  const data = await response.json();

  const recommendations = Recommendation.array().parse(data);

  return recommendations;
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
