import Link from "next/link";
import Sources from "@/components/sources";

export default function SourcesPage() {
    return (
        <>
            <div className="flex items-center justify-between w-full">
                <h1 className="text-2xl font-bold">Sources</h1>
                <Link href="/" className="text-sm cursor-pointer">
                    Home
                </Link>
            </div>
            <Sources />
        </>
    );
}