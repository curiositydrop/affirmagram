/* Focus Hub service worker. Scope is /focus/ only.
   Caches this folder for offline loads.
   Push payload is shown as-is: { title, body, url, taskId }.
   A tap focuses /focus/. */
"use strict";

var CACHE = "focus-hub-v14";
var ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./manifest.json?v=11",
  "./icon-192.png",
  "./icon-192.png?v=7",
  "./icon-512.png",
  "./icon-512.png?v=7",
  "./apple-touch-icon.png",
  "./apple-touch-icon.png?v=7"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key !== CACHE;
      }).map(function (key) {
        return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function isPageRequest(request, url) {
  if (request.mode === "navigate") return true;
  var path = url.pathname;
  if (path === "/focus" || path === "/focus/") return true;
  return /\.html$/i.test(path);
}

function isStaticAsset(url) {
  return /\/(?:icon-192|icon-512|apple-touch-icon)\.png$/i.test(url.pathname) ||
    /\/manifest\.json$/i.test(url.pathname);
}

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (isStaticAsset(url)) {
    event.respondWith(
      caches.match(event.request).then(function (cached) {
        if (cached) return cached;
        return fetch(event.request);
      })
    );
    return;
  }

  if (!isPageRequest(event.request, url)) return;

  event.respondWith(
    fetch(event.request).then(function (response) {
      if (!(response && response.status === 200)) return response;
      var copy = response.clone();
      return caches.open(CACHE).then(function (cache) {
        return cache.put(event.request, copy);
      }).then(function () {
        return response;
      }, function () {
        return response;
      });
    }).catch(function () {
      return caches.match(event.request).then(function (cached) {
        if (cached) return cached;
        return caches.match("./index.html").then(function (page) {
          return page || caches.match("./");
        });
      });
    })
  );
});

self.addEventListener("push", function (event) {
  var data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { body: event.data.text() };
    }
  }
  var title = data.title == null || data.title === "" ? "ADHD Buffer" : String(data.title);
  var body = data.body == null ? "" : String(data.body);
  var options = {
    body: body,
    icon: "./icon-192.png?v=7",
    badge: "./icon-192.png?v=7",
    tag: data.taskId ? "focus-" + data.taskId : "focus-reminder",
    data: {
      url: "/focus/",
      taskId: data.taskId || null
    }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var target = new URL("/focus/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var client = list[i];
        if (client.url.indexOf("/focus") !== -1 && "focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
    })
  );
});
