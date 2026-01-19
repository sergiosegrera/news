import { useMutation } from "@tanstack/react-query";
import { getBaseUrl } from "@/lib/config";

const recordClick = async (userId: string, itemId: string) => {
  const url = `${getBaseUrl()}/api/interactions/click`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      userId,
      itemId,
    }),
  });

  if (!response.ok) {
    throw new Error("Failed to record interaction");
  }

  return response.json();
};

export const useRecordClick = () => {
  return useMutation({
    mutationFn: ({ userId, itemId }: { userId: string; itemId: string }) =>
      recordClick(userId, itemId),
  });
};
