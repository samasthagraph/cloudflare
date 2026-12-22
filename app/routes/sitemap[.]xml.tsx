import { type LoaderFunctionArgs } from "@remix-run/cloudflare";
import fm from "front-matter";
import { PRODUCTION_ORIGIN } from "~/utils/seo";
import { getDbArticles, getDbVideos, getDbPodcasts, getDbPrograms } from "~/utils/db.server";

interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

function formatLastMod(dateStr?: string): string | undefined {
  if (!dateStr) return undefined;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return undefined;
    return d.toISOString().split("T")[0];
  } catch {
    return undefined;
  }
}

export const loader = async ({ context }: LoaderFunctionArgs) => {
  const ctx = context as any;
  const env = ctx?.cloudflare?.env || ctx?.env || (typeof process !== "undefined" ? process.env : {});
  const origin = PRODUCTION_ORIGIN;

  // Static routes (Malayalam & English)
  const staticMl = ["", "/about", "/contact", "/profile", "/videos", "/videos/programs", "/podcasts", "/articles"];
  const staticEn = ["/en", "/en/about", "/en/contact", "/en/profile", "/en/videos", "/en/videos/programs", "/en/podcasts", "/en/articles"];

  // 1. Load D1 content (authoritative)
  const [dbArticles, dbVideos, dbPodcasts, dbPrograms] = await Promise.all([
    getDbArticles(env?.DB),
    getDbVideos(env?.DB),
    getDbPodcasts(env?.DB),
    getDbPrograms(env?.DB),
  ]);

  // 2. Load static fallback content
  const videosGlob = import.meta.glob("../content/videos/*.json", { eager: true, import: "default" });
  const podcastsGlob = import.meta.glob("../content/podcasts/*.json", { eager: true, import: "default" });
  const articlesGlob = import.meta.glob("../content/articles/*.mdx", { query: "?raw", eager: true, import: "default" });
  const mdxVideosGlob = import.meta.glob("../content/videos/*.mdx", { query: "?raw", eager: true, import: "default" });
  const programsGlob = import.meta.glob("../content/programs/*.json", { eager: true, import: "default" });

  const urlMap = new Map<string, SitemapEntry>();

  const addEntry = (path: string, lastmod?: string) => {
    const loc = `${origin}${path}`;
    if (!urlMap.has(loc)) {
      urlMap.set(loc, { loc, lastmod: formatLastMod(lastmod) });
    }
  };

  staticMl.forEach((p) => addEntry(p));
  staticEn.forEach((p) => addEntry(p));

  const addContentItems = (items: any[], basePath: string) => {
    for (const item of items) {
      if (!item || !item.slug) continue;
      if (item.status === "draft" || item.status === "scheduled") continue;
      const prefix = item.language === "en" ? "/en" : "";
      addEntry(`${prefix}/${basePath}/${item.slug}`, item.publishedAt || item.updatedAt);
    }
  };

  // D1 content first (authoritative)
  addContentItems(dbArticles || [], "articles");
  addContentItems(dbVideos || [], "videos");
  addContentItems(dbPodcasts || [], "podcasts");
  addContentItems(dbPrograms || [], "videos/programs");

  // Merge static content
  const staticArticles = Object.entries(articlesGlob).map(([path, content]: any) => {
    const slug = path.split("/").pop()?.replace(".mdx", "");
    const { attributes } = fm(content as string);
    return { slug, ...(attributes as any) };
  });
  const staticVideos = [
    ...Object.entries(videosGlob).map(([path, content]: any) => ({
      slug: path.split("/").pop()?.replace(".json", ""),
      ...content,
    })),
    ...Object.entries(mdxVideosGlob).map(([path, content]: any) => {
      const slug = path.split("/").pop()?.replace(".mdx", "");
      const { attributes } = fm(content as string);
      return { slug, ...(attributes as any) };
    }),
  ];
  const staticPodcasts = Object.entries(podcastsGlob).map(([path, content]: any) => ({
    slug: path.split("/").pop()?.replace(".json", ""),
    ...content,
  }));
  const staticPrograms = Object.entries(programsGlob).map(([path, content]: any) => ({
    slug: path.split("/").pop()?.replace(".json", ""),
    ...content,
  }));

  addContentItems(staticArticles, "articles");
  addContentItems(staticVideos, "videos");
  addContentItems(staticPodcasts, "podcasts");
  addContentItems(staticPrograms, "videos/programs");

  const entries = Array.from(urlMap.values());

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (e) => `  <url>
    <loc>${e.loc}</loc>${e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : ""}
  </url>`
  )
  .join("\n")}
</urlset>`;

  return new Response(sitemap, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=1800, s-maxage=3600",
    },
  });
};
