// Firebase Cloud Messaging Service Worker - v10.12.0
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey:            "AIzaSyDE-xxKatcZMWFLbL23necbIqRFT4Gdv38",
  authDomain:        "pps-office-25396.firebaseapp.com",
  projectId:         "pps-office-25396",
  storageBucket:     "pps-office-25396.firebasestorage.app",
  messagingSenderId: "772242101806",
  appId:             "1:772242101806:web:7629f61501b6f5bc3971bf"
});

const messaging = firebase.messaging();

// Without these, a newer version of this file (e.g. next time it's updated) sits
// "waiting" and won't actually take over until every open tab/PWA instance is fully
// closed and reopened — until then the OLD worker keeps running. skipWaiting() +
// clients.claim() make an update apply immediately on next load instead.
self.addEventListener("install", (event) => { event.waitUntil(self.skipWaiting()); });
self.addEventListener("activate", (event) => { event.waitUntil(self.clients.claim()); });

messaging.onBackgroundMessage(function(payload) {
  const title = payload.notification?.title || "PPS Office";
  const body  = payload.notification?.body  || "You have a new notification.";
  try {
    self.registration.showNotification(title, {
      body,
      icon:    "/favicon.ico",
      badge:   "/favicon.ico",
      vibrate: [200, 100, 200],
      data:    { url: "https://app.premiers.com.bd" },
    });
  } catch (e) {
    console.error("[FCM SW] showNotification failed:", e);
  }
});

self.addEventListener("notificationclick", function(event) {
  event.notification.close();
  const target = event.notification.data?.url || "https://app.premiers.com.bd";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function(list) {
      for (const c of list) {
        if (c.url === target && "focus" in c) return c.focus();
      }
      if (clients.openWindow) return clients.openWindow(target);
    })
  );
});
