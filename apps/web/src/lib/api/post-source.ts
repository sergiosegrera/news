import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getBaseUrl } from "@/lib/config";

const postSource = async (url: string) => {
  const baseUrl = `${getBaseUrl()}/api/source`;

  const response = await fetch(baseUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Failed to add source");
  }

  return response.json();
};

export const usePostSource = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: postSource,
    onSuccess: () => {
      // Invalidate and refetch sources after adding a new one
      queryClient.invalidateQueries({ queryKey: ["source"] });
    },
  });
};
