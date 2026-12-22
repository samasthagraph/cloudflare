export const PRODUCTION_ORIGIN = "https://samasthagraph.com";

export function getCanonicalUrl(path: string = ""): string {
  if (!path || path === "/") return PRODUCTION_ORIGIN;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${PRODUCTION_ORIGIN}${normalized}`;
}

export function isPreviewHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host !== "samasthagraph.com" &&
    host !== "www.samasthagraph.com" &&
    (host.endsWith(".pages.dev") || host.endsWith(".workers.dev"))
  );
}
