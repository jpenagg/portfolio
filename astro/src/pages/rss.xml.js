import rss from "@astrojs/rss";
import { getSortedPosts, postUrl } from "../lib/posts";

export async function GET(context) {
  const posts = await getSortedPosts();
  return rss({
    title: "jpena.dev",
    description: "Notes on site reliability, infrastructure, and practical engineering by John Peña.",
    site: context.site,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: new Date(`${post.data.date}T00:00:00Z`),
      link: postUrl(post.slug),
    })),
  });
}
