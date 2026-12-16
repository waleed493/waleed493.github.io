import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container" style={{ textAlign: "center", padding: "100px 20px" }}>
      <h1 style={{ fontSize: "4rem", margin: 0, color: "var(--teal)" }}>404</h1>
      <h2>الصفحة غير موجودة</h2>
      <p style={{ color: "var(--muted)" }}>
        يبدو أن الصفحة التي تبحث عنها غير متاحة أو تم نقلها.
      </p>
      <p>
        <Link className="btn" href="/">
          العودة للرئيسية
        </Link>
      </p>
    </div>
  );
}
