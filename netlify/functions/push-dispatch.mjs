import { getStore } from "@netlify/blobs";
import webpush from "web-push";
import {
  STORE_REMINDERS,
  STORE_SUBS,
  endpointKey,
  envPrivateKey,
  envPublicKey,
  envSubject,
  isDue,
  planDispatch,
  vapidReady
} from "../lib/push-lib.mjs";

export default async () => {
  if (!vapidReady()) {
    return Response.json({ ok: true, sent: 0, skipped: "unconfigured" });
  }
  webpush.setVapidDetails(envSubject(), envPublicKey(), envPrivateKey());
  const reminders = getStore({ name: STORE_REMINDERS, consistency: "strong" });
  const subs = getStore({ name: STORE_SUBS, consistency: "strong" });
  const listed = await reminders.list();
  const items = [];
  for (const blob of listed.blobs) {
    const reminder = await reminders.get(blob.key, { type: "json" });
    if (reminder) items.push(reminder);
  }
  const now = Date.now();
  const subscriptionsByKey = {};
  const seen = {};
  for (const item of items) {
    if (!isDue(item, now)) continue;
    const key = endpointKey(item.endpoint);
    if (seen[key]) continue;
    seen[key] = true;
    const subscription = await subs.get(key, { type: "json" });
    if (subscription) subscriptionsByKey[key] = subscription;
  }
  const plan = planDispatch(items, subscriptionsByKey, now);
  let sent = 0;
  for (const item of plan.mark) {
    const current = await reminders.get(item.storageKey, { type: "json" });
    if (!current || current.sent) continue;
    current.sent = true;
    current.sentAt = now;
    current.skipped = item.reason;
    await reminders.setJSON(item.storageKey, current);
  }
  for (const item of plan.send) {
    try {
      const payload = Object.assign({}, item.payload);
      if (!payload.title) payload.title = "ADHD Sidekick";
      await webpush.sendNotification(item.subscription, JSON.stringify(payload));
      const current = await reminders.get(item.storageKey, { type: "json" });
      if (current) {
        current.sent = true;
        current.sentAt = Date.now();
        await reminders.setJSON(item.storageKey, current);
      }
      sent += 1;
    } catch (err) {
      const code = err && err.statusCode;
      if (code === 404 || code === 410) {
        await subs.delete(endpointKey(item.reminder.endpoint));
        const current = await reminders.get(item.storageKey, { type: "json" });
        if (current) {
          current.sent = true;
          current.sentAt = Date.now();
          current.skipped = "gone";
          await reminders.setJSON(item.storageKey, current);
        }
      }
    }
  }
  return Response.json({ ok: true, sent });
};

export const config = {
  schedule: "* * * * *"
};
