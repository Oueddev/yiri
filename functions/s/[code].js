export async function onRequest(context) {
  const code = String((context.params && context.params.code) || "").replace(/[^a-z0-9-]/gi, "");
  if (!code) return new Response("Site introuvable", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const upstream = await fetch("https://yiri-api.ous-ouedraogo2.workers.dev/s/" + code, { cf: { cacheTtl: 0 } });
  const headers = new Headers(upstream.headers);
  headers.set("cache-control", "no-store");
  return new Response(upstream.body, { status: upstream.status, headers });
}
