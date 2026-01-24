import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

const postSource = async (url: string) => {
  const { data, error } = await api.api.source.post({ url });

  if (error) {
    throw new Error("Failed to add source");
  }

  return data;
};

export const usePostSource = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: postSource,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["source"] });
    },
  });
};
