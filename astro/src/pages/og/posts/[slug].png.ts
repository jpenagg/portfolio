import type { APIRoute, GetStaticPaths } from "astro";
import { getCollection, type CollectionEntry } from "astro:content";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { estimateReadingTime, formatPostDate } from "../../../lib/posts";

const require = createRequire(import.meta.url);
const font400 = readFileSync(require.resolve("@fontsource/fira-code/files/fira-code-latin-400-normal.woff"));
const font500 = readFileSync(require.resolve("@fontsource/fira-code/files/fira-code-latin-500-normal.woff"));
const font600 = readFileSync(require.resolve("@fontsource/fira-code/files/fira-code-latin-600-normal.woff"));

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getCollection("posts");
  return posts.map((post) => ({
    params: { slug: post.id },
    props: { post },
  }));
};

export const GET: APIRoute = async ({ props }) => {
  const post = props.post as CollectionEntry<"posts">;
  const { title, description, date, category } = post.data;
  const formattedDate = formatPostDate(date, "long");
  const readingTime = estimateReadingTime(post.body ?? "");
  const titleSize = title.length > 38 ? 50 : 60;

  const markup = {
    type: "div",
    props: {
      style: {
        width: "1200px",
        height: "630px",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#101412",
        color: "#e7ece7",
        padding: "64px 76px",
        fontFamily: "Fira Code",
      },
      children: [
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
            },
            children: [
              {
                type: "div",
                props: {
                  style: {
                    display: "flex",
                    alignItems: "center",
                    fontSize: "30px",
                    fontWeight: 600,
                    letterSpacing: "-0.05em",
                  },
                  children: [
                    {
                      type: "span",
                      props: {
                        style: { color: "#9cdbab", marginRight: "14px" },
                        children: ">_",
                      },
                    },
                    {
                      type: "span",
                      props: {
                        style: { color: "#e7ece7" },
                        children: "jpena",
                      },
                    },
                    {
                      type: "span",
                      props: {
                        style: { color: "#a0ada3" },
                        children: ".dev",
                      },
                    },
                  ],
                },
              },
              ...(category
                ? [
                    {
                      type: "div",
                      props: {
                        style: {
                          display: "flex",
                          fontSize: "20px",
                          fontWeight: 500,
                          color: "#9cdbab",
                          backgroundColor: "#1b221e",
                          border: "1px solid #2c3730",
                          borderRadius: "6px",
                          padding: "8px 18px",
                        },
                        children: category,
                      },
                    },
                  ]
                : []),
            ],
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              flexDirection: "column",
              gap: "24px",
              marginTop: "12px",
              marginBottom: "12px",
            },
            children: [
              {
                type: "div",
                props: {
                  style: {
                    fontSize: `${titleSize}px`,
                    fontWeight: 600,
                    lineHeight: 1.18,
                    letterSpacing: "-0.04em",
                    color: "#e7ece7",
                  },
                  children: title,
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    fontSize: "24px",
                    fontWeight: 400,
                    lineHeight: 1.5,
                    color: "#a0ada3",
                    maxWidth: "980px",
                  },
                  children: description,
                },
              },
            ],
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              borderTop: "1px solid #2c3730",
              paddingTop: "26px",
              fontSize: "20px",
              color: "#7f9185",
            },
            children: [
              {
                type: "span",
                props: {
                  style: { color: "#a0ada3" },
                  children: "John Peña",
                },
              },
              {
                type: "span",
                props: {
                  children: `${formattedDate} · ${readingTime}`,
                },
              },
            ],
          },
        },
      ],
    },
  };

  const svg = await satori(markup as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [
      { name: "Fira Code", data: font400, weight: 400, style: "normal" },
      { name: "Fira Code", data: font500, weight: 500, style: "normal" },
      { name: "Fira Code", data: font600, weight: 600, style: "normal" },
    ],
  });

  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } }).render().asPng();

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
};
