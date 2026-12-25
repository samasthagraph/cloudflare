import { createPagesFunctionHandler } from "@remix-run/cloudflare-pages";

const PRODUCTION_ORIGIN = "https://samasthagraph.com";

export const onRequest = async (context: any) => {
  const url = new URL(context.request.url);
  const hostname = url.hostname.toLowerCase();

  // 1. Permanently redirect samasthagraph.pages.dev -> samasthagraph.com (HTTP 301)
  if (hostname === "samasthagraph.pages.dev") {
    const destination = `${PRODUCTION_ORIGIN}${url.pathname}${url.search}`;
    return new Response(null, {
      status: 301,
      headers: {
        Location: destination,
        "Cache-Control": "public, max-age=3600",
      },
    });
  }

  // @ts-ignore
  const build = await import("../build/server");
  const handler = createPagesFunctionHandler({
    build: build as any,
    getLoadContext: (ctx) => ({
      env: ctx.env,
      waitUntil: typeof ctx.waitUntil === "function" ? ctx.waitUntil.bind(ctx) : undefined,
    }),
  });

  const response = await handler(context);

  // 2. Prevent indexing of preview/development *.pages.dev or *.workers.dev deployments
  if (hostname.endsWith(".pages.dev") || hostname.endsWith(".workers.dev")) {
    const headers = new Headers(response.headers);
    headers.set("X-Robots-Tag", "noindex, nofollow");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  return response;
};
