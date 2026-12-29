// No fetch interception. Store only the selected language and generic message.
self.addEventListener("install", (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let message = {};
      try {
        const response = await (
          await caches.open("obm-alerts-v1")
        ).match("/notification-language");
        if (response) message = await response.json();
      } catch {}
      const lang = /^[a-z]{2}$/.test(message.lang) ? message.lang : "en";
      await self.registration.showNotification("Open Beast Mode", {
        body: message.body || "Time for your workout",
        lang,
        icon: "/obm-192.png",
        tag: "obm-workout",
        renotify: true,
        data: { lang },
      });
      const pages = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const page of pages) page.postMessage("obm:push-shown");
    })(),
  );
});
self.addEventListener("notificationclick", (event) => {
  const lang = event.notification.data?.lang;
  const path =
    lang !== "en" && /^[a-z]{2}$/.test(lang) ? "/" + lang + "/" : "/";
  event.notification.close();
  event.waitUntil(
    (async () => {
      const pages = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const target = pages.find((page) => new URL(page.url).pathname === path);
      if (target) {
        await target.focus();
        target.postMessage("open-workout");
      } else await self.clients.openWindow(path + "#dashboard");
    })(),
  );
});
