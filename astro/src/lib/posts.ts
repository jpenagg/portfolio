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
