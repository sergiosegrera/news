"use client";

import type { Source } from "@apps/be/src/types";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useInfiniteRecommendations } from "@/lib/api/get-recommendations";
import { useSource } from "@/lib/api/get-source";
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

type TimeFilter = {
  label: string;
  days: number;
};

const TIME_FILTERS: TimeFilter[] = [
  { label: "Today", days: 1 },
  { label: "This Week", days: 7 },
  { label: "This Month", days: 30 },
  { label: "This Year", days: 365 },
  { label: "All Time", days: 365 * 10 },
];

const getSourceFavicon = (sources: Source[], sourceId: string) => {
  const source = sources.find((s) => s.id === sourceId);
  return source?.favicon_url || "";
};

const Recommendations = () => {
  const { data: sources } = useSource();
  const [userId] = useState("default-user"); // In a real app, this would come from auth
  const [selectedFilter, setSelectedFilter] = useState<TimeFilter>(
    TIME_FILTERS[0],
  ); // Default to "Today"
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } =
    useInfiniteRecommendations(userId, 10, selectedFilter.days);
  const recordClick = useRecordClick();
  const observerTarget = useRef<HTMLDivElement>(null);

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

  // Flatten all pages into a single array
  const recommendations = data?.pages.flat() ?? [];

  // Set up intersection observer for infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 },
    );

    const currentTarget = observerTarget.current;
    if (currentTarget) {
      observer.observe(currentTarget);
    }

    return () => {
      if (currentTarget) {
        observer.unobserve(currentTarget);
      }
    };
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return (
    <div>
      {/* Time filter buttons */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {TIME_FILTERS.map((filter) => (
          <button
            key={filter.label}
            type="button"
            onClick={() => setSelectedFilter(filter)}
            className={`text-sm transition-colors cursor-pointer ${selectedFilter.days === filter.days
              ? "text-white"
              : "text-slate-500 hover:text-white"
              }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      <ul>
        {recommendations.map((item, i) => (
          <li
            key={item.id}
            className="flex items-baseline overflow-hidden gap-2"
          >
            <span className="font-mono w-8 text-slate-500 text-right flex-shrink-0">
              {i + 1}.
            </span>
            <div className="flex flex-col">
              <div className="flex gap-2 w-full items-center">
                <Image
                  src={getSourceFavicon(sources || [], item.source_id)}
                  alt={item.title}
                  width={16}
                  height={16}
                  unoptimized
                />
                <a
                  href={item.link}
                  onClick={() => handleItemClick(item.id)}
                  className="hover:underline"
                >
                  {decodeEntities(item.title)}
                </a>
              </div>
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
                  <span
                    className={`text-xs font-medium ${getMatchColor(item.similarity)}`}
                  >
                    {formatSimilarity(item.similarity)}% match
                  </span>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {/* Intersection observer target */}
      <div
        ref={observerTarget}
        className="h-10 flex items-center justify-center mt-4"
      >
        {isFetchingNextPage && (
          <span className="text-sm text-slate-500">Loading more...</span>
        )}
        {!hasNextPage && recommendations.length > 0 && (
          <span className="text-sm text-slate-500">
            No more recommendations
          </span>
        )}
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-8">
          <span className="text-sm text-slate-500">
            Loading recommendations...
          </span>
        </div>
      )}
    </div>
  );
};

export default Recommendations;
