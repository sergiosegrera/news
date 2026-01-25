import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

const postSearch = async (query: string) => {
  if (!query || query.length < 3) {
    return [];
  }

  const { data, error } = await api.api.search.post({ query });

  if (error) {
    throw new Error("Failed to search");
  }

  return data;
};

export const usePostSearch = (query: string) => {
  return useQuery({
    queryKey: ["search", query],
    queryFn: () => postSearch(query),
    enabled: query.length >= 3,
  });
};
