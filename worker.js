/**
 * Cloudflare Workers asset adapter for GC24 English.
 * Serves compiled static assets cleanly at root `/` while preserving
 * GitHub Pages `/GC24/` compatibility on the shared `main` branch.
 */
const ASSET_PATH_MAP = {
  "/index.html": "/",
  "/academy.html": "/academy",
  "/portfolio.html": "/portfolio",
};

const NO_CACHE_PATHS = new Set(["/", "/index.html", "/version.json"]);

const GH_ORIGIN_RE =
  /https:\/\/gessocode\.github\.io\/GC24\/(?!downloads\/GC24_English[^"'\s]*\.apk)/g;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const assetPath = ASSET_PATH_MAP[url.pathname] || url.pathname;
    const targetUrl = new URL(assetPath + url.search, url.origin);
    const assetRequest = new Request(targetUrl.toString(), {
      method: request.method,
      headers: request.headers,
    });

    const response = await env.ASSETS.fetch(assetRequest);
    if (!response.ok) {
      return response;
    }

    const contentType = response.headers.get("Content-Type") || "";
    const isRewriteable =
      contentType.includes("text/") ||
      contentType.includes("application/json") ||
      contentType.includes("application/xml");
    if (!isRewriteable) {
      return response;
    }

    let body = await response.text();
    const originPrefix = `${url.origin}/`;

    if (assetPath === "/") {
      body = body.replace(/<base\s+href="\/GC24\/"\s*>/i, '<base href="/">');
    }
    body = body.replace(GH_ORIGIN_RE, originPrefix);

    const headers = new Headers(response.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    if (NO_CACHE_PATHS.has(url.pathname)) {
      headers.set("Cache-Control", "no-cache, no-store, must-revalidate");
    }
    if (url.pathname === "/version.json") {
      headers.set("Access-Control-Allow-Origin", "*");
    }

    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};
