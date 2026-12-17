/**
 * Client-side GitHub Contents API layer for the private /admin dashboard.
 *
 * The site is a static GitHub Pages export with no server, so the admin
 * talks to GitHub directly from the owner's browser using a fine-grained
 * personal access token that never leaves that browser (sessionStorage by
 * default, localStorage only if the owner ticks "remember me").
 *
 * All content lives as files on branch `main` of the public repo; every
 * save is a commit, and the deploy workflow rebuilds the site from it.
 */

export const ADMIN_OWNER = "waleed493";
export const ADMIN_REPO = "waleed493.github.io";
export const ADMIN_BRANCH = "main";
export const REQUIRED_LOGIN = "waleed493";

const API = "https://api.github.com";

export class AdminError extends Error {
  status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.status = status;
  }
}

/** UTF-8 safe base64 encode (Arabic text included). */
export function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** UTF-8 safe base64 decode; GitHub wraps content with newlines. */
export function decodeBase64Utf8(b64: string): string {
  const binary = atob(b64.replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function arabicError(status: number, fallback?: string): string {
  switch (status) {
    case 401:
      return "الرمز غير صحيح أو انتهت صلاحيته. أنشئ رمزًا جديدًا من GitHub والصقه هنا.";
    case 403:
      return "GitHub رفض الطلب: تأكد أن الرمز له صلاحية Contents: Read and write على مستودع waleed493.github.io فقط، وأنك لم تتجاوز حد الطلبات.";
    case 404:
      return "لم يتم العثور على الملف أو المستودع. تأكد أن الرمز يشمل مستودع waleed493.github.io.";
    case 409:
      return "حدث تعارض: الملف تغيّر على GitHub منذ فتحته. حدّث الصفحة وحاول مرة أخرى.";
    case 422:
      return "GitHub رفض البيانات المرسلة. تأكد من الحقول وحاول مرة أخرى.";
    default:
      return fallback || `حدث خطأ غير متوقع من GitHub (رمز ${status}). حاول مرة أخرى.`;
  }
}

type FetchFn = typeof fetch;

async function gh(
  token: string,
  path: string,
  init: RequestInit = {},
  fetchFn: FetchFn = fetch,
): Promise<Response> {
  let res: Response;
  try {
    res = await fetchFn(`${API}${path}`, {
      ...init,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers || {}),
      },
    });
  } catch {
    throw new AdminError("تعذّر الاتصال بـ GitHub. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.");
  }
  if (!res.ok) {
    throw new AdminError(arabicError(res.status), res.status);
  }
  return res;
}

/** Validate the token and require it belongs to the site owner. */
export async function validateToken(
  token: string,
  fetchFn: FetchFn = fetch,
): Promise<{ login: string }> {
  const res = await gh(token, "/user", {}, fetchFn);
  const user = (await res.json()) as { login?: string };
  if (!user.login) {
    throw new AdminError("لم يتمكن GitHub من التعرف على صاحب الرمز.");
  }
  if (user.login !== REQUIRED_LOGIN) {
    throw new AdminError(
      `هذا الرمز يعود لحساب «${user.login}» وليس حساب صاحب الموقع. لوحة التحكم خاصة بصاحب الموقع فقط.`,
      403,
    );
  }
  return { login: user.login };
}

export interface RepoFile<T> {
  data: T;
  sha: string;
  path: string;
}

function contentsPath(path: string): string {
  return `/repos/${ADMIN_OWNER}/${ADMIN_REPO}/contents/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

/** Read and JSON-parse one file from branch main. */
export async function getJsonFile<T>(
  token: string,
  path: string,
  fetchFn: FetchFn = fetch,
): Promise<RepoFile<T>> {
  const res = await gh(
    token,
    `${contentsPath(path)}?ref=${ADMIN_BRANCH}`,
    {},
    fetchFn,
  );
  const body = (await res.json()) as { content?: string; sha?: string };
  if (!body.content || !body.sha) {
    throw new AdminError(`تعذّرت قراءة الملف ${path} من GitHub.`);
  }
  let data: T;
  try {
    data = JSON.parse(decodeBase64Utf8(body.content)) as T;
  } catch {
    throw new AdminError(`الملف ${path} في المستودع ليس JSON صالحًا.`);
  }
  return { data, sha: body.sha, path };
}

export interface DirEntry {
  name: string;
  path: string;
  sha: string;
  type: string;
}

/** List a directory on branch main. */
export async function listDir(
  token: string,
  path: string,
  fetchFn: FetchFn = fetch,
): Promise<DirEntry[]> {
  const res = await gh(
    token,
    `${contentsPath(path)}?ref=${ADMIN_BRANCH}`,
    {},
    fetchFn,
  );
  const body = (await res.json()) as DirEntry[];
  return Array.isArray(body) ? body : [];
}

/**
 * Create or update a JSON file. Pass `sha` when updating an existing file;
 * omit it when creating a new one. Returns the new blob sha.
 */
export async function putJsonFile(
  token: string,
  path: string,
  data: unknown,
  message: string,
  sha?: string,
  fetchFn: FetchFn = fetch,
): Promise<string> {
  const text = JSON.stringify(data, null, 2) + "\n";
  const payload: Record<string, unknown> = {
    message,
    content: encodeBase64Utf8(text),
    branch: ADMIN_BRANCH,
  };
  if (sha) payload.sha = sha;
  const res = await gh(
    token,
    contentsPath(path),
    { method: "PUT", body: JSON.stringify(payload) },
    fetchFn,
  );
  const body = (await res.json()) as { content?: { sha?: string } };
  return body.content?.sha || "";
}

/** Delete a file; `sha` is required by the API. */
export async function deleteFile(
  token: string,
  path: string,
  sha: string,
  message: string,
  fetchFn: FetchFn = fetch,
): Promise<void> {
  await gh(
    token,
    contentsPath(path),
    {
      method: "DELETE",
      body: JSON.stringify({ message, sha, branch: ADMIN_BRANCH }),
    },
    fetchFn,
  );
}

/** Transliterate an Arabic (or mixed) title into a URL slug. */
export function slugify(title: string): string {
  const map: Record<string, string> = {
    ا: "a", أ: "a", إ: "i", آ: "a", ب: "b", ت: "t", ث: "th", ج: "j",
    ح: "h", خ: "kh", د: "d", ذ: "th", ر: "r", ز: "z", س: "s", ش: "sh",
    ص: "s", ض: "d", ط: "t", ظ: "z", ع: "a", غ: "gh", ف: "f", ق: "q",
    ك: "k", ل: "l", م: "m", ن: "n", ه: "h", ة: "a", و: "w", ي: "y",
    ى: "a", ئ: "y", ؤ: "w", ء: "", "٠": "0", "١": "1", "٢": "2",
    "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  };
  const out = title
    .toLowerCase()
    .split("")
    .map((ch) => map[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return out || "article";
}
