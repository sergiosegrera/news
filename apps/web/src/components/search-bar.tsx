"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePostSearch } from "@/lib/api/post-search";

const DEBOUNCE_TIME = 500;

export default function SearchBar() {
    const [query, setQuery] = useState("");
    const [debouncedQuery, setDebouncedQuery] = useState("");
    const { data, error } = usePostSearch(debouncedQuery);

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
                        <Link
                            key={item.id}
                            href={item.link}
                            className="hover:underline line-clamp-1"
                        >
                            {item.title}
                        </Link>
                    ))}
                </div>
            )}
            {error && <div>{JSON.stringify(error)}</div>}
        </form>
    );
}
