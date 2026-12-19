'use client';

import { AlertTriangle, FileCheck2, Info, Loader2, X } from 'lucide-react';
import type { ClinicalCheckIssue, StudyDetail } from '@/lib/types';
import { useSignDialog } from './useSignDialog';

export interface SignDialogProps {
  isOpen: boolean;
  study: StudyDetail;
  verifyIssues: ClinicalCheckIssue[];
  noteIssues: ClinicalCheckIssue[];
  isSigning: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirmSign: () => void;
}

export function SignDialog({
  isOpen,
  study,
  verifyIssues,
  noteIssues,
  isSigning,
  errorMessage,
  onClose,
  onConfirmSign,
}: SignDialogProps) {
  const { dialogRef } = useSignDialog({ isOpen, isSigning, onClose });

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Confirm report signature"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 py-6 sm:p-6"
      onClick={() => {
        if (!isSigning) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[calc(100dvh-3rem)] w-full max-w-md flex-col overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-5 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <FileCheck2
              className="h-4 w-4 text-[var(--accent-ink)]"
              aria-hidden="true"
            />
            <h2 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
              Sign finalized report
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSigning}
            aria-label="Close dialog"
            className="rounded p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)] disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto pr-1 text-xs text-[var(--ink-secondary)]">
          <p>
            Signing locks{' '}
            <strong className="font-medium text-[var(--ink-primary)]">
              {study.description}
            </strong>{' '}
            (<span className="font-mono">{study.accessionNumber}</span>) as a
            read-only medical record. Further edits will be refused by the server.
          </p>

          {verifyIssues.length > 0 ? (
            <div className="rounded border border-[var(--signal-warning-border)] bg-[var(--signal-warning-bg)] p-3">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--signal-warning)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {verifyIssues.length} clinical{' '}
                  {verifyIssues.length === 1 ? 'check' : 'checks'} to confirm
                  before signing
                </span>
              </div>
              <ul className="mt-1.5 space-y-1 text-[var(--ink-primary)]">
                {verifyIssues.map((issue) => (
                  <li key={issue.id}>{issue.detail}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {noteIssues.length > 0 ? (
            <div className="flex items-start gap-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-2.5 text-[var(--ink-secondary)]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {noteIssues.length} review{' '}
                {noteIssues.length === 1 ? 'note' : 'notes'}:{' '}
                {noteIssues.map((n) => n.title).join('; ')}.
              </span>
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="rounded border border-[var(--signal-danger-border)] bg-[var(--signal-danger-bg)] p-2.5 text-[var(--signal-danger)]"
            >
              {errorMessage}
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
          <button
            type="button"
            data-autofocus=""
            onClick={onClose}
            disabled={isSigning}
            className="rounded border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirmSign}
            disabled={isSigning}
            className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
          >
            {isSigning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : null}
            <span>
              {isSigning
                ? 'Signing...'
                : verifyIssues.length > 0
                  ? 'Sign anyway'
                  : 'Confirm and sign'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
