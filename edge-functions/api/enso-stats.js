const MAX_LIKES_PER_REQUEST = 100;
const TOTALS_KEY = "{enso-forecast-stats}:totals";

// Keep increments and retry deduplication in the same atomic operation.
const recordEvent = `
if redis.call("EXISTS", KEYS[2]) == 0 then
  redis.call("HINCRBY", KEYS[1], ARGV[1], ARGV[2])
  redis.call("SET", KEYS[2], "1", "EX", 600)
end
return redis.call("HMGET", KEYS[1], "visits", "likes")
`;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export function onRequest(context) {
  if (context.request.method !== "POST") {
    return new Response(null, { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
  }
  return updateCounts(context);
}

async function updateCounts({ request, env }) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (origin && origin !== url.origin) return json({ error: "invalid_origin" }, 403);

  const event = url.searchParams.get("event");
  const id = url.searchParams.get("id") ?? "";
  const delta = Number(url.searchParams.get("count"));
  const limit = event === "visit" ? 1 : MAX_LIKES_PER_REQUEST;
  if ((event !== "visit" && event !== "like") || !/^[a-f0-9]{32}$/.test(id)
      || !Number.isInteger(delta) || delta < 1 || delta > limit) {
    return json({ error: "invalid_event" }, 400);
  }

  const endpoint = env?.UPSTASH_REDIS_REST_URL;
  const token = env?.UPSTASH_REDIS_REST_TOKEN;
  if (!endpoint?.startsWith("https://") || !token) return json({ error: "not_configured" }, 503);

  try {
    const reply = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      redirect: "error",
      eo: { timeoutSetting: { connectTimeout: 2000, readTimeout: 3000, writeTimeout: 1000 } },
      body: JSON.stringify([
        "EVAL", recordEvent, 2, TOTALS_KEY, `{enso-forecast-stats}:${event}:${id}`,
        event === "visit" ? "visits" : "likes", delta,
      ]),
    });
    if (reply.status === 429) return json({ error: "busy" }, 429);
    if (!reply.ok) return json({ error: "store_unavailable" }, 502);
    const { result } = await reply.json();
    if (!Array.isArray(result) || result.length !== 2) return json({ error: "store_unavailable" }, 502);
    const [visits, likes] = result.map(value => Number(value ?? 0));
    if (![visits, likes].every(value => Number.isSafeInteger(value) && value >= 0)) {
      return json({ error: "store_unavailable" }, 502);
    }
    return json({ visits, likes });
  } catch {
    return json({ error: "store_unavailable" }, 502);
  }
}
