/**
 * Username + password login for the private /admin dashboard.
 *
 * Static hosting has no server, so the GitHub token cannot be hidden in
 * code. Instead, on first setup the owner chooses a username + password
 * and pastes his GitHub token once; the token is encrypted in his browser
 * with a key derived from the password (PBKDF2-HMAC-SHA-256 -> AES-GCM)
 * and only the ciphertext is kept in localStorage. The password itself is
 * never stored or sent anywhere. Later visits ask only for username +
 * password, decrypt the token locally, and validate it against GitHub.
 */

export const AUTH_STORAGE_KEY = "ofoq-admin-auth";
const PBKDF2_ITERATIONS = 310_000;

export interface StoredAuth {
  username: string;
  salt: string; // base64, 16 random bytes
  iv: string; // base64, 12 random bytes
  ciphertext: string; // base64 AES-GCM ciphertext of the GitHub token
}

export class AuthError extends Error {}

const GENERIC_ERROR = "اسم المستخدم أو كلمة المرور غير صحيحة. حاول مرة أخرى.";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveKey(
  password: string,
  salt: Uint8Array,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Encrypt the GitHub token under a key derived from the password. */
export async function encryptToken(
  username: string,
  password: string,
  token: string,
): Promise<StoredAuth> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt);
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: iv as BufferSource,
      // Bind the ciphertext to the username so it cannot be replayed
      // under a different name.
      additionalData: new TextEncoder().encode(username) as BufferSource,
    },
    key,
    new TextEncoder().encode(token),
  );
  return {
    username,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

/**
 * Decrypt the stored token. Throws AuthError with a generic Arabic message
 * for a wrong username or password (without revealing which).
 */
export async function decryptToken(
  stored: StoredAuth,
  username: string,
  password: string,
): Promise<string> {
  try {
    if (username.trim() !== stored.username) throw new Error("mismatch");
    const key = await deriveKey(password, base64ToBytes(stored.salt));
    const plain = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: base64ToBytes(stored.iv) as BufferSource,
        additionalData: new TextEncoder().encode(stored.username) as BufferSource,
      },
      key,
      base64ToBytes(stored.ciphertext) as BufferSource,
    );
    return new TextDecoder().decode(plain);
  } catch {
    throw new AuthError(GENERIC_ERROR);
  }
}

export function loadStoredAuth(): StoredAuth | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAuth>;
    if (
      typeof parsed.username === "string" &&
      typeof parsed.salt === "string" &&
      typeof parsed.iv === "string" &&
      typeof parsed.ciphertext === "string"
    ) {
      return parsed as StoredAuth;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredAuth(auth: StoredAuth): void {
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
}

export function clearStoredAuth(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
