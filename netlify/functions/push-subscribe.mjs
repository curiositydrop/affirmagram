import { getStore } from "@netlify/blobs";
import { STORE_SUBS, endpointKey, normalizeSubscription } from "../lib/push-lib.mjs";

function json(data, status) {
  return Response.json(data, {
    status: status || 200,
    headers: { "Cache-Control": "no-store" }
  });
}

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body;
  try {
    body = await req.json();
  } catch (e) {
    return json({ error: "Invalid JSON" }, 400);
  }
  const subscription = normalizeSubscription(body);
  if (!subscription) return json({ error: "Invalid subscription" }, 400);
  const store = getStore({ name: STORE_SUBS, consistency: "strong" });
  await store.setJSON(endpointKey(subscription.endpoint), subscription);
  return json({ ok: true });
};
