"use client";

import { useState } from "react";
import { useItem } from "@/lib/api/get-item";
import { useRecordClick } from "@/lib/api/record-interaction";

export function decodeEntities(input: string): string {
  return input
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}


const getDomain = (url: string) => {
  return new URL(url).hostname;
};

const relativeDate = (date: Date) => {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  const weeks = Math.floor(diff / 604800000);
  const months = Math.floor(diff / 2629746000);
  const years = Math.floor(diff / 31556952000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}d`;
  if (weeks < 4) return `${weeks}w`;
  if (months < 12) return `${months}mo`;
  return `${years}y`;
};

const Posts = () => {
  const [time, setTime] = useState<"day" | "week" | "month" | "year">("week");
  const { data } = useItem(time);
  const [userId] = useState("default-user"); // In a real app, this would come from auth
  const recordClick = useRecordClick();

  const handleItemClick = (itemId: string) => {
    recordClick.mutate({ userId, itemId });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button type="button" className="text-sm cursor-pointer" onClick={() => setTime("day")}>Day</button>
        <button type="button" className="text-sm cursor-pointer" onClick={() => setTime("week")}>Week</button>
        <button type="button" className="text-sm cursor-pointer" onClick={() => setTime("month")}>Month</button>
        <button type="button" className="text-sm cursor-pointer" onClick={() => setTime("year")}>Year</button>
      </div>
      <ul>
        {data?.map((post, i) => (
          <li key={post.id} className="flex items-baseline overflow-hidden gap-2">
            <span className="font-mono w-8 text-slate-500 text-right">{i + 1}.</span>
            <div className="flex flex-col">
              <a href={post.link} onClick={() => handleItemClick(post.id)}>{decodeEntities(post.title)}</a>
              <div className="flex gap-2">
                <a href={post.link} className="line-clamp-1 text-xs text-slate-500 hover:underline">({getDomain(post.link)})</a>
                <span className="text-xs text-slate-500">{relativeDate(new Date(post.pub_date))} ago</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default Posts;