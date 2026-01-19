"use client";

import Image from "next/image";
import { useSource } from "@/lib/api/get-source";

const Sources = () => {
    const { data } = useSource();
    return (
        <ul className="flex flex-col gap-2">
            {data?.map((source) => (
                <li key={source.id} className="flex items-center gap-2 border border-slate-200 rounded-xl p-2">
                    <Image src={source.favicon_url || ""} alt={source.title} width={16} height={16} unoptimized />
                    <a href={source.link}>{source.title}</a>
                </li>
            ))}
        </ul>
    );
};

export default Sources;