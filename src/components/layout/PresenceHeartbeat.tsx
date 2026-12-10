"use client";

import { useEffect } from "react";

export default function PresenceHeartbeat() {
  useEffect(() => {
    function ping() {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      fetch("/api/presence", { method: "POST" }).catch(() => {});
    }

    ping();
    const id = setInterval(ping, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") ping();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
