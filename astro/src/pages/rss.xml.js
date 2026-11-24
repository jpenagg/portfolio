import rss from "@astrojs/rss";

export async function GET(context) {
  const posts = Object.values(import.meta.glob("./posts/*.md", { eager: true }));
  return rss({
    title: "jpena.dev",
    description: "Notes on site reliability, infrastructure, and practical engineering by John Peña.",
    site: context.site,
    items: posts
      .map((post) => ({
        title: post.frontmatter.title,
        description: post.frontmatter.description,
        pubDate: new Date(`${post.frontmatter.date}T00:00:00Z`),
        link: post.url,
      }))
      .sort((a, b) => b.pubDate - a.pubDate),
  });
}
