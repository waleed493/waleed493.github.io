// Tests for username+password admin auth crypto (WebCrypto in Node).
// Run: node tests/admin-auth.test.mjs   (Node >= 22 strips TS types)
import assert from "node:assert";
import { AuthError, decryptToken, encryptToken } from "../src/lib/admin-auth.ts";

let passed = 0;
const ok = (name) => {
  passed++;
  console.log(`ok - ${name}`);
};

const username = "waleed";
const password = "كلمة-مرور-قوية-123";
const token = "github_pat_exampletokenvalue";

// 1. Round-trip: encrypt then decrypt with correct credentials
const stored = await encryptToken(username, password, token);
assert.deepStrictEqual(Object.keys(stored).sort(), [
  "ciphertext",
  "iv",
  "salt",
  "username",
]);
assert.strictEqual(stored.username, username);
assert.strictEqual(Buffer.from(stored.salt, "base64").length, 16);
assert.strictEqual(Buffer.from(stored.iv, "base64").length, 12);
assert.ok(!stored.ciphertext.includes(token), "ciphertext must not contain token");
assert.strictEqual(await decryptToken(stored, username, password), token);
ok("encrypt/decrypt round-trip, blob shape, salt/iv sizes");

// 2. Random salt/iv: same input encrypts differently each time
const stored2 = await encryptToken(username, password, token);
assert.notStrictEqual(stored.salt, stored2.salt);
assert.notStrictEqual(stored.iv, stored2.iv);
assert.notStrictEqual(stored.ciphertext, stored2.ciphertext);
assert.strictEqual(await decryptToken(stored2, username, password), token);
ok("random salt and IV per encryption");

// 3. Wrong password fails with generic Arabic error
await assert.rejects(
  () => decryptToken(stored, username, "wrong-password"),
  (e) => e instanceof AuthError && /اسم المستخدم أو كلمة المرور/.test(e.message),
);
ok("wrong password rejected generically");

// 4. Wrong username fails with the same generic error
await assert.rejects(
  () => decryptToken(stored, "someone-else", password),
  (e) => e instanceof AuthError && /اسم المستخدم أو كلمة المرور/.test(e.message),
);
ok("wrong username rejected generically");

// 5. Tampered ciphertext fails
const tampered = {
  ...stored,
  ciphertext: Buffer.from("tampered-ciphertext-bytes!").toString("base64"),
};
await assert.rejects(() => decryptToken(tampered, username, password), AuthError);
ok("tampered ciphertext rejected");

// 6. Password change flow: decrypt with old, re-encrypt with new
const recovered = await decryptToken(stored, username, password);
const reStored = await encryptToken(username, "new-password-456", recovered);
assert.strictEqual(
  await decryptToken(reStored, username, "new-password-456"),
  token,
);
await assert.rejects(() => decryptToken(reStored, username, password), AuthError);
ok("password change re-encryption");

console.log(`\n${passed}/6 test groups passed`);
