'use client';

import { AlertTriangle, Check, Crosshair, ListFilter } from 'lucide-react';
import type { ClinicalCheckIssue } from '@/lib/types';

export interface ClinicalCheckBannerProps {
  activeVerify: ClinicalCheckIssue[];
  noteCount: number;
  onLocate: (issue: ClinicalCheckIssue) => void;
  onConfirm: (signature: string) => void;
  onOpenAll: () => void;
}

export function ClinicalCheckBanner({
  activeVerify,
  noteCount,
  onLocate,
  onConfirm,
  onOpenAll,
}: ClinicalCheckBannerProps) {
  const primary = activeVerify[0];
  if (!primary) return null;

  const extraCount = activeVerify.length - 1 + noteCount;

  return (
    <div
      role="status"
      aria-live="polite"
      data-clinical-check-banner=""
      className="border-b border-[var(--signal-warning-border)] bg-[var(--signal-warning-bar)] px-4 py-2 text-[var(--signal-warning-bar-ink)] sm:px-6"
    >
      <div className="mx-auto flex max-w-[760px] flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2 text-xs sm:items-center">
          <AlertTriangle
            className="mt-0.5 h-3.5 w-3.5 shrink-0 sm:mt-0"
            aria-hidden="true"
          />
          <p className="min-w-0 leading-snug">
            <span className="font-semibold">{primary.title}</span>
            <span className="mx-1.5 opacity-70" aria-hidden="true">
              —
            </span>
            <span>{primary.detail}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onLocate(primary)}
            className="inline-flex items-center gap-1 rounded border border-[var(--signal-warning-border)] bg-[var(--surface-panel)] px-2 py-1 text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-hover)]"
          >
            <Crosshair className="h-3 w-3" aria-hidden="true" />
            Locate
          </button>
          <button
            type="button"
            onClick={() => onConfirm(primary.signature)}
            className="inline-flex items-center gap-1 rounded bg-[var(--accent-primary)] px-2 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
          >
            <Check className="h-3 w-3" aria-hidden="true" />
            Confirm
          </button>
          {extraCount > 0 ? (
            <button
              type="button"
              onClick={onOpenAll}
              className="inline-flex items-center gap-1 rounded border border-[var(--signal-warning-border)] bg-[var(--surface-panel)] px-2 py-1 font-mono text-[11px] font-medium text-[var(--ink-primary)] transition-colors hover:bg-[var(--surface-hover)]"
              title="Open full clinical checks panel (Ctrl+Shift+L)"
            >
              <ListFilter className="h-3 w-3" aria-hidden="true" />+{extraCount}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
