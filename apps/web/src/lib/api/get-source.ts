import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

const getSource = async () => {
  const { data, error } = await api.api.source.get();

  if (error) {
    throw new Error("Failed to fetch sources");
  }

  if (!data || !Array.isArray(data)) {
    console.error("Unexpected response:", data);
    throw new Error("Invalid response format");
  }

  return data;
};

export const useSource = () => {
  return useQuery({
    queryKey: ["source"],
    queryFn: () => getSource(),
  });
};
