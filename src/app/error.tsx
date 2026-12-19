'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react';

export default function GlobalAppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(
      JSON.stringify({
        timestamp: new Date().toISOString(),
        level: 'error',
        boundary: 'root',
        digest: error.digest ?? null,
        errorName: error.name,
        errorMessage: error.message.slice(0, 200),
      }),
    );
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-canvas)]">
      <header className="border-b border-[var(--border-subtle)] bg-[var(--surface-header)] text-[var(--ink-primary)]">
        <div className="mx-auto flex h-13 max-w-[1380px] items-center px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span
              className="flex h-6 w-6 items-center justify-center rounded bg-[var(--accent-primary)] font-display text-xs font-bold text-white"
              aria-hidden="true"
            >
              R
            </span>
            <span className="font-display text-sm font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              Radiology reporting
            </span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-12">
        <div
          role="alert"
          className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-6"
        >
          <div className="flex items-center gap-2 text-[var(--status-danger-text)]">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="font-mono text-xs font-medium">
              Workspace error
            </span>
          </div>
          <h1 className="mt-2 font-display text-base font-semibold text-[var(--ink-primary)]">
            Something went wrong
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            An unexpected rendering error occurred. Any previously saved report
            data remains stored in PostgreSQL.
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-[11px] text-[var(--ink-muted)]">
              Error reference: {error.digest}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reload workspace
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-panel-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-hover)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to worklist
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
