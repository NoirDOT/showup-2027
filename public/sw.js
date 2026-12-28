self.addEventListener("push", function (event) {
  let data = { title: "ONEDAY BETTER 2027", body: "You have not checked in today.", url: "/" };
  try {
    if (event.data) data = event.data.json();
  } catch {
    // ignore parse errors
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "ONEDAY BETTER 2027", {
      body: data.body || "Tap to open.",
      icon: "/logo.jpg",
      badge: "/logo.jpg",
      data: { url: data.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          client.focus();
          return;
        }
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});