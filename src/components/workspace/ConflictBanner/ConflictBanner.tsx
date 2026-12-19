'use client';

import { AlertTriangle, Check, Copy } from 'lucide-react';
import type { ReportDocument, ReportRecord } from '@/lib/types';
import { useConflictBanner } from './useConflictBanner';

export interface ConflictBannerProps {
  localContent: ReportDocument;
  latestReport: ReportRecord;
  isResolving: boolean;
  errorMessage?: string | null;
  onLoadLatest: () => void;
  onOverwriteWithDraft: () => void;
}

export function ConflictBanner(props: ConflictBannerProps) {
  const {
    headline,
    detail,
    allowOverwrite,
    isSignedConflict,
    isComparing,
    comparison,
    copiedDraft,
    isResolving,
    toggleCompare,
    handleLoadLatest,
    handleOverwriteWithDraft,
    handleCopyUnsavedText,
  } = useConflictBanner(props);

  return (
    <section
      role="alert"
      aria-live="assertive"
      data-conflict-banner=""
      className="max-h-[45dvh] shrink-0 overflow-y-auto border-b border-[var(--signal-warning-border)] bg-[var(--signal-warning-bg)] px-4 py-3 sm:px-6"
    >
      <div className="mx-auto max-w-[760px] space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signal-warning)]"
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-semibold text-[var(--ink-primary)]">
                {headline}
              </p>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                {detail}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <button
              type="button"
              onClick={handleLoadLatest}
              disabled={isResolving}
              className="rounded bg-[var(--accent-primary)] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              {isSignedConflict ? 'View signed report' : 'Load latest'}
            </button>

            {allowOverwrite ? (
              <button
                type="button"
                onClick={handleOverwriteWithDraft}
                disabled={isResolving}
                className="rounded border border-[var(--border-strong)] bg-[var(--surface-panel)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
              >
                Keep my draft
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCopyUnsavedText}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface-panel)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
              >
                {copiedDraft ? (
                  <Check className="h-3.5 w-3.5 text-[var(--status-signed)]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedDraft ? 'Copied' : 'Copy my draft'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleCompare}
              aria-expanded={isComparing}
              className="rounded border border-[var(--signal-warning-border)] bg-[var(--surface-panel)] px-2.5 py-1.5 text-xs font-medium text-[var(--signal-warning)] hover:bg-[var(--surface-hover)]"
            >
              {isComparing ? 'Hide comparison' : 'Compare'}
            </button>
          </div>
        </div>

        {props.errorMessage ? (
          <div
            role="alert"
            className="rounded border border-[var(--signal-danger-border)] bg-[var(--signal-danger-bg)] px-3 py-2 text-xs text-[var(--signal-danger)]"
          >
            {props.errorMessage}
          </div>
        ) : null}

        {isComparing && comparison ? (
          <div className="rounded border border-[var(--signal-warning-border)] bg-[var(--surface-panel)] p-3 text-xs">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2 text-[11px] text-[var(--ink-secondary)]">
              <span>
                Your draft: <strong className="tabular-nums">{comparison.localKeyImageCount}</strong> key images
              </span>
              <span>
                Saved version {props.latestReport.version}:{' '}
                <strong className="tabular-nums">{comparison.serverKeyImageCount}</strong> key images
              </span>
            </div>

            <div className="max-h-48 space-y-1 overflow-y-auto font-mono text-[11px]">
              {comparison.lines.map((line, idx) => (
                <div
                  key={idx}
                  className={`rounded px-2 py-0.5 ${
                    line.status === 'local_only'
                      ? 'bg-[var(--status-draft-bg)] text-[var(--status-draft)]'
                      : line.status === 'server_only'
                        ? 'bg-[var(--status-signed-bg)] text-[var(--status-signed)]'
                        : 'text-[var(--ink-muted)]'
                  }`}
                >
                  <span className="mr-2 inline-block w-14 select-none font-semibold">
                    {line.status === 'local_only'
                      ? 'Yours'
                      : line.status === 'server_only'
                        ? 'Saved'
                        : 'Same'}
                  </span>
                  <span>{line.text}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
