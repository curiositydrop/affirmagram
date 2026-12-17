import { createHash } from "node:crypto";

export const STORE_SUBS = "focus-push-subscriptions";
export const STORE_REMINDERS = "focus-push-reminders";

export function envPublicKey() {
  return String(process.env.VAPID_PUBLIC_KEY || "").trim();
}

export function envPrivateKey() {
  return String(process.env.VAPID_PRIVATE_KEY || "").trim();
}

export function envSubject() {
  return String(process.env.VAPID_SUBJECT || "").trim();
}

export function publicConfig() {
  const publicKey = envPublicKey();
  return { configured: Boolean(publicKey), publicKey };
}

export function vapidReady() {
  const subject = envSubject();
  const subjectOk = subject.startsWith("mailto:") || subject.startsWith("https:");
  return Boolean(envPublicKey() && envPrivateKey() && subjectOk);
}

export function endpointKey(endpoint) {
  return createHash("sha256").update(String(endpoint || "")).digest("hex").slice(0, 32);
}

export function cleanId(value) {
  const id = String(value == null ? "" : value).trim().slice(0, 80);
  if (!/^[\w.-]+$/.test(id)) return "";
  return id;
}

export function normalizeSubscription(body) {
  const sub = body && body.subscription;
  if (!sub || typeof sub !== "object") return null;
  const endpoint = String(sub.endpoint || "").trim();
  const keys = sub.keys || {};
  const p256dh = String(keys.p256dh || "").trim();
  const auth = String(keys.auth || "").trim();
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 2000) return null;
  if (!p256dh || !auth || p256dh.length > 300 || auth.length > 300) return null;
  return { endpoint, keys: { p256dh, auth } };
}

export function normalizeReminder(body) {
  if (!body || typeof body !== "object") return null;
  const id = cleanId(body.id);
  const task = String(body.task || "").replace(/[\r\n]+/g, " ").trim().slice(0, 180);
  const message = String(body.message || "").replace(/[\r\n]+/g, " ").trim().slice(0, 300);
  const endpoint = String(body.endpoint || "").trim();
  const remindAt = Number(body.remindAt);
  if (!id || !task || !message) return null;
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 2000) return null;
  if (!Number.isFinite(remindAt)) return null;
  const now = Date.now();
  if (remindAt < now - 24 * 60 * 60 * 1000) return null;
  if (remindAt > now + 370 * 24 * 60 * 60 * 1000) return null;
  return { id, task, message, endpoint, remindAt, sent: false, sentAt: null };
}

export function reminderKey(endpoint, id) {
  return endpointKey(endpoint) + "/" + id;
}

export function payloadFor(reminder) {
  return {
    title: String(reminder.message || ""),
    body: String(reminder.task || ""),
    url: "/focus/",
    taskId: reminder.id || null
  };
}

export function isDue(reminder, now) {
  if (!reminder || reminder.sent) return false;
  const at = Number(reminder.remindAt);
  return Number.isFinite(at) && at <= now;
}

export function planDispatch(reminders, subscriptionsByKey, now) {
  const send = [];
  const mark = [];
  for (const reminder of reminders) {
    if (!isDue(reminder, now)) continue;
    const key = endpointKey(reminder.endpoint);
    const subscription = subscriptionsByKey[key];
    if (!subscription) {
      mark.push({
        storageKey: reminderKey(reminder.endpoint, reminder.id),
        reason: "no-subscription"
      });
      continue;
    }
    send.push({
      storageKey: reminderKey(reminder.endpoint, reminder.id),
      reminder,
      subscription,
      payload: payloadFor(reminder)
    });
  }
  return { send, mark };
}
