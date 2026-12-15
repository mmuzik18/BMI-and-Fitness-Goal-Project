import Link from "next/link";

// Shown for any URL that doesn't match a page
export default function NotFound() {
  return (
    <div className="empty not-found">
      <p className="stat-label">404</p>
      <h1>That page doesn&apos;t exist</h1>
      <p className="empty-hint">The link might be old or have a typo in it.</p>
      <Link href="/" className="btn">
        Back to the dashboard
      </Link>
    </div>
  );
}
