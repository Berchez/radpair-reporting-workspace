'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react';

export default function StudyWorkspaceError({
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
        boundary: 'study-workspace',
        digest: error.digest ?? null,
        errorName: error.name,
        errorMessage: error.message.slice(0, 200),
      }),
    );
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--surface-canvas)] p-6">
      <div
        role="alert"
        className="w-full max-w-lg rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-6"
      >
        <div className="flex items-center gap-2 text-[var(--status-danger-text)]">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-mono text-xs font-medium">
            Report editor interrupted
          </span>
        </div>
        <h1 className="mt-2 font-display text-base font-semibold text-[var(--ink-primary)]">
          Unable to display this study workspace
        </h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          Your last saved report version is safely persisted in PostgreSQL. You
          can retry opening the editor or return to the study worklist.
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
            Retry study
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
    </div>
  );
}
