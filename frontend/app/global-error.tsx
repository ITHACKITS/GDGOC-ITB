"use client";

import "./globals.css";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body>
        <main id="main" className="status-page" role="alert">
          <p className="status-page__code">Overseas</p>
          <h1>Something went badly wrong.</h1>
          <p className="status-page__lead">
            The app could not render. Your plans stay in this browser. Reload to try again.
          </p>
          {error.digest ? <p className="status-page__lead">Reference: {error.digest}</p> : null}
          <div className="status-page__actions">
            <button type="button" className="btn btn--primary" onClick={() => reset()}>
              Reload
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
