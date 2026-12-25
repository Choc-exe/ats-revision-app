"use client";

import { useEffect } from "react";

/** Active la lecture hors ligne (sur le site en ligne seulement, pas pendant le développement). */
export default function OfflineSupport() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
