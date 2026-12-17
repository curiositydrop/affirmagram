import assert from "node:assert/strict";
import {
  cleanId,
  endpointKey,
  isDue,
  normalizeReminder,
  normalizeSubscription,
  payloadFor,
  planDispatch,
  publicConfig,
  vapidReady
} from "../netlify/lib/push-lib.mjs";

const saved = {
  VAPID_PUBLIC_KEY: process.env.VAPID_PUBLIC_KEY,
  VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY,
  VAPID_SUBJECT: process.env.VAPID_SUBJECT
};

function restoreEnv() {
  for (const key of Object.keys(saved)) {
    if (saved[key] == null) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

delete process.env.VAPID_PUBLIC_KEY;
delete process.env.VAPID_PRIVATE_KEY;
delete process.env.VAPID_SUBJECT;
assert.deepEqual(publicConfig(), { configured: false, publicKey: "" });
assert.equal(vapidReady(), false);

process.env.VAPID_PUBLIC_KEY = "  test-public  ";
assert.deepEqual(publicConfig(), { configured: true, publicKey: "test-public" });
assert.equal(vapidReady(), false);
process.env.VAPID_PRIVATE_KEY = "test-private";
process.env.VAPID_SUBJECT = "not-a-url";
assert.equal(vapidReady(), false);
process.env.VAPID_SUBJECT = "mailto:mike@example.com";
assert.equal(vapidReady(), true);

assert.equal(cleanId("task_1"), "task_1");
assert.equal(cleanId("bad id"), "");

const subscription = normalizeSubscription({
  subscription: {
    endpoint: "https://push.example/device",
    keys: { p256dh: "key", auth: "auth" }
  }
});
assert.equal(subscription.endpoint, "https://push.example/device");
assert.equal(normalizeSubscription({ subscription: { endpoint: "http://push.example/x", keys: { p256dh: "k", auth: "a" } } }), null);
assert.equal(normalizeSubscription({}), null);

const remindAt = Date.now() + 5 * 60 * 1000;
const message = "Hey dipshit, it's 5:41 — did you finish Call Sam yet?";
const reminder = normalizeReminder({
  id: "task1",
  task: "Call Sam",
  remindAt,
  message,
  endpoint: "https://push.example/device"
});
assert.equal(reminder.sent, false);
assert.equal(reminder.message, message);
const payload = payloadFor(reminder);
assert.equal(payload.title, message);
assert.equal(payload.body, "Call Sam");
assert.equal(payload.url, "/focus/");
assert.equal(payload.taskId, "task1");
assert.equal(isDue(reminder, Date.now()), false);
assert.equal(isDue({ ...reminder, remindAt: Date.now() - 1000 }, Date.now()), true);
assert.equal(isDue({ ...reminder, sent: true, remindAt: Date.now() - 1000 }, Date.now()), false);
assert.equal(normalizeReminder({ ...reminder, id: "bad id" }), null);

const plan = planDispatch(
  [
    reminder,
    { ...reminder, id: "task2", remindAt: Date.now() - 1000, sent: false },
    { ...reminder, id: "task3", remindAt: Date.now() - 1000, sent: false, endpoint: "https://push.example/missing" }
  ],
  { [endpointKey("https://push.example/device")]: subscription },
  Date.now()
);
assert.equal(plan.send.length, 1);
assert.equal(plan.send[0].payload.title, message);
assert.equal(plan.send[0].payload.url, "/focus/");
assert.equal(plan.mark.length, 1);
assert.equal(plan.mark[0].reason, "no-subscription");

const { default: pushConfig } = await import("../netlify/functions/push-config.mjs");
delete process.env.VAPID_PUBLIC_KEY;
const hidden = await pushConfig(new Request("https://affirmagram.test/.netlify/functions/push-config"));
assert.equal(hidden.status, 200);
assert.deepEqual(await hidden.json(), { configured: false, publicKey: "" });
const denied = await pushConfig(new Request("https://affirmagram.test/.netlify/functions/push-config", { method: "POST" }));
assert.equal(denied.status, 405);
process.env.VAPID_PUBLIC_KEY = "abc123";
const shown = await pushConfig(new Request("https://affirmagram.test/.netlify/functions/push-config"));
assert.deepEqual(await shown.json(), { configured: true, publicKey: "abc123" });

const webpush = (await import("web-push")).default;
assert.equal(typeof webpush.sendNotification, "function");
assert.equal(typeof webpush.setVapidDetails, "function");

restoreEnv();
console.log("push tests ok");
