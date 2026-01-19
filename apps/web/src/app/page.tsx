import Link from "next/link";
import Items from "@/components/items";

export default function Home() {
  return (
    <>
      <div className="flex items-center justify-between w-full">
        <h1 className="text-2xl font-bold">News</h1>
        <Link href="/sources" className="text-sm cursor-pointer">
          Sources
        </Link>
      </div>
      <Items />
    </>
  );
}
