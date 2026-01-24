import { treaty } from "@elysiajs/eden";
import type { App } from "@apps/be/app";

const getBaseUrl = () => {
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3000";
  }
  return process.env.API_URL ?? "http://localhost:3000";
};

export const api = treaty<App>(getBaseUrl(), {
  fetch: {
    credentials: "include",
  },
});
