import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { getBaseUrl } from "@/lib/config";

const Item = z.object({
  id: z.string(),
  link: z.string(),
  title: z.string(),
  pub_date: z.string(),
});

const getItem = async (time: "day" | "week" | "month" | "year") => {
  const url = new URL(`${getBaseUrl()}/api/item`);

  url.searchParams.set("t", time);

  const response = await fetch(url);

  const data = await response.json();

  const items = Item.array().parse(data);

  return items;
};

export const useItem = (time: "day" | "week" | "month" | "year") => {
  return useQuery({
    queryKey: ["item", time],
    queryFn: () => getItem(time),
  });
};
