/**
 * Pure logic for silently picking up a newer published build.
 *
 * No UI: visitors never see a banner or button. Two mechanisms keep the
 * site fresh (see components/update-watcher.tsx and scripts/sw-template.js):
 *  1. A service worker serves HTML network-first, so entering the site
 *     always shows the latest deployed version instead of a stale cache.
 *  2. Open pages poll /version.json; when a newer build exists they reload
 *     themselves once, only at a moment that cannot disturb the visitor.
 *
 * Every build is stamped with a unique id (scripts/build.mjs): embedded in
 * the page bundle and served at /version.json.
 */

export const POLL_INTERVAL_MS = 45_000;
export const FIRST_CHECK_DELAY_MS = 3_000;
/** Silent reload at top of page only after this much inactivity. */
export const IDLE_BEFORE_RELOAD_MS = 15_000;
export const HANDLED_KEY = "ofoq-handled-build";

/** True when `fetched` is a real build different from the one on screen. */
export function isNewBuild(
  currentBuildId: string | null | undefined,
  fetchedBuildId: unknown,
): fetchedBuildId is string {
  if (!currentBuildId) return false; // dev / unstamped build
  if (typeof fetchedBuildId !== "string" || fetchedBuildId.length === 0) {
    return false;
  }
  return fetchedBuildId !== currentBuildId;
}

export interface SilentReloadContext {
  /** The tab just came back from hidden to visible. */
  returnedFromHidden: boolean;
  scrollY: number;
  /** Milliseconds since the visitor last clicked/typed/touched/scrolled. */
  msSinceInteraction: number;
  /** True while focus is in an input/textarea/select/contentEditable. */
  isTyping: boolean;
  isVisible: boolean;
  /** Build id already silently reloaded for in this tab session, if any. */
  alreadyHandledFor: string | null | undefined;
  newBuildId: string;
}

/**
 * Reload silently only when it cannot disturb the visitor:
 *  - they just returned to the tab (scroll position is restored by the
 *    browser), or
 *  - they are at the top of the page and have been idle a while.
 * Never while typing, never mid-article while reading, never twice for
 * the same build (reload-loop guard). Otherwise defer: the pending build
 * is picked up on the next return-to-tab, navigation, or idle moment.
 */
export function shouldSilentReload(ctx: SilentReloadContext): boolean {
  if (!ctx.isVisible) return false;
  if (ctx.isTyping) return false;
  if (ctx.alreadyHandledFor === ctx.newBuildId) return false;
  if (ctx.returnedFromHidden) return true;
  if (ctx.scrollY > 80) return false;
  if (ctx.msSinceInteraction < IDLE_BEFORE_RELOAD_MS) return false;
  return true;
}
