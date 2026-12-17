"use client";

/**
 * Private admin dashboard for «أفق المعرفة» (route /admin, not linked from
 * the public site, noindex). Static hosting has no server, so the owner
 * signs in with a username + password he chooses; his GitHub token is
 * encrypted with that password in his browser (see lib/admin-auth) and
 * all reads/writes go to the GitHub Contents API on branch main. Every
 * save is a commit; the deploy workflow rebuilds the public site.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Article, Category, PageDoc, SiteSettings } from "@/lib/types";
import {
  AdminError,
  deleteFile,
  getJsonFile,
  listDir,
  putJsonFile,
  slugify,
  validateToken,
} from "@/lib/admin-github";
import {
  AuthError,
  clearStoredAuth,
  decryptToken,
  encryptToken,
  loadStoredAuth,
  saveStoredAuth,
} from "@/lib/admin-auth";

const TOKEN_KEY = "ofoq-admin-token";
const SAVED_MSG =
  "تم الحفظ في GitHub بنجاح. بيظهر المحتوى الجديد للزوار تلقائيًا خلال دقيقة أو دقيقتين تقريبًا، بدون ما يحدّثون الصفحة.";

interface ArticleEntry {
  article: Article;
  path: string;
  sha: string;
}
interface FileState<T> {
  data: T;
  sha: string;
}
type View = "dashboard" | "articles" | "categories" | "pages" | "settings";

const today = () => new Date().toISOString().slice(0, 10);

export default function AdminDashboard() {
  const [token, setToken] = useState("");
  const [login, setLogin] = useState("");
  const [hasAuth, setHasAuth] = useState(false);
  const [booting, setBooting] = useState(true);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>("dashboard");
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [articles, setArticles] = useState<ArticleEntry[]>([]);
  const [categories, setCategories] = useState<FileState<Category[]> | null>(null);
  const [pages, setPages] = useState<FileState<PageDoc[]> | null>(null);
  const [settings, setSettings] = useState<FileState<SiteSettings> | null>(null);

  const [editing, setEditing] = useState<ArticleEntry | "new" | null>(null);

  const showError = (e: unknown) =>
    setMsg({
      kind: "err",
      text:
        e instanceof AdminError || e instanceof AuthError
          ? e.message
          : "حدث خطأ غير متوقع. حاول مرة أخرى.",
    });

  const loadAll = useCallback(async (tok: string) => {
    const [dir, cats, pgs, sets] = await Promise.all([
      listDir(tok, "content/articles"),
      getJsonFile<Category[]>(tok, "content/categories.json"),
      getJsonFile<PageDoc[]>(tok, "content/pages.json"),
      getJsonFile<SiteSettings>(tok, "content/settings.json"),
    ]);
    const files = dir.filter((f) => f.type === "file" && f.name.endsWith(".json"));
    const entries = await Promise.all(
      files.map(async (f) => {
        const file = await getJsonFile<Article>(tok, f.path);
        return { article: file.data, path: f.path, sha: file.sha };
      }),
    );
    entries.sort(
      (a, b) => +new Date(b.article.publishedAt) - +new Date(a.article.publishedAt),
    );
    setArticles(entries);
    setCategories({ data: cats.data, sha: cats.sha });
    setPages({ data: pgs.data, sha: pgs.sha });
    setSettings({ data: sets.data, sha: sets.sha });
  }, []);

  /** Validate token, load content, open dashboard, keep token for session. */
  const openDashboard = useCallback(
    async (tok: string) => {
      const user = await validateToken(tok);
      await loadAll(tok);
      setToken(tok);
      setLogin(user.login);
      try {
        sessionStorage.setItem(TOKEN_KEY, tok);
      } catch {
        /* storage unavailable; token lives in memory for this visit */
      }
    },
    [loadAll],
  );

  const withBusy = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  };

  /** First-time setup: validate token, encrypt it under the password. */
  const setup = (username: string, password: string, tok: string) =>
    withBusy(async () => {
      await validateToken(tok);
      const stored = await encryptToken(username.trim(), password, tok);
      saveStoredAuth(stored);
      setHasAuth(true);
      await openDashboard(tok);
    });

  /** Returning login: decrypt token with username + password, validate. */
  const passwordLogin = (username: string, password: string) =>
    withBusy(async () => {
      const stored = loadStoredAuth();
      if (!stored) {
        setHasAuth(false);
        throw new AuthError("لا توجد بيانات دخول محفوظة على هذا الجهاز. أكمل الإعداد أولًا.");
      }
      const tok = await decryptToken(stored, username, password);
      try {
        await openDashboard(tok);
      } catch (e) {
        if (e instanceof AdminError && e.status === 401) {
          throw new AuthError(
            "رمز GitHub المحفوظ لم يعد صالحًا (ربما انتهت صلاحيته). اختر «إعداد جديد / نسيت كلمة المرور» وأنشئ رمزًا جديدًا.",
          );
        }
        throw e;
      }
    });

  const resetAuth = () => {
    if (
      !window.confirm(
        "سيتم حذف بيانات الدخول المحفوظة على هذا الجهاز، وستحتاج لإدخال رمز GitHub من جديد. متابعة؟",
      )
    )
      return;
    clearStoredAuth();
    setHasAuth(false);
    setMsg(null);
  };

  useEffect(() => {
    (async () => {
      setHasAuth(!!loadStoredAuth());
      let saved = "";
      try {
        saved = sessionStorage.getItem(TOKEN_KEY) || "";
        // Remove any plaintext token saved by the previous login version.
        localStorage.removeItem(TOKEN_KEY);
      } catch {
        saved = "";
      }
      if (saved) {
        try {
          await openDashboard(saved);
        } catch {
          try {
            sessionStorage.removeItem(TOKEN_KEY);
          } catch {
            /* ignore */
          }
        }
      }
      setBooting(false);
    })();
  }, [openDashboard]);

  const logout = () => {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    setToken("");
    setLogin("");
    setArticles([]);
    setCategories(null);
    setPages(null);
    setSettings(null);
    setEditing(null);
    setMsg(null);
  };

  /** Change password: verify current by decrypting, re-encrypt token. */
  const changePassword = (current: string, next: string) =>
    withBusy(async () => {
      const stored = loadStoredAuth();
      if (!stored) throw new AuthError("لا توجد بيانات دخول محفوظة على هذا الجهاز.");
      const tok = await decryptToken(stored, stored.username, current);
      if (tok !== token) throw new AuthError("كلمة المرور الحالية غير صحيحة.");
      saveStoredAuth(await encryptToken(stored.username, next, tok));
      setMsg({ kind: "ok", text: "تم تغيير كلمة المرور بنجاح." });
    });

  const deleteDeviceData = () => {
    if (
      !window.confirm(
        "سيتم حذف بيانات الدخول المشفرة من هذا الجهاز وتسجيل خروجك. ستحتاج لإعداد الدخول من جديد برمز GitHub. متابعة؟",
      )
    )
      return;
    clearStoredAuth();
    setHasAuth(false);
    logout();
  };

  /** Run a save operation with busy state + standard success message. */
  const run = async (fn: () => Promise<void>, okText = SAVED_MSG) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
      setMsg({ kind: "ok", text: okText });
      return true;
    } catch (e) {
      showError(e);
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (booting) {
    return (
      <div className="admin-shell">
        <div className="admin-card admin-login">
          <h1>لوحة تحكم أفق المعرفة</h1>
          <p className="admin-hint">جارٍ التحقق من جلسة الدخول…</p>
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <LoginScreen
        busy={busy}
        msg={msg}
        hasAuth={hasAuth}
        onSetup={setup}
        onLogin={passwordLogin}
        onReset={resetAuth}
      />
    );
  }

  const published = articles.filter((a) => a.article.status === "published").length;
  const drafts = articles.length - published;

  return (
    <div className="admin-shell">
      <div className="admin-top">
        <h1>لوحة تحكم أفق المعرفة</h1>
        <span className="admin-badge">مسجّل الدخول: {login}</span>
        <span className="spacer" />
        <a className="admin-btn ghost small" href="/" target="_blank" rel="noopener noreferrer">
          عرض الموقع
        </a>
        <button className="admin-btn ghost small" onClick={logout}>
          تسجيل الخروج
        </button>
      </div>

      {msg && <div className={`admin-msg ${msg.kind}`}>{msg.text}</div>}

      <nav className="admin-tabs">
        {(
          [
            ["dashboard", "الرئيسية"],
            ["articles", "المقالات"],
            ["categories", "الأقسام"],
            ["pages", "الصفحات"],
            ["settings", "الإعدادات"],
          ] as [View, string][]
        ).map(([v, label]) => (
          <button
            key={v}
            className={view === v ? "active" : ""}
            onClick={() => {
              setView(v);
              setEditing(null);
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {view === "dashboard" && (
        <div className="admin-card">
          <div className="admin-stats">
            <div className="admin-stat"><b>{articles.length}</b><span>كل المقالات</span></div>
            <div className="admin-stat"><b>{published}</b><span>منشورة</span></div>
            <div className="admin-stat"><b>{drafts}</b><span>مسودات</span></div>
            <div className="admin-stat"><b>{categories?.data.length ?? 0}</b><span>الأقسام</span></div>
            <div className="admin-stat"><b>{pages?.data.length ?? 0}</b><span>الصفحات</span></div>
          </div>
          <p className="admin-hint" style={{ marginTop: 18 }}>
            هذه الأرقام حقيقية من ملفات موقعك في GitHub. أي تعديل تحفظه هنا يُرفع
            إلى المستودع ويظهر للزوار تلقائيًا خلال دقيقة أو دقيقتين، بدون ما
            يحتاجون يحدّثون الصفحة.
          </p>
          <div className="admin-actions">
            <button
              className="admin-btn gold"
              onClick={() => {
                setView("articles");
                setEditing("new");
              }}
            >
              + مقال جديد
            </button>
          </div>
          <AccountSecurity
            busy={busy}
            onChangePassword={changePassword}
            onDeleteDeviceData={deleteDeviceData}
          />
        </div>
      )}

      {view === "articles" && !editing && (
        <ArticleList
          entries={articles}
          categories={categories?.data ?? []}
          busy={busy}
          onNew={() => setEditing("new")}
          onEdit={(e) => setEditing(e)}
          onTogglePublish={(e) =>
            run(async () => {
              const next: Article = {
                ...e.article,
                status: e.article.status === "published" ? "draft" : "published",
                updatedAt: new Date().toISOString(),
              };
              const sha = await putJsonFile(
                token,
                e.path,
                next,
                next.status === "published"
                  ? `نشر مقال: ${next.title}`
                  : `إلغاء نشر مقال: ${next.title}`,
                e.sha,
              );
              setArticles((prev) =>
                prev.map((x) => (x.path === e.path ? { ...x, article: next, sha } : x)),
              );
            })
          }
          onDelete={(e) => {
            if (!window.confirm(`حذف المقال «${e.article.title}» نهائيًا؟`)) return;
            run(async () => {
              await deleteFile(token, e.path, e.sha, `حذف مقال: ${e.article.title}`);
              setArticles((prev) => prev.filter((x) => x.path !== e.path));
            });
          }}
        />
      )}

      {view === "articles" && editing && (
        <ArticleEditor
          entry={editing === "new" ? null : editing}
          categories={categories?.data ?? []}
          existingSlugs={articles.map((a) => a.article.slug)}
          busy={busy}
          onCancel={() => setEditing(null)}
          onSave={async (article, original) => {
            const ok = await run(async () => {
              const path = `content/articles/${article.slug}.json`;
              if (!original) {
                const sha = await putJsonFile(
                  token,
                  path,
                  article,
                  `إضافة مقال: ${article.title}`,
                );
                setArticles((prev) => [{ article, path, sha }, ...prev]);
              } else if (original.path === path) {
                const sha = await putJsonFile(
                  token,
                  path,
                  article,
                  `تعديل مقال: ${article.title}`,
                  original.sha,
                );
                setArticles((prev) =>
                  prev.map((x) => (x.path === path ? { article, path, sha } : x)),
                );
              } else {
                // Slug changed: create the new file, then remove the old one.
                const sha = await putJsonFile(
                  token,
                  path,
                  article,
                  `تعديل مقال: ${article.title}`,
                );
                await deleteFile(
                  token,
                  original.path,
                  original.sha,
                  `حذف ملف المقال القديم: ${original.article.title}`,
                );
                setArticles((prev) =>
                  prev.map((x) => (x.path === original.path ? { article, path, sha } : x)),
                );
              }
            });
            if (ok) setEditing(null);
          }}
        />
      )}

      {view === "categories" && categories && (
        <CategoriesEditor
          state={categories}
          articles={articles.map((a) => a.article)}
          busy={busy}
          onSave={(next) =>
            run(async () => {
              const sha = await putJsonFile(
                token,
                "content/categories.json",
                next,
                "تعديل أقسام المدونة",
                categories.sha,
              );
              setCategories({ data: next, sha });
            })
          }
        />
      )}

      {view === "pages" && pages && (
        <PagesEditor
          state={pages}
          busy={busy}
          onSave={(next) =>
            run(async () => {
              const sha = await putJsonFile(
                token,
                "content/pages.json",
                next,
                "تعديل صفحات الموقع",
                pages.sha,
              );
              setPages({ data: next, sha });
            })
          }
        />
      )}

      {view === "settings" && settings && (
        <SettingsEditor
          state={settings}
          busy={busy}
          onSave={(next) =>
            run(async () => {
              const sha = await putJsonFile(
                token,
                "content/settings.json",
                next,
                "تعديل إعدادات الموقع",
                settings.sha,
              );
              setSettings({ data: next, sha });
            })
          }
        />
      )}
    </div>
  );
}

function LoginScreen({
  busy,
  msg,
  hasAuth,
  onSetup,
  onLogin,
  onReset,
}: {
  busy: boolean;
  msg: { kind: "ok" | "err"; text: string } | null;
  hasAuth: boolean;
  onSetup: (username: string, password: string, token: string) => void;
  onLogin: (username: string, password: string) => void;
  onReset: () => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [tokenValue, setTokenValue] = useState("");
  const [localErr, setLocalErr] = useState("");

  const submitSetup = () => {
    if (username.trim().length < 3) {
      setLocalErr("اختر اسم مستخدم من 3 أحرف على الأقل.");
      return;
    }
    if (password.length < 8) {
      setLocalErr("اختر كلمة مرور قوية من 8 أحرف على الأقل.");
      return;
    }
    if (password !== confirm) {
      setLocalErr("كلمتا المرور غير متطابقتين.");
      return;
    }
    setLocalErr("");
    onSetup(username, password, tokenValue.trim());
  };

  const submitLogin = () => {
    setLocalErr("");
    onLogin(username, password);
  };

  return (
    <div className="admin-shell">
      <div className="admin-card admin-login">
        <h1>لوحة تحكم أفق المعرفة</h1>
        {hasAuth ? (
          <p>هذه اللوحة خاصة بصاحب الموقع فقط. سجّل دخولك باسم المستخدم وكلمة المرور.</p>
        ) : (
          <p>
            هذه اللوحة خاصة بصاحب الموقع فقط. في أول مرة اختر اسم مستخدم وكلمة
            مرور، والصق رمز GitHub مرة واحدة فقط؛ بعدها تدخل باسمك وكلمة المرور.
          </p>
        )}
        {msg && <div className={`admin-msg ${msg.kind}`}>{msg.text}</div>}
        {localErr && <div className="admin-msg err">{localErr}</div>}

        <label className="admin-field">
          <span>اسم المستخدم</span>
          <input
            type="text"
            autoComplete="username"
            placeholder="مثال: waleed"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>
        <label className="admin-field">
          <span>كلمة المرور</span>
          <input
            type="password"
            autoComplete={hasAuth ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && hasAuth && username.trim() && password) submitLogin();
            }}
          />
        </label>

        {hasAuth ? (
          <>
            <button
              className="admin-btn"
              disabled={busy || !username.trim() || !password}
              onClick={submitLogin}
            >
              {busy ? "جارٍ التحقق…" : "تسجيل الدخول"}
            </button>
            <p className="admin-hint" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="admin-link-btn"
                onClick={onReset}
                disabled={busy}
              >
                إعداد جديد / نسيت كلمة المرور
              </button>
            </p>
          </>
        ) : (
          <>
            <label className="admin-field">
              <span>تأكيد كلمة المرور</span>
              <input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
            <h3>رمز GitHub (مرة واحدة فقط)</h3>
            <ol>
              <li>
                افتح{" "}
                <a
                  href="https://github.com/settings/personal-access-tokens/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: "var(--brand)", fontWeight: 700 }}
                >
                  github.com/settings/personal-access-tokens/new
                </a>{" "}
                وسجّل دخولك بحسابك.
              </li>
              <li>اكتب اسمًا للرمز مثل <code>ofoq-admin</code> واختر مدة صلاحية تناسبك.</li>
              <li>
                عند <b>Repository access</b> اختر <b>Only select repositories</b> ثم اختر
                مستودع <code>waleed493.github.io</code> فقط.
              </li>
              <li>
                عند <b>Permissions</b> ثم <b>Repository permissions</b> اجعل{" "}
                <b>Contents</b> على <b>Read and write</b>.
              </li>
              <li>اضغط <b>Generate token</b> وانسخ الرمز والصقه في الخانة تحت. لا تشاركه مع أحد.</li>
            </ol>
            <label className="admin-field">
              <span>رمز GitHub</span>
              <input
                type="password"
                dir="ltr"
                autoComplete="off"
                placeholder="github_pat_…"
                value={tokenValue}
                onChange={(e) => setTokenValue(e.target.value)}
              />
            </label>
            <button
              className="admin-btn"
              disabled={busy || !username.trim() || !password || !confirm || !tokenValue.trim()}
              onClick={submitSetup}
            >
              {busy ? "جارٍ الإعداد…" : "حفظ الدخول وفتح اللوحة"}
            </button>
            <div className="admin-hint" style={{ marginTop: 16 }}>
              <p><b>ملاحظات الأمان:</b></p>
              <ul>
                <li>كلمة المرور لا تُحفظ ولا تُرسل لأي جهة؛ تُستخدم فقط لفك تشفير الرمز على جهازك.</li>
                <li>رمز GitHub يُشفَّر بكلمة مرورك ويُحفظ مشفرًا في هذا المتصفح فقط.</li>
                <li>من يملك جهازك ويعرف كلمة مرورك يقدر يدخل اللوحة، فاختر كلمة مرور قوية ولا تشاركها.</li>
                <li>الإعداد خاص بهذا الجهاز والمتصفح؛ على جهاز جديد تعيد الإعداد مرة واحدة.</li>
              </ul>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function AccountSecurity({
  busy,
  onChangePassword,
  onDeleteDeviceData,
}: {
  busy: boolean;
  onChangePassword: (current: string, next: string) => void;
  onDeleteDeviceData: () => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");

  const submit = () => {
    if (next.length < 8) {
      setErr("اختر كلمة مرور جديدة قوية من 8 أحرف على الأقل.");
      return;
    }
    if (next !== confirm) {
      setErr("كلمتا المرور الجديدتان غير متطابقتين.");
      return;
    }
    setErr("");
    onChangePassword(current, next);
    setCurrent("");
    setNext("");
    setConfirm("");
  };

  return (
    <div style={{ marginTop: 28, borderTop: "1px solid var(--line)", paddingTop: 20 }}>
      <h3 style={{ marginTop: 0 }}>أمان الدخول على هذا الجهاز</h3>
      {err && <div className="admin-msg err">{err}</div>}
      <label className="admin-field">
        <span>كلمة المرور الحالية</span>
        <input
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
      </label>
      <label className="admin-field">
        <span>كلمة المرور الجديدة</span>
        <input
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
      </label>
      <label className="admin-field">
        <span>تأكيد كلمة المرور الجديدة</span>
        <input
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </label>
      <div className="admin-actions">
        <button
          className="admin-btn ghost"
          disabled={busy || !current || !next || !confirm}
          onClick={submit}
        >
          تغيير كلمة المرور
        </button>
        <button className="admin-btn danger" disabled={busy} onClick={onDeleteDeviceData}>
          حذف بيانات الدخول من هذا الجهاز
        </button>
      </div>
      <p className="admin-hint">
        تسجيل الخروج ينهي الجلسة الحالية فقط، وتبقى بيانات الدخول المشفرة على
        هذا الجهاز لتدخل باسمك وكلمة مرورك. حذف بيانات الدخول يمسحها نهائيًا
        من هذا الجهاز.
      </p>
    </div>
  );
}

function ArticleList({
  entries,
  categories,
  busy,
  onNew,
  onEdit,
  onTogglePublish,
  onDelete,
}: {
  entries: ArticleEntry[];
  categories: Category[];
  busy: boolean;
  onNew: () => void;
  onEdit: (e: ArticleEntry) => void;
  onTogglePublish: (e: ArticleEntry) => void;
  onDelete: (e: ArticleEntry) => void;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const catName = (id: string) => categories.find((c) => c.id === id)?.name || id;
  const filtered = useMemo(
    () =>
      entries.filter(
        (e) =>
          (status === "all" || e.article.status === status) &&
          (category === "all" || e.article.categoryId === category) &&
          e.article.title.includes(query.trim()),
      ),
    [entries, query, status, category],
  );
  return (
    <div className="admin-card">
      <div className="admin-search">
        <input
          type="text"
          placeholder="ابحث بعنوان المقال…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">كل الحالات</option>
          <option value="published">منشورة</option>
          <option value="draft">مسودات</option>
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="all">كل الأقسام</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <button className="admin-btn gold" onClick={onNew}>+ مقال جديد</button>
      </div>
      {filtered.length === 0 && <p className="admin-hint">لا توجد مقالات مطابقة.</p>}
      {filtered.map((e) => (
        <div className="admin-item" key={e.path}>
          <div className="grow">
            <div className="title">{e.article.title}</div>
            <div className="meta">
              {catName(e.article.categoryId)} ·{" "}
              {new Date(e.article.publishedAt).toLocaleDateString("ar-SA")}
              {e.article.featured ? " · مميز" : ""}
            </div>
          </div>
          <span className={`admin-badge ${e.article.status === "draft" ? "draft" : ""}`}>
            {e.article.status === "published" ? "منشور" : "مسودة"}
          </span>
          <button className="admin-btn ghost small" disabled={busy} onClick={() => onTogglePublish(e)}>
            {e.article.status === "published" ? "إلغاء النشر" : "نشر"}
          </button>
          <button className="admin-btn ghost small" disabled={busy} onClick={() => onEdit(e)}>
            تعديل
          </button>
          <button className="admin-btn danger small" disabled={busy} onClick={() => onDelete(e)}>
            حذف
          </button>
        </div>
      ))}
    </div>
  );
}

function MarkdownToolbar({
  textareaRef,
  value,
  onChange,
}: {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (v: string) => void;
}) {
  const wrap = (before: string, after = before, placeholder = "نص") => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || placeholder;
    const next = value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };
  const linePrefix = (prefix: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? value.length;
    const lineStart = value.lastIndexOf("\n", start - 1) + 1;
    onChange(value.slice(0, lineStart) + prefix + value.slice(lineStart));
    requestAnimationFrame(() => el.focus());
  };
  const buttons: [string, () => void][] = [
    ["عنوان", () => linePrefix("## ")],
    ["عنوان فرعي", () => linePrefix("### ")],
    ["عريض", () => wrap("**")],
    ["مائل", () => wrap("*")],
    ["قائمة", () => linePrefix("- ")],
    ["قائمة مرقمة", () => linePrefix("1. ")],
    ["اقتباس", () => linePrefix("> ")],
    ["رابط", () => wrap("[", "](https://)", "نص الرابط")],
    ["صورة", () => wrap("![", "](https://)", "وصف الصورة")],
  ];
  return (
    <div className="admin-toolbar">
      {buttons.map(([label, fn]) => (
        <button key={label} type="button" onClick={fn}>
          {label}
        </button>
      ))}
    </div>
  );
}

function ArticleEditor({
  entry,
  categories,
  existingSlugs,
  busy,
  onCancel,
  onSave,
}: {
  entry: ArticleEntry | null;
  categories: Category[];
  existingSlugs: string[];
  busy: boolean;
  onCancel: () => void;
  onSave: (article: Article, original: ArticleEntry | null) => void;
}) {
  const a = entry?.article;
  const [title, setTitle] = useState(a?.title ?? "");
  const [slug, setSlug] = useState(a?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(a));
  const [excerpt, setExcerpt] = useState(a?.excerpt ?? "");
  const [content, setContent] = useState(a?.content ?? "");
  const [categoryId, setCategoryId] = useState(a?.categoryId ?? categories[0]?.id ?? "");
  const [image, setImage] = useState(a?.image ?? "");
  const [keywords, setKeywords] = useState((a?.keywords ?? []).join("، "));
  const [featured, setFeatured] = useState(a?.featured ?? false);
  const [status, setStatus] = useState<Article["status"]>(a?.status ?? "draft");
  const [date, setDate] = useState((a?.publishedAt ?? today()).slice(0, 10));
  const [error, setError] = useState("");
  const contentRef = useRef<HTMLTextAreaElement>(null);

  const save = () => {
    const finalSlug = slugify(slug || title);
    if (!title.trim()) return setError("اكتب عنوان المقال.");
    if (!content.trim()) return setError("اكتب محتوى المقال.");
    if (!categoryId) return setError("اختر قسم المقال.");
    if (
      existingSlugs.includes(finalSlug) &&
      finalSlug !== entry?.article.slug
    ) {
      return setError("رابط المقال (slug) مستخدم في مقال آخر. غيّره قليلًا.");
    }
    const now = new Date().toISOString();
    onSave(
      {
        id: finalSlug,
        slug: finalSlug,
        title: title.trim(),
        excerpt: excerpt.trim(),
        content: content.trim(),
        categoryId,
        image: image.trim() || `/covers/${categoryId}.svg`,
        keywords: keywords
          .split(/[،,]/)
          .map((k) => k.trim())
          .filter(Boolean),
        featured,
        status,
        publishedAt: new Date(`${date}T09:00:00.000Z`).toISOString(),
        createdAt: a?.createdAt ?? now,
        updatedAt: now,
      },
      entry,
    );
  };

  return (
    <div className="admin-card">
      <h2 style={{ marginTop: 0, color: "var(--deep)" }}>
        {entry ? "تعديل مقال" : "مقال جديد"}
      </h2>
      {error && <div className="admin-msg err">{error}</div>}
      <label className="admin-field">
        <span>العنوان</span>
        <input
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
        />
      </label>
      <div className="admin-row">
        <label className="admin-field">
          <span>رابط المقال (slug)</span>
          <input
            type="text"
            dir="ltr"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugTouched(true);
            }}
          />
        </label>
        <label className="admin-field">
          <span>القسم</span>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="admin-field">
        <span>وصف مختصر</span>
        <textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
      </label>
      <label className="admin-field">
        <span>المحتوى (Markdown)</span>
        <MarkdownToolbar textareaRef={contentRef} value={content} onChange={setContent} />
        <textarea
          ref={contentRef}
          className="tall"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="اكتب مقالك هنا. استخدم ## للعناوين و- للقوائم."
        />
      </label>
      <div className="admin-row">
        <label className="admin-field">
          <span>رابط صورة الغلاف (اتركه فارغًا لصورة القسم)</span>
          <input
            type="text"
            dir="ltr"
            placeholder="/covers/tech.svg"
            value={image}
            onChange={(e) => setImage(e.target.value)}
          />
        </label>
        <label className="admin-field">
          <span>الكلمات المفتاحية (افصل بينها بفاصلة)</span>
          <input type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
        </label>
      </div>
      <div className="admin-row">
        <label className="admin-field">
          <span>الحالة</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as Article["status"])}
          >
            <option value="draft">مسودة (لا تظهر للزوار)</option>
            <option value="published">منشور</option>
          </select>
        </label>
        <label className="admin-field">
          <span>تاريخ النشر</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      <label className="admin-check">
        <input
          type="checkbox"
          checked={featured}
          onChange={(e) => setFeatured(e.target.checked)}
        />
        مقال مميز (يظهر في قسم المقالات المميزة)
      </label>
      <div className="admin-actions">
        <button className="admin-btn" disabled={busy} onClick={save}>
          {busy ? "جارٍ الحفظ…" : "حفظ المقال"}
        </button>
        <button className="admin-btn ghost" disabled={busy} onClick={onCancel}>
          إلغاء
        </button>
      </div>
    </div>
  );
}

function CategoriesEditor({
  state,
  articles,
  busy,
  onSave,
}: {
  state: FileState<Category[]>;
  articles: Article[];
  busy: boolean;
  onSave: (next: Category[]) => Promise<boolean>;
}) {
  const [list, setList] = useState<Category[]>(state.data);
  const [error, setError] = useState("");
  useEffect(() => setList(state.data), [state.data]);

  const update = (i: number, patch: Partial<Category>) =>
    setList((prev) => prev.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  const remove = (c: Category) => {
    const used = articles.filter((a) => a.categoryId === c.id).length;
    if (used > 0) {
      setError(`لا يمكن حذف قسم «${c.name}» لأنه يحتوي على ${used} مقال. انقل المقالات لقسم آخر أولًا.`);
      return;
    }
    if (!window.confirm(`حذف قسم «${c.name}»؟`)) return;
    setError("");
    setList((prev) => prev.filter((x) => x.id !== c.id));
  };

  const add = () =>
    setList((prev) => [
      ...prev,
      { id: "", slug: "", name: "", description: "", image: "" },
    ]);

  const save = () => {
    const prepared = list.map((c) => {
      const slug = slugify(c.slug || c.name);
      return { ...c, slug, id: c.id || slug, image: c.image || `/covers/${slug}.svg` };
    });
    if (prepared.some((c) => !c.name.trim())) {
      return setError("كل قسم يحتاج اسمًا.");
    }
    const ids = prepared.map((c) => c.id);
    if (new Set(ids).size !== ids.length) {
      return setError("يوجد قسمان بنفس المعرف. غيّر اسم أو رابط أحدهما.");
    }
    setError("");
    onSave(prepared);
  };

  return (
    <div className="admin-card">
      <h2 style={{ marginTop: 0, color: "var(--deep)" }}>أقسام المدونة</h2>
      {error && <div className="admin-msg err">{error}</div>}
      {list.map((c, i) => (
        <div key={c.id || `new-${i}`} style={{ borderBottom: "1px solid var(--line)", paddingBottom: 8, marginBottom: 18 }}>
          <div className="admin-row">
            <label className="admin-field">
              <span>اسم القسم</span>
              <input type="text" value={c.name} onChange={(e) => update(i, { name: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>رابط القسم (slug)</span>
              <input
                type="text"
                dir="ltr"
                value={c.slug}
                onChange={(e) => update(i, { slug: e.target.value })}
              />
            </label>
          </div>
          <label className="admin-field">
            <span>وصف القسم</span>
            <textarea value={c.description} onChange={(e) => update(i, { description: e.target.value })} />
          </label>
          <div className="admin-row">
            <label className="admin-field">
              <span>رابط صورة القسم</span>
              <input type="text" dir="ltr" value={c.image} onChange={(e) => update(i, { image: e.target.value })} />
            </label>
            <div style={{ display: "flex", alignItems: "flex-end", paddingBottom: 16 }}>
              <span className="admin-badge">
                {articles.filter((a) => a.categoryId === c.id).length} مقال
              </span>
              <button className="admin-btn danger small" style={{ marginInlineStart: 10 }} onClick={() => remove(c)}>
                حذف القسم
              </button>
            </div>
          </div>
        </div>
      ))}
      <div className="admin-actions">
        <button className="admin-btn" disabled={busy} onClick={save}>
          {busy ? "جارٍ الحفظ…" : "حفظ الأقسام"}
        </button>
        <button className="admin-btn ghost" disabled={busy} onClick={add}>
          + قسم جديد
        </button>
      </div>
    </div>
  );
}

const CORE_PAGES = ["about", "contact", "privacy"];

function PagesEditor({
  state,
  busy,
  onSave,
}: {
  state: FileState<PageDoc[]>;
  busy: boolean;
  onSave: (next: PageDoc[]) => Promise<boolean>;
}) {
  const [list, setList] = useState<PageDoc[]>(state.data);
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => setList(state.data), [state.data]);
  const page = list[selected];

  const update = (patch: Partial<PageDoc>) =>
    setList((prev) => prev.map((p, j) => (j === selected ? { ...p, ...patch } : p)));

  const add = () => {
    setList((prev) => [...prev, { id: "", slug: "", title: "", content: "" }]);
    setSelected(list.length);
  };

  const remove = () => {
    if (!page || CORE_PAGES.includes(page.slug)) return;
    if (!window.confirm(`حذف صفحة «${page.title}»؟`)) return;
    setList((prev) => prev.filter((_, j) => j !== selected));
    setSelected(0);
  };

  const save = () => {
    const prepared = list.map((p) => {
      const slug = slugify(p.slug || p.title);
      return { ...p, slug, id: p.id || slug };
    });
    if (prepared.some((p) => !p.title.trim())) {
      return setError("كل صفحة تحتاج عنوانًا.");
    }
    const slugs = prepared.map((p) => p.slug);
    if (new Set(slugs).size !== slugs.length) {
      return setError("يوجد صفحتان بنفس الرابط. غيّر رابط إحداهما.");
    }
    setError("");
    onSave(prepared);
  };

  return (
    <div className="admin-card">
      <h2 style={{ marginTop: 0, color: "var(--deep)" }}>صفحات الموقع</h2>
      {error && <div className="admin-msg err">{error}</div>}
      <div className="admin-tabs">
        {list.map((p, i) => (
          <button key={p.id || `new-${i}`} className={selected === i ? "active" : ""} onClick={() => setSelected(i)}>
            {p.title || "صفحة جديدة"}
          </button>
        ))}
        <button onClick={add}>+ صفحة جديدة</button>
      </div>
      {page && (
        <>
          <div className="admin-row">
            <label className="admin-field">
              <span>عنوان الصفحة</span>
              <input type="text" value={page.title} onChange={(e) => update({ title: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>رابط الصفحة (slug)</span>
              <input
                type="text"
                dir="ltr"
                value={page.slug}
                disabled={CORE_PAGES.includes(page.slug)}
                onChange={(e) => update({ slug: e.target.value })}
              />
            </label>
          </div>
          <label className="admin-field">
            <span>محتوى الصفحة (Markdown)</span>
            <textarea
              className="tall"
              value={page.content}
              onChange={(e) => update({ content: e.target.value })}
            />
          </label>
          {!CORE_PAGES.includes(page.slug) && (
            <button className="admin-btn danger small" onClick={remove}>
              حذف هذه الصفحة
            </button>
          )}
        </>
      )}
      <div className="admin-actions">
        <button className="admin-btn" disabled={busy} onClick={save}>
          {busy ? "جارٍ الحفظ…" : "حفظ الصفحات"}
        </button>
      </div>
    </div>
  );
}

function SettingsEditor({
  state,
  busy,
  onSave,
}: {
  state: FileState<SiteSettings>;
  busy: boolean;
  onSave: (next: SiteSettings) => Promise<boolean>;
}) {
  const [form, setForm] = useState<SiteSettings>(state.data);
  useEffect(() => setForm(state.data), [state.data]);
  const set = (patch: Partial<SiteSettings>) => setForm((prev) => ({ ...prev, ...patch }));
  const setSocial = (patch: Partial<SiteSettings["social"]>) =>
    setForm((prev) => ({ ...prev, social: { ...prev.social, ...patch } }));

  return (
    <div className="admin-card">
      <h2 style={{ marginTop: 0, color: "var(--deep)" }}>إعدادات الموقع</h2>
      <div className="admin-row">
        <label className="admin-field">
          <span>اسم الموقع</span>
          <input type="text" value={form.siteName} onChange={(e) => set({ siteName: e.target.value })} />
        </label>
        <label className="admin-field">
          <span>العبارة التسويقية</span>
          <input type="text" value={form.tagline} onChange={(e) => set({ tagline: e.target.value })} />
        </label>
      </div>
      <label className="admin-field">
        <span>وصف الموقع</span>
        <textarea value={form.description} onChange={(e) => set({ description: e.target.value })} />
      </label>
      <div className="admin-row">
        <label className="admin-field">
          <span>رابط الشعار</span>
          <input type="text" dir="ltr" value={form.logoUrl} onChange={(e) => set({ logoUrl: e.target.value })} />
        </label>
        <label className="admin-field">
          <span>رابط أيقونة الموقع</span>
          <input type="text" dir="ltr" value={form.faviconUrl} onChange={(e) => set({ faviconUrl: e.target.value })} />
        </label>
      </div>
      <div className="admin-row">
        <label className="admin-field">
          <span>بريد التواصل</span>
          <input type="email" dir="ltr" value={form.contactEmail} onChange={(e) => set({ contactEmail: e.target.value })} />
        </label>
        <label className="admin-field">
          <span>رقم التواصل</span>
          <input type="text" dir="ltr" value={form.contactPhone} onChange={(e) => set({ contactPhone: e.target.value })} />
        </label>
      </div>
      <div className="admin-row">
        <label className="admin-field">
          <span>رابط لينكدإن</span>
          <input type="url" dir="ltr" value={form.social?.linkedin ?? ""} onChange={(e) => setSocial({ linkedin: e.target.value })} />
        </label>
        <label className="admin-field">
          <span>رابط منصة إكس (تويتر)</span>
          <input type="url" dir="ltr" value={form.social?.twitter ?? ""} onChange={(e) => setSocial({ twitter: e.target.value })} />
        </label>
      </div>
      <label className="admin-field">
        <span>رابط يوتيوب</span>
        <input type="url" dir="ltr" value={form.social?.youtube ?? ""} onChange={(e) => setSocial({ youtube: e.target.value })} />
      </label>
      <label className="admin-check">
        <input
          type="checkbox"
          checked={form.siteVisible}
          onChange={(e) => set({ siteVisible: e.target.checked })}
        />
        الموقع ظاهر للزوار
      </label>
      <div className="admin-actions">
        <button
          className="admin-btn"
          disabled={busy}
          onClick={() => onSave({ ...state.data, ...form, social: { ...state.data.social, ...form.social } })}
        >
          {busy ? "جارٍ الحفظ…" : "حفظ الإعدادات"}
        </button>
      </div>
    </div>
  );
}
