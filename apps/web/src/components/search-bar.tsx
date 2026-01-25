"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePostSearch } from "@/lib/api/post-search";
import { useRecordClick } from "@/lib/api/record-interaction";

const DEBOUNCE_TIME = 500;

export default function SearchBar() {
    const [query, setQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const { data, error } = usePostSearch(debouncedQuery);
    const [userId] = useState("default-user"); // In a real app, this would come from auth
    const recordClick = useRecordClick();


    useEffect(() => {
        const timeout = setTimeout(() => {
            setDebouncedQuery(query);
        }, DEBOUNCE_TIME);

        return () => clearTimeout(timeout);
    }, [query]);

    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setQuery("");
            }
        };
        window.addEventListener("keydown", handleEscape);
        return () => window.removeEventListener("keydown", handleEscape);
    }, []);

    const handleItemClick = (itemId: string) => {
        recordClick.mutate({ userId, itemId });
    };



    return (
        <form onSubmit={(e) => e.preventDefault()} className="flex gap-2 relative w-full items-center">
            <label htmlFor="search">Search</label>
            <input
                id="search"
                type="text"
                autoComplete="off"
                value={query}
                className="border border-gray-300 flex-1 px-2 py-1"
                onChange={(e) => {
                    setQuery(e.target.value);
                }}
            />
            {debouncedQuery.length >= 3 && data && data.length > 0 && (
                <div className="mt-4 absolute top-full left-0 bg-background border border-gray-300 rounded z-10 flex flex-col gap-2 p-2 w-full">
                    {data.map((item) => (
                        <a
                            key={item.id}
                            href={item.link}
                            className="hover:underline line-clamp-1"
                            onClick={() => handleItemClick(item.id)}
                        >
                            {item.title}
                        </a>
                    ))}
                </div>
            )}
            {error && <div>{JSON.stringify(error)}</div>}
        </form>
    );
}
