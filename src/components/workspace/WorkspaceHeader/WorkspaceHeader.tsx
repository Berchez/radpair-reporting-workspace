'use client';

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  Info,
  Keyboard,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import type { ReportStatus, StudyDetail } from '@/lib/types';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import {
  getSaveStatusLabel,
  type SaveStatus,
} from './workspaceHeader.utils';

export interface WorkspaceHeaderProps {
  study: StudyDetail;
  reportStatus: ReportStatus;
  saveStatus: SaveStatus;
  lastSavedAt: string | null;
  verifyCount: number;
  noteCount: number;
  showLateralityPopover: boolean;
  isSigning: boolean;
  canSign: boolean;
  canReturnToWorklist: boolean;
  isReturningToWorklist: boolean;
  onBackToWorklist: () => void;
  onToggleLaterality: () => void;
  onOpenShortcuts: () => void;
  onRequestSign: () => void;
}

function SaveIndicator({
  saveStatus,
  reportStatus,
  lastSavedAt,
}: {
  saveStatus: SaveStatus;
  reportStatus: ReportStatus;
  lastSavedAt: string | null;
}) {
  const label = getSaveStatusLabel(saveStatus, reportStatus, lastSavedAt);

  if (reportStatus === 'signed') {
    return (
      <span
        data-save-status="signed"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--status-signed)]"
      >
        <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (saveStatus === 'saving') {
    return (
      <span
        data-save-status="saving"
        role="status"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-secondary)]"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (saveStatus === 'failed') {
    return (
      <span
        data-save-status="failed"
        role="status"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--signal-danger)]"
      >
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }

  if (saveStatus === 'unsaved') {
    return (
      <span
        data-save-status="unsaved"
        role="status"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--signal-warning)]"
      >
        <span
          className="h-1.5 w-1.5 rounded-full bg-[var(--signal-warning)]"
          aria-hidden="true"
        />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span
      data-save-status="saved"
      role="status"
      className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-secondary)] tabular-nums"
    >
      <CheckCircle2
        className="h-3.5 w-3.5 text-[var(--status-signed)]"
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}

function ClinicalChecksButton({
  verifyCount,
  noteCount,
  isOpen,
  onClick,
}: {
  verifyCount: number;
  noteCount: number;
  isOpen: boolean;
  onClick: () => void;
}) {
  const hasVerify = verifyCount > 0;
  const hasNotes = noteCount > 0;
  const status = hasVerify ? 'verify' : hasNotes ? 'notes' : 'ok';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={isOpen}
      data-laterality-status={hasVerify ? 'warning' : 'ok'}
      data-clinical-checks-status={status}
      className={`inline-flex h-8 items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors ${
        hasVerify
          ? 'border-[var(--signal-warning-border)] bg-[var(--signal-warning-bg)] text-[var(--signal-warning)] hover:opacity-90'
          : hasNotes
            ? 'border-[var(--border-strong)] bg-[var(--surface-subtle)] text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]'
            : 'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]'
      }`}
    >
      {hasVerify ? (
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      ) : hasNotes ? (
        <Info className="h-3.5 w-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
      ) : (
        <ShieldCheck
          className="h-3.5 w-3.5 text-[var(--status-signed)]"
          aria-hidden="true"
        />
      )}
      <span className="tabular-nums">
        {hasVerify
          ? `Verify: ${verifyCount}`
          : hasNotes
            ? `Notes: ${noteCount}`
            : 'Checks OK'}
      </span>
    </button>
  );
}

export function WorkspaceHeader({
  study,
  reportStatus,
  saveStatus,
  lastSavedAt,
  verifyCount,
  noteCount,
  showLateralityPopover,
  isSigning,
  canSign,
  canReturnToWorklist,
  isReturningToWorklist,
  onBackToWorklist,
  onToggleLaterality,
  onOpenShortcuts,
  onRequestSign,
}: WorkspaceHeaderProps) {
  const isSigned = reportStatus === 'signed';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-header)] text-[var(--ink-primary)]">
      {/* Primary bar */}
      <div className="flex h-12 items-center justify-between gap-3 px-3 sm:px-4 lg:h-13">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onBackToWorklist}
            disabled={!canReturnToWorklist || isReturningToWorklist}
            title={
              !canReturnToWorklist
                ? 'Resolve the active conflict before returning to worklist'
                : 'Return to worklist (Alt+Left)'
            }
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isReturningToWorklist ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Worklist</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-sm font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
                {study.description}
              </h1>
              <span className="hidden shrink-0 font-mono text-xs text-[var(--ink-muted)] tabular-nums sm:inline">
                {study.accessionNumber}
              </span>
            </div>
            <p className="hidden truncate text-xs text-[var(--ink-secondary)] md:block">
              {study.patientName} ({study.patientAge}
              {study.patientSex})
            </p>
          </div>
        </div>

        {/* Right controls — status inline on desktop (>= 1024px) */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-2.5 lg:flex">
            <SaveIndicator
              saveStatus={saveStatus}
              reportStatus={reportStatus}
              lastSavedAt={lastSavedAt}
            />
            <ClinicalChecksButton
              verifyCount={verifyCount}
              noteCount={noteCount}
              isOpen={showLateralityPopover}
              onClick={onToggleLaterality}
            />
            <ThemeToggle />
            <button
              type="button"
              onClick={onOpenShortcuts}
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts (?)"
              className="inline-flex h-8 items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2 text-xs text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
            >
              <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
              <kbd className="font-mono text-[10px]">?</kbd>
            </button>
          </div>

          {isSigned ? (
            <span className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--status-signed-border)] bg-[var(--status-signed-bg)] px-2.5 text-xs font-medium text-[var(--status-signed)]">
              <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
              Signed
            </span>
          ) : (
            <button
              type="button"
              onClick={onRequestSign}
              disabled={!canSign || isSigning}
              className="inline-flex h-8 items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSigning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isSigning ? 'Signing...' : 'Sign report'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Dedicated Status Rail below 1024px so Save state & Checks never wrap or vanish */}
      <div className="flex h-10 items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 sm:px-4 lg:hidden">
        <SaveIndicator
          saveStatus={saveStatus}
          reportStatus={reportStatus}
          lastSavedAt={lastSavedAt}
        />
        <div className="flex items-center gap-1.5">
          <ClinicalChecksButton
            verifyCount={verifyCount}
            noteCount={noteCount}
            isOpen={showLateralityPopover}
            onClick={onToggleLaterality}
          />
          <ThemeToggle className="h-8 w-8" />
          <button
            type="button"
            onClick={onOpenShortcuts}
            aria-label="Keyboard shortcuts"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--surface-panel)] text-xs text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
          >
            <Keyboard className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
