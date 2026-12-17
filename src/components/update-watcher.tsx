"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  FIRST_CHECK_DELAY_MS,
  HANDLED_KEY,
  POLL_INTERVAL_MS,
  isNewBuild,
  shouldSilentReload,
} from "@/lib/update-check";

const CURRENT_BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID || "";

function sessionGet(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function sessionSet(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    /* private mode */
  }
}

function isTypingNow(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  return (
    el.tagName === "INPUT" ||
    el.tagName === "TEXTAREA" ||
    el.tagName === "SELECT" ||
    el.isContentEditable
  );
}

/**
 * Invisible freshness watcher for public pages. No UI at all.
 *
 * 1. Registers the service worker (network-first HTML), so entering the
 *    site shows the latest deployed version instead of a stale cache.
 * 2. Polls /version.json; if a newer build was published while the page
 *    is open, reloads silently once — only when the visitor returns to
 *    the tab or is idle at the top of the page, never mid-reading or
 *    while typing. A pending build is re-checked on every poll, focus,
 *    return-to-tab, and in-site navigation.
 */
export default function UpdateWatcher() {
  const pathname = usePathname();
  const pendingBuildRef = useRef<string | null>(null);
  const lastInteractionRef = useRef(0);
  const checkRef = useRef<((returnedFromHidden: boolean) => void) | null>(null);

  useEffect(() => {
    // Service worker: fresh HTML on entry. Public pages only — this
    // component is not rendered on /admin, and the worker itself also
    // ignores /admin requests.
    let registration: ServiceWorkerRegistration | undefined;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          registration = reg;
          void reg.update().catch(() => {});
        })
        .catch(() => {
          /* unsupported / dev without generated sw.js: site works as before */
        });
    }

    if (!CURRENT_BUILD_ID) return; // dev build: nothing to compare against
    lastInteractionRef.current = Date.now();

    const markInteraction = () => {
      lastInteractionRef.current = Date.now();
    };
    const events: (keyof WindowEventMap)[] = [
      "pointerdown",
      "keydown",
      "touchstart",
      "wheel",
    ];
    events.forEach((e) =>
      window.addEventListener(e, markInteraction, { passive: true }),
    );

    let cancelled = false;

    const maybeReload = (returnedFromHidden: boolean) => {
      const pending = pendingBuildRef.current;
      if (!pending) return;
      const ok = shouldSilentReload({
        returnedFromHidden,
        scrollY: window.scrollY,
        msSinceInteraction: Date.now() - lastInteractionRef.current,
        isTyping: isTypingNow(),
        isVisible: document.visibilityState === "visible",
        alreadyHandledFor: sessionGet(HANDLED_KEY),
        newBuildId: pending,
      });
      if (ok) {
        sessionSet(HANDLED_KEY, pending);
        window.location.reload();
      }
    };

    const check = async (returnedFromHidden: boolean) => {
      // Even without a version change, a pending build may have become
      // safe to apply (returned to tab / back at top / idle).
      maybeReload(returnedFromHidden);
      if (pendingBuildRef.current) return;
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { buildId?: unknown };
        if (isNewBuild(CURRENT_BUILD_ID, data?.buildId)) {
          pendingBuildRef.current = data.buildId;
          maybeReload(returnedFromHidden);
        }
      } catch {
        /* offline or mid-deploy: next poll retries */
      }
    };
    checkRef.current = (returned) => void check(returned);

    const first = window.setTimeout(() => void check(false), FIRST_CHECK_DELAY_MS);
    const interval = window.setInterval(() => {
      void registration?.update().catch(() => {});
      void check(false);
    }, POLL_INTERVAL_MS);

    let wasHidden = document.visibilityState === "hidden";
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        wasHidden = true;
      } else if (wasHidden) {
        wasHidden = false;
        void check(true);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    const onFocus = () => void check(false);
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      checkRef.current = null;
      window.clearTimeout(first);
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      events.forEach((e) => window.removeEventListener(e, markInteraction));
    };
  }, []);

  // In-site navigation is a safe moment to pick up a pending build:
  // the visitor just chose to move, and the new page starts at the top.
  const firstPathRef = useRef(true);
  useEffect(() => {
    if (firstPathRef.current) {
      firstPathRef.current = false;
      return;
    }
    if (
      pendingBuildRef.current &&
      sessionGet(HANDLED_KEY) !== pendingBuildRef.current &&
      !isTypingNow()
    ) {
      sessionSet(HANDLED_KEY, pendingBuildRef.current);
      window.location.reload();
      return;
    }
    checkRef.current?.(false);
  }, [pathname]);

  return null;
}
