import { getCollection, type CollectionEntry } from "astro:content";

export type PostEntry = CollectionEntry<"posts">;

export async function getSortedPosts(): Promise<PostEntry[]> {
  const posts = await getCollection("posts");
  return posts.sort((a, b) => b.data.date.localeCompare(a.data.date));
}

export function postUrl(slug: string): string {
  return `/posts/${slug}/`;
}

export function formatPostDate(date: string, month: "short" | "long" = "long"): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    month,
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function estimateReadingTime(body: string): string {
  const withoutCode = body.replace(/```[\s\S]*?```/g, " ");
  const codeBlocks = body.match(/```[\s\S]*?```/g) ?? [];
  const proseWords = withoutCode.trim().split(/\s+/).filter(Boolean).length;
  const codeWords = codeBlocks.join(" ").trim().split(/\s+/).filter(Boolean).length;
  const effectiveWords = proseWords + codeWords * 0.35;
  const minutes = Math.max(1, Math.round(effectiveWords / 200));
  return `${minutes} min read`;
}
