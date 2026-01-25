import Link from "next/link";
import Recommendations from "@/components/recommendations";
import SearchBar from "@/components/search-bar";

export default function Home() {
  return (
    <>
      <div className="flex items-center justify-between w-full">
        <h1 className="text-2xl font-bold">News</h1>
        <Link href="/sources" className="text-sm cursor-pointer">
          Sources
        </Link>
      </div>
      <SearchBar />
      <div className="flex flex-col lg:flex-row gap-8">
        {/* <div className="flex-1">
          <Items />
        </div> */}
        {/* <div className="w-full lg:w-96"> */}
        <Recommendations />
        {/* </div> */}
      </div>
    </>
  );
}
