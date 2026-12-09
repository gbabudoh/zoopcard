import { Suspense } from "react";
import type { Metadata } from "next";
import SearchView from "@/components/search/SearchView";

export const metadata: Metadata = {
  title: "Search — zoopcard",
  description: "Search zoops, people, topics, and card types on zoopcard.",
};

async function SearchContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  return <SearchView key={query} initialQuery={query} />;
}

export default function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense fallback={<SearchView initialQuery="" />}>
      <SearchContent searchParams={searchParams} />
    </Suspense>
  );
}
