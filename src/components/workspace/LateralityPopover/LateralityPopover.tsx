'use client';

import { AlertTriangle, ShieldCheck, X } from 'lucide-react';
import type { LateralityIssue } from '@/lib/types';

export interface LateralityPopoverProps {
  isOpen: boolean;
  issues: LateralityIssue[];
  onClose: () => void;
}

export function LateralityPopover({
  isOpen,
  issues,
  onClose,
}: LateralityPopoverProps) {
  if (!isOpen) return null;

  return (
    <section
      aria-label="Laterality check results"
      className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-3 sm:px-6"
    >
      <div className="mx-auto flex max-w-[760px] items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {issues.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-[var(--status-signed)]">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="font-medium">
                No laterality discrepancies detected between study metadata, findings, captions, and impression.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--signal-warning)]">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Deterministic laterality check flagged {issues.length}{' '}
                  {issues.length === 1 ? 'item' : 'items'} for review
                </span>
              </div>
              <ul className="space-y-1.5">
                {issues.map((issue) => (
                  <li
                    key={issue.id}
                    className="rounded border border-[var(--signal-warning-border)] bg-[var(--signal-warning-bg)] px-3 py-2 text-xs text-[var(--ink-primary)]"
                  >
                    <p className="font-medium text-[var(--signal-warning)]">
                      {issue.title}
                    </p>
                    <p className="mt-0.5 text-[var(--ink-secondary)]">
                      {issue.detail}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss laterality details"
          className="rounded p-1 text-[var(--ink-muted)] hover:bg-white hover:text-[var(--ink-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
