import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found - Overseas",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main id="main" className="status-page">
      <p className="status-page__code">404</p>
      <h1>No such route on this map.</h1>
      <p className="status-page__lead">
        The page you asked for does not exist or has moved.
      </p>
      <div className="status-page__actions">
        <Link href="/" className="btn btn--primary">
          Back to home
        </Link>
        <Link href="/map" className="btn btn--secondary">
          Open the map
        </Link>
      </div>
    </main>
  );
}
