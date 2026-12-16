import type { MetadataRoute } from "next";
import { fetchPublishedPosts } from "@/lib/blog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://ezpakku.vercel.app";
  const posts = await fetchPublishedPosts();
  const postEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${base}/blog/${post.slug}`,
    lastModified: post.updatedAt || post.publishedAt || undefined,
    changeFrequency: "weekly",
    priority: 0.75,
  }));

  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/blog`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${base}/site`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/new`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/items`, changeFrequency: "weekly", priority: 0.5 },
    ...postEntries,
  ];
}
