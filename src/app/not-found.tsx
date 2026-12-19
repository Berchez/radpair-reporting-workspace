import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-canvas)]">
      <header className="border-b border-[var(--border-pacs)] bg-[var(--surface-pacs)] text-[var(--ink-on-pacs)]">
        <div className="mx-auto flex h-13 max-w-6xl items-center px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <span
              className="flex h-6 w-6 items-center justify-center rounded bg-[var(--accent-primary)] text-xs font-semibold text-white"
              aria-hidden="true"
            >
              R
            </span>
            <span className="text-sm font-semibold tracking-[-0.01em] text-[var(--ink-on-pacs)]">
              Radiology reporting
            </span>
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-12">
        <div className="w-full rounded-md border border-[var(--border-subtle)] bg-white p-6">
          <p className="font-mono text-xs font-medium text-[var(--ink-muted)]">
            404
          </p>
          <h1 className="mt-1 text-base font-semibold text-[var(--ink-primary)]">
            Page not found
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            The requested route or study record does not exist in this reporting
            workspace.
          </p>
          <div className="mt-5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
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
