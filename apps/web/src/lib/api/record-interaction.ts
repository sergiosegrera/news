import { useMutation } from "@tanstack/react-query";
import { api } from "./client";

const recordClick = async (userId: string, itemId: string) => {
  const { data, error } = await api.api.interactions.click.post({
    userId,
    itemId,
  });

  if (error) {
    throw new Error("Failed to record interaction");
  }

  return data;
};

export const useRecordClick = () => {
  return useMutation({
    mutationFn: ({ userId, itemId }: { userId: string; itemId: string }) =>
      recordClick(userId, itemId),
  });
};
