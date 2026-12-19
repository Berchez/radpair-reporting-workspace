'use client';

import { ArrowUpRight, Layers } from 'lucide-react';
import type { ReportStatus, StudyListItem } from '@/lib/types';
import { formatShortTimestamp, getStatusLabel } from '../WorklistView/worklistView.utils';

export interface ScoutPreviewPanelProps {
  study: StudyListItem | null;
  isLoading?: boolean;
  onOpenStudy: (studyId: string) => void;
}

function PreviewStatusPill({ status }: { status: ReportStatus }) {
  const styles: Record<ReportStatus, string> = {
    unread:
      'bg-[var(--status-unread-bg)] text-[var(--status-unread)] border-transparent',
    draft:
      'bg-[var(--status-draft-bg)] text-[var(--status-draft)] border-[var(--status-draft-border)]',
    signed:
      'bg-[var(--status-signed-bg)] text-[var(--status-signed)] border-[var(--status-signed-border)]',
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      {getStatusLabel(status)}
    </span>
  );
}

export function ScoutPreviewPanel({
  study,
  isLoading = false,
  onOpenStudy,
}: ScoutPreviewPanelProps) {
  if (isLoading) {
    return (
      <aside
        aria-label="Study scout preview"
        aria-busy="true"
        data-scout-preview="loading"
        className="sticky top-[72px] hidden overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] lg:block"
      >
        <div className="flex min-h-[43px] items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2.5">
          <div className="h-3.5 w-24 animate-pulse rounded bg-[var(--surface-hover)]" />
          <div className="h-3.5 w-28 animate-pulse rounded bg-[var(--surface-hover)]" />
        </div>
        <div className="border-b border-[var(--border-pacs)] bg-[var(--surface-pacs)] p-2.5">
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 4 }, (_, idx) => (
              <div
                key={idx}
                className="aspect-square animate-pulse rounded border border-[var(--border-pacs)] bg-[var(--surface-film)]"
              />
            ))}
          </div>
        </div>
        <div className="space-y-3.5 p-4">
          <div className="space-y-2">
            <div className="h-4 w-32 animate-pulse rounded bg-[var(--surface-subtle)]" />
            <div className="h-5 w-48 animate-pulse rounded bg-[var(--surface-subtle)]" />
          </div>
          <div className="h-9 animate-pulse rounded bg-[var(--surface-subtle)]" />
          <div className="h-10 animate-pulse rounded bg-[var(--surface-subtle)]" />
          <div className="h-9 animate-pulse rounded bg-[var(--surface-subtle)]" />
        </div>
      </aside>
    );
  }

  if (!study) {
    return (
      <aside
        aria-label="Study scout preview"
        data-scout-preview=""
        className="hidden min-h-[220px] rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-6 text-center lg:block"
      >
        <p className="text-xs text-[var(--ink-muted)]">
          Select a study from the queue to inspect its scout images.
        </p>
      </aside>
    );
  }

  const frames = study.previewImages.slice(0, 4);

  return (
    <aside
      aria-label="Study scout preview"
      data-scout-preview={study.id}
      className="sticky top-[72px] hidden overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] lg:block"
    >
      {/* Panel header */}
      <div className="flex min-h-[43px] items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 rounded-full bg-[var(--accent-focus)]"
            aria-hidden="true"
          />
          <h3 className="font-display text-xs font-semibold text-[var(--ink-primary)]">
            Scout preview
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
            {study.accessionNumber}
          </span>
          <PreviewStatusPill status={study.reportStatus} />
        </div>
      </div>

      {/* Calibrated 2x2 dark PACS scout image grid */}
      <div className="border-b border-[var(--border-pacs)] bg-[var(--surface-pacs)] p-2.5">
        <div className="grid grid-cols-2 gap-2">
          {frames.map((frame, index) => (
            <button
              key={frame.id}
              type="button"
              onClick={() => onOpenStudy(study.id)}
              className="group relative aspect-square overflow-hidden rounded border border-[var(--border-pacs)] bg-[#06090f] text-left transition-colors hover:border-[var(--accent-focus)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={frame.imageUrl}
                alt=""
                width={600}
                height={600}
                className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
              />
              <span
                aria-hidden="true"
                className="absolute top-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[10px] text-[var(--ink-on-pacs)] tabular-nums"
              >
                {index + 1}/{study.imageCount}
              </span>
              <span className="absolute right-1.5 bottom-1.5 left-1.5 truncate rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-[var(--ink-on-pacs)]">
                <span className="sr-only">Open {study.description}: </span>
                {frame.seriesLabel}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Study metadata & clinical indication */}
      <div className="space-y-3.5 p-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded border border-[var(--modality-border)] bg-[var(--modality-bg)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--modality-ink)]">
              {study.modality}
            </span>
            <span className="text-xs text-[var(--ink-muted)]">
              {study.bodyPart}
            </span>
            <span className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
              <Layers className="h-3 w-3" aria-hidden="true" />
              {study.imageCount} views
            </span>
          </div>
          <p className="mt-1.5 font-display text-sm font-semibold text-[var(--ink-primary)]">
            {study.description}
          </p>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2 border-y border-[var(--border-subtle)] py-2.5 text-xs">
          <div>
            <span className="font-medium text-[var(--ink-primary)]">
              {study.patientName}
            </span>
            <span className="ml-2 font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
              {study.patientAge}
              {study.patientSex} {study.patientMrn}
            </span>
          </div>
          <span className="text-[11px] text-[var(--ink-muted)] tabular-nums">
            {formatShortTimestamp(study.reportUpdatedAt)}
          </span>
        </div>

        <div>
          <p className="text-[11px] font-medium text-[var(--ink-muted)]">
            Clinical indication
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {study.clinicalIndication}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onOpenStudy(study.id)}
          className="inline-flex w-full items-center justify-center gap-2 rounded bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
        >
          <span>Open report</span>
          <kbd className="rounded bg-black/25 px-1.5 py-0.5 font-mono text-[10px] font-medium text-white">
            Enter
          </kbd>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
