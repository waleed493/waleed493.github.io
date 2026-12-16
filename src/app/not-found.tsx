import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container not-found">
      <p className="code">404</p>
      <h2>الصفحة غير موجودة</h2>
      <p>يبدو أن الصفحة التي تبحث عنها غير متاحة أو تم نقلها.</p>
      <Link className="btn gold" href="/">
        العودة للرئيسية
      </Link>
    </div>
  );
}
