"use client";

import Image from "next/image";
import { useState } from "react";
import { useSource } from "@/lib/api/get-source";
import { usePostSource } from "@/lib/api/post-source";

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
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default Sources;
