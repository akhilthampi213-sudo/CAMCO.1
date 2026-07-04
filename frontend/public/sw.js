/* CAMCO service worker — persistent notifications with Snooze/Stop actions */
/* eslint-disable no-restricted-globals */
const SW_VERSION = "camco-sw-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "SHOW_ALARM") {
    const { title, body, tag } = data;
    self.registration.showNotification(title || "CAMCO — Wake up", {
      body: body || "Time to rise.",
      tag: tag || "camco-alarm",
      requireInteraction: true,
      silent: false,
      actions: [
        { action: "snooze", title: "Snooze 5m" },
        { action: "stop", title: "Stop" },
      ],
      icon: "/favicon.ico",
      badge: "/favicon.ico",
    });
  }
});

self.addEventListener("notificationclick", (event) => {
  const action = event.action;
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      const post = (msg) => clientList.forEach((c) => c.postMessage(msg));
      if (action === "snooze") post({ type: "ALARM_SNOOZE" });
      else if (action === "stop") post({ type: "ALARM_STOP" });
      else post({ type: "ALARM_OPEN" });
      // Focus an existing window or open a new one
      if (clientList.length) return clientList[0].focus();
      return self.clients.openWindow("/");
    })
  );
});
