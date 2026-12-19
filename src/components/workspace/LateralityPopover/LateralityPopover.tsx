'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  LocateFixed,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ClinicalCheckIssue } from '@/lib/types';
import { getClinicalCategoryLabel } from './lateralityPopover.utils';

export interface LateralityPopoverProps {
  isOpen: boolean;
  readOnly: boolean;
  activeVerify: ClinicalCheckIssue[];
  activeNotes: ClinicalCheckIssue[];
  confirmedIssues: ClinicalCheckIssue[];
  onLocate: (issue: ClinicalCheckIssue) => void;
  onConfirm: (signature: string) => void;
  onUndoConfirm: (signature: string) => void;
  onClose: () => void;
}

export function LateralityPopover({
  isOpen,
  readOnly,
  activeVerify,
  activeNotes,
  confirmedIssues,
  onLocate,
  onConfirm,
  onUndoConfirm,
  onClose,
}: LateralityPopoverProps) {
  const [showConfirmed, setShowConfirmed] = useState(false);

  if (!isOpen) return null;

  const hasActiveVerify = activeVerify.length > 0;
  const hasActiveNotes = activeNotes.length > 0;

  return (
    <section
      aria-label="Clinical check results"
      data-clinical-checks-panel=""
      className="max-h-[45dvh] shrink-0 overflow-y-auto border-b border-[var(--border-subtle)] bg-[var(--surface-panel)] px-4 py-3 sm:px-6"
    >
      <div className="mx-auto flex max-w-[760px] items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-3">
          {!hasActiveVerify && !hasActiveNotes ? (
            <div className="flex items-center gap-2 text-xs text-[var(--status-signed)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="font-medium">
                No unconfirmed discrepancies detected across study metadata,
                findings, key image captions, and impression.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              {hasActiveVerify ? (
                <>
                  <AlertTriangle
                    className="h-4 w-4 shrink-0 text-[var(--signal-warning)]"
                    aria-hidden="true"
                  />
                  <span className="text-[var(--signal-warning)]">
                    Deterministic checks flagged {activeVerify.length}{' '}
                    {activeVerify.length === 1 ? 'item' : 'items'} to verify
                  </span>
                </>
              ) : (
                <>
                  <Info
                    className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
                    aria-hidden="true"
                  />
                  <span className="text-[var(--ink-primary)]">
                    {activeNotes.length} review{' '}
                    {activeNotes.length === 1 ? 'note' : 'notes'}
                  </span>
                </>
              )}
              {hasActiveVerify && hasActiveNotes ? (
                <span className="font-normal text-[var(--ink-secondary)]">
                  and {activeNotes.length} review{' '}
                  {activeNotes.length === 1 ? 'note' : 'notes'}
                </span>
              ) : null}
            </div>
          )}

          {hasActiveVerify ? (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                Items to verify
              </p>
              <ul className="space-y-2">
                {activeVerify.map((issue) => (
                  <li
                    key={issue.id}
                    data-check-category={issue.category}
                    className="rounded border border-[var(--signal-warning-border)] bg-[var(--signal-warning-bg)] px-3 py-2.5 text-xs text-[var(--ink-primary)]"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded border border-[var(--signal-warning-border)] bg-[var(--surface-panel)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--signal-warning)]">
                            {getClinicalCategoryLabel(issue.category)}
                          </span>
                          <p className="font-medium text-[var(--ink-primary)]">
                            {issue.title}
                          </p>
                        </div>
                        <p className="mt-1 text-[var(--ink-secondary)]">
                          {issue.detail}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLocate(issue)}
                          className="inline-flex min-h-6 items-center gap-1 rounded border border-[var(--signal-warning-border)] bg-[var(--surface-panel)] px-2 py-1 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-hover)]"
                        >
                          <LocateFixed
                            className="h-3 w-3 text-[var(--ink-secondary)]"
                            aria-hidden="true"
                          />
                          Locate
                        </button>
                        {!readOnly ? (
                          <button
                            type="button"
                            onClick={() => onConfirm(issue.signature)}
                            className="inline-flex min-h-6 items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface-panel)] px-2 py-1 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-hover)]"
                          >
                            <Check
                              className="h-3 w-3 text-[var(--status-signed)]"
                              aria-hidden="true"
                            />
                            Confirm
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {hasActiveNotes ? (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-[var(--ink-secondary)]">
                Review notes
              </p>
              <ul className="space-y-1.5">
                {activeNotes.map((note) => (
                  <li
                    key={note.id}
                    data-check-category={note.category}
                    className="flex flex-col gap-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-[var(--ink-primary)]">
                        {note.title}.
                      </span>{' '}
                      <span className="text-[var(--ink-secondary)]">
                        {note.detail}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLocate(note)}
                      className="inline-flex min-h-6 shrink-0 items-center gap-1 self-start rounded border border-[var(--border-subtle)] bg-[var(--surface-panel)] px-2 py-1 text-[11px] font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)] sm:self-auto"
                    >
                      <LocateFixed
                        className="h-3 w-3 text-[var(--ink-secondary)]"
                        aria-hidden="true"
                      />
                      Locate
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {confirmedIssues.length > 0 ? (
            <div className="border-t border-[var(--border-subtle)] pt-2">
              <button
                type="button"
                aria-expanded={showConfirmed}
                onClick={() => setShowConfirmed((open) => !open)}
                className="inline-flex min-h-6 items-center gap-1.5 rounded py-0.5 text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
              >
                <Check
                  className="h-3.5 w-3.5 text-[var(--status-signed)]"
                  aria-hidden="true"
                />
                <span>Confirmed as intended ({confirmedIssues.length})</span>
                {showConfirmed ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {showConfirmed ? (
                <ul className="mt-2 space-y-1.5">
                  {confirmedIssues.map((issue) => (
                    <li
                      key={issue.id}
                      className="flex flex-col gap-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 text-[var(--ink-secondary)]">
                        <span className="font-medium text-[var(--ink-primary)]">
                          {issue.title}
                        </span>{' '}
                        — confirmed for this draft
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onLocate(issue)}
                          className="inline-flex min-h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--surface-panel)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                        >
                          Locate
                        </button>
                        {!readOnly ? (
                          <button
                            type="button"
                            onClick={() => onUndoConfirm(issue.signature)}
                            className="inline-flex min-h-6 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--surface-panel)] px-2 py-1 text-[11px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            Undo
                          </button>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss clinical check details"
          className="rounded p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
