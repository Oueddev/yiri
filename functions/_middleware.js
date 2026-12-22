export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname.replace(/^\/+|\/+$/g, "");
  if (!path || path === "index.html" || path === "yiri-icon.png" || path.startsWith("s/") || path.includes("/") || path.includes(".")) return context.next();
  const upstream = await fetch("https://yiri-api.ous-ouedraogo2.workers.dev/s/" + encodeURIComponent(path), { cf: { cacheTtl: 0 } });
  if (upstream.status === 404) return context.next();
  const headers = new Headers(upstream.headers);
  headers.set("cache-control", "no-store");
  return new Response(upstream.body, { status: upstream.status, headers });
}
