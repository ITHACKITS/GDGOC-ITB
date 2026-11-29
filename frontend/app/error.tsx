"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="status-page" role="alert">
      <p className="status-page__code">Something went wrong</p>
      <h1>This page hit a snag.</h1>
      <p className="status-page__lead">
        Your plans stay in this browser and were not lost. Try again, or head back to the start.
      </p>
      {error.digest ? <p className="status-page__lead">Reference: {error.digest}</p> : null}
      <div className="status-page__actions">
        <button type="button" className="btn btn--primary" onClick={() => reset()}>
          Try again
        </button>
        <Link href="/" className="btn btn--secondary">
          Back to home
        </Link>
      </div>
    </main>
  );
}
