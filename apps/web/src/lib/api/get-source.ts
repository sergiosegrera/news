import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { getBaseUrl } from "@/lib/config";

const Source = z.object({
  id: z.string(),
  link: z.string(),
  title: z.string(),
  favicon_url: z.string().optional(),
  description: z.string().optional(),
  feed_url: z.string(),
  next_run_date: z.string(),
});

const getSource = async () => {
  const url = new URL(`${getBaseUrl()}/api/source`);

  const response = await fetch(url);

  const data = await response.json();

  const sources = Source.array().parse(data);

  return sources;
};

export const useSource = () => {
  return useQuery({
    queryKey: ["source"],
    queryFn: () => getSource(),
  });
};
