"use client";

import { useEffect } from "react";

/*
  Removes any service worker and cache storage left behind by a previous app
  on this origin (the old TikkaPOS demo installed one that served a cached
  copy of itself for every navigation). This app does not use a service
  worker, so cleanup is always safe.
*/
export default function ServiceWorkerCleanup() {
  useEffect(() => {
    if (typeof navigator === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          for (const registration of registrations) {
            registration.unregister().catch(() => {});
          }
        })
        .catch(() => {});
    }

    if (typeof caches !== "undefined") {
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .catch(() => {});
    }
  }, []);

  return null;
}
