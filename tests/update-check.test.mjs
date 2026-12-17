// Tests for the silent update detection logic (no UI).
// Run: node tests/update-check.test.mjs   (Node >= 22 strips TS types)
import assert from "node:assert";
import { readFileSync } from "node:fs";
import {
  IDLE_BEFORE_RELOAD_MS,
  isNewBuild,
  shouldSilentReload,
} from "../src/lib/update-check.ts";

let passed = 0;
const ok = (name) => {
  passed++;
  console.log(`ok - ${name}`);
};

// isNewBuild
assert.strictEqual(isNewBuild("build-a", "build-b"), true);
assert.strictEqual(isNewBuild("build-a", "build-a"), false, "same build");
assert.strictEqual(isNewBuild("", "build-b"), false, "dev build");
assert.strictEqual(isNewBuild(null, "build-b"), false);
assert.strictEqual(isNewBuild("build-a", undefined), false, "bad payload");
assert.strictEqual(isNewBuild("build-a", ""), false, "empty payload");
assert.strictEqual(isNewBuild("build-a", 42), false, "non-string payload");
ok("isNewBuild: new/same/dev/invalid");

// shouldSilentReload
const base = {
  returnedFromHidden: false,
  scrollY: 0,
  msSinceInteraction: IDLE_BEFORE_RELOAD_MS + 1,
  isTyping: false,
  isVisible: true,
  alreadyHandledFor: null,
  newBuildId: "build-b",
};
assert.strictEqual(shouldSilentReload(base), true, "idle at top of page");
assert.strictEqual(
  shouldSilentReload({ ...base, returnedFromHidden: true, scrollY: 2400, msSinceInteraction: 0 }),
  true,
  "returning to the tab reloads even mid-article (scroll restored)",
);
assert.strictEqual(
  shouldSilentReload({ ...base, scrollY: 600 }),
  false,
  "mid-article reading: defer, never interrupt",
);
assert.strictEqual(
  shouldSilentReload({ ...base, isTyping: true }),
  false,
  "typing in search: defer",
);
assert.strictEqual(
  shouldSilentReload({ ...base, returnedFromHidden: true, isTyping: true }),
  false,
  "typing wins even on return to tab",
);
assert.strictEqual(
  shouldSilentReload({ ...base, msSinceInteraction: 1_000 }),
  false,
  "recent interaction at top: wait for idle",
);
assert.strictEqual(
  shouldSilentReload({ ...base, isVisible: false }),
  false,
  "hidden tab waits for return",
);
assert.strictEqual(
  shouldSilentReload({ ...base, alreadyHandledFor: "build-b" }),
  false,
  "loop guard: once per build",
);
assert.strictEqual(
  shouldSilentReload({ ...base, alreadyHandledFor: "build-a" }),
  true,
  "a different newer build may reload again",
);
ok("shouldSilentReload: return-to-tab / idle-top only, reading+typing+loop guards");

// Service worker template: network-first HTML, admin excluded, no UI hooks
const sw = readFileSync(new URL("../scripts/sw-template.js", import.meta.url), "utf8");
assert.ok(sw.includes('request.mode === "navigate"'), "navigations handled");
assert.ok(sw.includes("networkFirst"), "HTML is network-first");
assert.ok(sw.includes('url.pathname.startsWith("/admin")'), "admin excluded");
assert.ok(sw.includes('url.pathname === "/version.json"'), "version marker bypassed");
assert.ok(sw.includes("skipWaiting") && sw.includes("clients.claim"), "clean SW updates");
assert.ok(sw.includes("__BUILD_ID__"), "build id stamped per deploy");
ok("service worker template: network-first, admin excluded, versioned caches");

console.log(`\n${passed}/3 test groups passed`);
