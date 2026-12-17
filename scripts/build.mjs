// Build wrapper: stamps every build with a unique id so open visitor
// pages can detect that a newer version was published.
//
// The same id is (a) written to public/version.json, which Next copies to
// out/version.json, and (b) embedded in the client bundle as
// NEXT_PUBLIC_BUILD_ID. The public site polls /version.json (no-store)
// and, when the ids differ, offers the visitor the new content instead of
// leaving them on a stale cached page.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const buildId =
  process.env.NEXT_PUBLIC_BUILD_ID ||
  `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;

writeFileSync(
  join(root, "public", "version.json"),
  JSON.stringify({ buildId, builtAt: new Date().toISOString() }) + "\n",
);

// Stamp the service worker with the same build id so each deploy gets
// fresh versioned caches and old ones are purged on activation.
const swTemplate = readFileSync(join(root, "scripts", "sw-template.js"), "utf8");
writeFileSync(
  join(root, "public", "sw.js"),
  swTemplate.replaceAll("__BUILD_ID__", buildId),
);

console.log(`[build] build id: ${buildId}`);

const nextBin = join(root, "node_modules", "next", "dist", "bin", "next");
const result = spawnSync(process.execPath, [nextBin, "build"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_BUILD_ID: buildId },
});

process.exit(result.status ?? 1);
