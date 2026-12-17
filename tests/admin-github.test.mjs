// Mocked-fetch tests for the admin GitHub Contents API layer.
// Run: node tests/admin-github.test.mjs   (Node >= 22 strips TS types)
import assert from "node:assert";
import {
  AdminError,
  decodeBase64Utf8,
  deleteFile,
  encodeBase64Utf8,
  getJsonFile,
  putJsonFile,
  slugify,
  validateToken,
} from "../src/lib/admin-github.ts";

let passed = 0;
const ok = (name) => {
  passed++;
  console.log(`ok - ${name}`);
};

// 1. Arabic base64 round-trip
const arabic = "أفق المعرفة — المعرفة تبدأ بفكرة «وليد الحربي» ١٢٣";
assert.strictEqual(decodeBase64Utf8(encodeBase64Utf8(arabic)), arabic);
assert.strictEqual(
  Buffer.from(encodeBase64Utf8(arabic), "base64").toString("utf8"),
  arabic,
);
// GitHub wraps base64 with newlines
const wrapped = encodeBase64Utf8(arabic).replace(/(.{10})/g, "$1\n");
assert.strictEqual(decodeBase64Utf8(wrapped), arabic);
ok("Arabic base64 round-trip (incl. GitHub newline wrapping)");

// 2. slugify transliteration
assert.strictEqual(slugify("الذكاء الاصطناعي في حياتنا"), "althka-alastnaay-fy-hyatna");
assert.strictEqual(slugify("Hello World! 2026"), "hello-world-2026");
assert.strictEqual(slugify("!!!"), "article");
ok("slugify Arabic/English titles");

function mockFetch(handler) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url, init });
    const { status = 200, body = {} } = handler(url, init);
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body,
    };
  };
  fn.calls = calls;
  return fn;
}

// 3. validateToken accepts owner, rejects others, Arabic 401
let fetchFn = mockFetch(() => ({ body: { login: "waleed493" } }));
assert.deepStrictEqual(await validateToken("tok", fetchFn), { login: "waleed493" });
assert.strictEqual(fetchFn.calls[0].url, "https://api.github.com/user");
assert.strictEqual(
  fetchFn.calls[0].init.headers.Authorization,
  "Bearer tok",
);
assert.strictEqual(
  fetchFn.calls[0].init.headers.Accept,
  "application/vnd.github+json",
);
fetchFn = mockFetch(() => ({ body: { login: "someone-else" } }));
await assert.rejects(() => validateToken("tok", fetchFn), AdminError);
fetchFn = mockFetch(() => ({ status: 401 }));
await assert.rejects(
  () => validateToken("bad", fetchFn),
  (e) => e instanceof AdminError && e.status === 401 && /الرمز/.test(e.message),
);
ok("validateToken owner-only + Arabic errors");

// 4. getJsonFile decodes Arabic JSON and returns sha
const settings = { siteName: "أفق المعرفة", social: { linkedin: "https://x" } };
fetchFn = mockFetch(() => ({
  body: { content: encodeBase64Utf8(JSON.stringify(settings)), sha: "abc123" },
}));
const got = await getJsonFile("tok", "content/settings.json", fetchFn);
assert.deepStrictEqual(got.data, settings);
assert.strictEqual(got.sha, "abc123");
assert.ok(
  fetchFn.calls[0].url.endsWith(
    "/repos/waleed493/waleed493.github.io/contents/content/settings.json?ref=main",
  ),
);
ok("getJsonFile Arabic decode + sha + URL");

// 5. PUT create: no sha field; PUT update: sha present; Arabic content
fetchFn = mockFetch(() => ({ body: { content: { sha: "newsha" } } }));
const article = { title: "مقال جديد", content: "محتوى عربي" };
const sha = await putJsonFile(
  "tok",
  "content/articles/new.json",
  article,
  "إضافة مقال: مقال جديد",
  undefined,
  fetchFn,
);
assert.strictEqual(sha, "newsha");
let body = JSON.parse(fetchFn.calls[0].init.body);
assert.strictEqual(fetchFn.calls[0].init.method, "PUT");
assert.strictEqual(body.branch, "main");
assert.strictEqual(body.message, "إضافة مقال: مقال جديد");
assert.ok(!("sha" in body), "create must omit sha");
assert.deepStrictEqual(JSON.parse(decodeBase64Utf8(body.content)), article);

fetchFn = mockFetch(() => ({ body: { content: { sha: "sha2" } } }));
await putJsonFile("tok", "content/settings.json", settings, "تعديل", "oldsha", fetchFn);
body = JSON.parse(fetchFn.calls[0].init.body);
assert.strictEqual(body.sha, "oldsha");
ok("putJsonFile create/update shapes + sha handling");

// 6. DELETE carries sha + branch; 409 maps to Arabic conflict message
fetchFn = mockFetch(() => ({ body: {} }));
await deleteFile("tok", "content/articles/x.json", "delsha", "حذف مقال", fetchFn);
body = JSON.parse(fetchFn.calls[0].init.body);
assert.strictEqual(fetchFn.calls[0].init.method, "DELETE");
assert.deepStrictEqual(body, { message: "حذف مقال", sha: "delsha", branch: "main" });

fetchFn = mockFetch(() => ({ status: 409 }));
await assert.rejects(
  () => putJsonFile("tok", "content/settings.json", {}, "x", "s", fetchFn),
  (e) => e.status === 409 && /تعارض/.test(e.message),
);
fetchFn = mockFetch(() => ({ status: 403 }));
await assert.rejects(
  () => getJsonFile("tok", "content/settings.json", fetchFn),
  (e) => e.status === 403 && /Contents/.test(e.message),
);
ok("deleteFile shape + 409/403 Arabic errors");

console.log(`\n${passed}/6 test groups passed`);
