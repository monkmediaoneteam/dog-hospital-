"use client";

import { useEffect, useRef } from "react";

export function useLiveSync(onChange: () => void, intervalMs = 4000) {
  const lastSeenRef = useRef<string | null>(null);
  const callbackRef = useRef(onChange);

  useEffect(() => {
    callbackRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let active = true;

    const checkSync = async () => {
      try {
        const res = await fetch("/api/sync", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data.lastUpdated) return;

        if (lastSeenRef.current === null) {
          lastSeenRef.current = data.lastUpdated;
        } else if (lastSeenRef.current !== data.lastUpdated) {
          lastSeenRef.current = data.lastUpdated;
          callbackRef.current();
        }
      } catch {
        // silent retry on next tick
      }
    };

    const id = setInterval(checkSync, intervalMs);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [intervalMs]);
}
