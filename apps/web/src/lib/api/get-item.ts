import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

const getItem = async (time: "day" | "week" | "month" | "year") => {
  const { data, error } = await api.api.item.get({
    query: { t: time },
  });

  if (error) {
    throw new Error("Failed to fetch items");
  }

  return data;
};

export const useItem = (time: "day" | "week" | "month" | "year") => {
  return useQuery({
    queryKey: ["item", time],
    queryFn: () => getItem(time),
  });
};
