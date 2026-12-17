import { getStore } from "@netlify/blobs";
import { STORE_REMINDERS, cleanId, normalizeReminder, reminderKey } from "../lib/push-lib.mjs";

function json(data, status) {
  return Response.json(data, {
    status: status || 200,
    headers: { "Cache-Control": "no-store" }
  });
}

function reminders() {
  return getStore({ name: STORE_REMINDERS, consistency: "strong" });
}

export default async (req) => {
  if (req.method !== "POST" && req.method !== "DELETE") return json({ error: "Method not allowed" }, 405);
  let body = {};
  try {
    body = await req.json();
  } catch (e) {
    if (req.method === "POST") return json({ error: "Invalid JSON" }, 400);
  }
  const store = reminders();
  if (req.method === "DELETE") {
    const id = cleanId(body.id);
    const endpoint = String((body && body.endpoint) || "").trim();
    if (!id || !/^https:\/\//.test(endpoint)) return json({ error: "Missing reminder" }, 400);
    await store.delete(reminderKey(endpoint, id));
    return json({ ok: true });
  }
  const reminder = normalizeReminder(body);
  if (!reminder) return json({ error: "Invalid reminder" }, 400);
  await store.setJSON(reminderKey(reminder.endpoint, reminder.id), reminder);
  return json({ ok: true });
};
