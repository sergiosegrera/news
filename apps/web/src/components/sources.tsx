"use client";

import Image from "next/image";
import { useState } from "react";
import { useSource } from "@/lib/api/get-source";
import { usePostSource } from "@/lib/api/post-source";


const futureRelativeDate = (date: Date) => {
    const now = new Date();
    const diff = date.getTime() - now.getTime();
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

const Sources = () => {
    const { data } = useSource();
    const addSource = usePostSource();
    const [newSourceUrl, setNewSourceUrl] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newSourceUrl.trim()) return;

        try {
            await addSource.mutateAsync(newSourceUrl);
            setNewSourceUrl("");
        } catch (error) {
            console.error("Failed to add source:", error);
        }
    };

    return (
        <div className="flex flex-col gap-4">
            {/* Add source form */}
            <form onSubmit={handleSubmit} className="flex gap-2">
                <input
                    type="url"
                    value={newSourceUrl}
                    onChange={(e) => setNewSourceUrl(e.target.value)}
                    placeholder="Enter RSS feed URL"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    disabled={addSource.isPending}
                />
                <button
                    type="submit"
                    disabled={addSource.isPending || !newSourceUrl.trim()}
                    className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {addSource.isPending ? "Adding..." : "Add Source"}
                </button>
            </form>

            {/* Sources list */}
            <ul className="flex flex-col gap-2">
                {data?.map((source) => (
                    <li
                        key={source.id}
                        className="flex items-center gap-2 border border-slate-200 rounded-xl p-2"
                    >
                        <Image
                            src={source.favicon_url || ""}
                            alt={source.title}
                            width={16}
                            height={16}
                            unoptimized
                        />
                        <a href={source.link} className="flex-1">
                            {source.title}
                        </a>
                        <p className="text-xs text-white/50">Refreshes in {futureRelativeDate(new Date(source.next_run_date))}</p>
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default Sources;
