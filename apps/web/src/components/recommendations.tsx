"use client";

import { useEffect, useState } from "react";
import { useRecommendations } from "@/lib/api/get-recommendations";
import { useRecordClick } from "@/lib/api/record-interaction";

// Utility functions shared with items.tsx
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

const Recommendations = () => {
  const [userId] = useState("default-user"); // In a real app, this would come from auth
  const { data: recommendations } = useRecommendations(userId);
  const recordClick = useRecordClick();

  const handleItemClick = (itemId: string) => {
    recordClick.mutate({ userId, itemId });
  };

  const formatSimilarity = (similarity: number) => {
    return Math.round(similarity * 100);
  };

  const getMatchColor = (similarity: number) => {
    const percent = similarity * 100;
    if (percent >= 80) return "text-emerald-600";
    if (percent >= 60) return "text-green-600";
    if (percent >= 40) return "text-yellow-600";
    if (percent >= 20) return "text-orange-600";
    return "text-red-600";
  };

  useEffect(() => {
    console.log(recommendations);
  }, [recommendations]);

  return (
    <ul>
      {recommendations?.map((item, i) => (
        <li key={item.id} className="flex items-baseline overflow-hidden gap-2">
          <span className="font-mono w-8 text-slate-500 text-right flex-shrink-0">{i + 1}.</span>
          <div className="flex flex-col">
            <a
              href={item.link}
              onClick={() => handleItemClick(item.id)}
              className="hover:underline"
            >
              {decodeEntities(item.title)}
            </a>
            <div className="flex gap-2">
              <a
                href={item.link}
                className="line-clamp-1 text-xs text-slate-500 hover:underline"
              >
                ({getDomain(item.link)})
              </a>
              <span className="text-xs text-slate-500">
                {relativeDate(new Date(item.pub_date))} ago
              </span>
              {item.similarity && (
                <span className={`text-xs font-medium ${getMatchColor(item.similarity)}`}>
                  {formatSimilarity(item.similarity)}% match
                </span>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default Recommendations;