'use client';

import Link from 'next/link';
import { ArrowUpDown, Keyboard, RefreshCw, Search, X } from 'lucide-react';
import type { ReportStatus } from '@/lib/types';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { ScoutPreviewPanel } from '@/components/worklist/ScoutPreviewPanel';
import { useWorklistView } from './useWorklistView';
import {
  formatPatientMeta,
  formatShortTimestamp,
  formatSyncTime,
  getStatusLabel,
  type WorklistFilterStatus,
  type WorklistSortOption,
} from './worklistView.utils';

const STATUS_TABS: Array<{
  key: WorklistFilterStatus;
  label: string;
  shortcut: string;
}> = [
  { key: 'all', label: 'All', shortcut: '1' },
  { key: 'unread', label: 'Unread', shortcut: '2' },
  { key: 'draft', label: 'Draft', shortcut: '3' },
  { key: 'signed', label: 'Signed', shortcut: '4' },
];

const SORT_OPTIONS: Array<{ value: WorklistSortOption; label: string }> = [
  { value: 'priority', label: 'Priority (unread first)' },
  { value: 'updated', label: 'Most recently updated' },
  { value: 'accession', label: 'Accession number' },
];

function StatusIndicator({ status }: { status: ReportStatus }) {
  const styles: Record<
    ReportStatus,
    { dot: string; text: string; bg: string; border: string }
  > = {
    unread: {
      dot: 'bg-[var(--status-unread)]',
      text: 'text-[var(--status-unread)]',
      bg: 'bg-[var(--status-unread-bg)]',
      border: 'border-transparent',
    },
    draft: {
      dot: 'bg-[var(--status-draft)]',
      text: 'text-[var(--status-draft)]',
      bg: 'bg-[var(--status-draft-bg)]',
      border: 'border-[var(--status-draft-border)]',
    },
    signed: {
      dot: 'bg-[var(--status-signed)]',
      text: 'text-[var(--status-signed)]',
      bg: 'bg-[var(--status-signed-bg)]',
      border: 'border-[var(--status-signed-border)]',
    },
  };
  const current = styles[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium ${current.bg} ${current.text} ${current.border}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${current.dot}`}
        aria-hidden="true"
      />
      {getStatusLabel(status)}
    </span>
  );
}

export function WorklistView() {
  const {
    searchInputRef,
    shortcutsDialogRef,
    counts,
    filteredStudies,
    statusFilter,
    searchQuery,
    sortBy,
    activeIndex,
    isLoading,
    isRefreshing,
    lastSyncedAt,
    healthStatus,
    errorMessage,
    showShortcuts,
    setSelectedIndex,
    setShowShortcuts,
    handleStatusChange,
    handleSortChange,
    handleSearchChange,
    openStudy,
    resetFilters,
    handleRefresh,
    handleRetry,
  } = useWorklistView();

  const signedPercent =
    counts.all > 0 ? Math.round((counts.signed / counts.all) * 100) : 0;
  const syncLabel = formatSyncTime(lastSyncedAt);
  const selectedStudy =
    activeIndex >= 0 ? (filteredStudies[activeIndex] ?? null) : null;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* Workstation top bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--surface-header)]">
        <div className="mx-auto flex h-13 max-w-[1380px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              onClick={(event) => {
                if (
                  statusFilter !== 'all' ||
                  searchQuery.trim() !== '' ||
                  sortBy !== 'priority'
                ) {
                  event.preventDefault();
                  resetFilters();
                }
              }}
              className="flex items-center gap-2.5 rounded"
            >
              <span
                className="flex h-6 w-6 items-center justify-center rounded bg-[var(--accent-primary)] font-display text-xs font-bold text-white"
                aria-hidden="true"
              >
                R
              </span>
              <h1 className="font-display text-sm font-semibold tracking-[-0.015em] text-[var(--ink-primary)] sm:text-[15px]">
                Radiology reporting
              </h1>
            </Link>
            <span className="hidden text-xs text-[var(--ink-muted)] tabular-nums sm:inline">
              {counts.unread} unread, {counts.draft} draft
            </span>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]"
              aria-label="Keyboard shortcuts"
            >
              <Keyboard className="h-3.5 w-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
              <span className="hidden sm:inline">Shortcuts</span>
              <kbd className="font-mono text-[11px] text-[var(--ink-muted)]">
                ?
              </kbd>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1380px] flex-1 flex-col px-4 pt-6 pb-10 sm:px-6 sm:pt-8 sm:pb-12">
        {/* Compact clinical queue overview strip */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-base font-semibold tracking-[-0.015em] text-[var(--ink-primary)]">
              Reading queue
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <span className="text-xs text-[var(--ink-secondary)] tabular-nums">
                {counts.signed} of {counts.all} reports signed
              </span>
              <div
                role="progressbar"
                aria-label="Signed reports progress"
                aria-valuemin={0}
                aria-valuemax={counts.all}
                aria-valuenow={counts.signed}
                className="h-1.5 w-28 overflow-hidden rounded-full bg-[var(--border-subtle)]"
              >
                <div
                  className="h-full rounded-full bg-[var(--accent-primary)] transition-[width] duration-300"
                  style={{ width: `${signedPercent}%` }}
                />
              </div>
              {syncLabel ? (
                <span className="hidden text-xs text-[var(--ink-muted)] tabular-nums md:inline">
                  Synced {syncLabel}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-panel)] px-2.5 text-xs text-[var(--ink-secondary)]">
              <ArrowUpDown
                className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                aria-hidden="true"
              />
              <span className="sr-only">Sort studies</span>
              <select
                aria-label="Sort studies"
                value={sortBy}
                onChange={(event) =>
                  handleSortChange(event.target.value as WorklistSortOption)
                }
                className="cursor-pointer bg-[var(--surface-panel)] pr-1 text-xs font-medium text-[var(--ink-primary)] focus:outline-none"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing || isLoading}
              aria-label="Refresh study worklist"
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-panel)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[var(--ink-secondary)] ${
                  isRefreshing ? 'animate-spin' : ''
                }`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Split reading room layout: queue + live PACS scout preview on desktop */}
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0">
            <section
              aria-label="Study worklist"
              className="overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)]"
            >
              {/* Filter and search toolbar */}
              <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div
                  role="tablist"
                  aria-label="Filter studies by report status"
                  className="flex flex-wrap items-center gap-1"
                >
                  {STATUS_TABS.map((tab) => {
                    const selected = statusFilter === tab.key;
                    const count = counts[tab.key];
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        aria-controls="worklist-results-panel"
                        onClick={() => handleStatusChange(tab.key)}
                        className={`inline-flex min-h-8 items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-medium transition-colors sm:min-h-0 ${
                          selected
                            ? 'bg-[var(--accent-primary)] text-white'
                            : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`inline-block min-w-[2ch] text-right font-mono text-[11px] tabular-nums ${
                            selected ? 'text-white' : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {count}
                        </span>
                        <span className="sr-only">
                          {' '}
                          {count === 1 ? 'study' : 'studies'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Filter by patient, accession, exam"
                    aria-label="Filter studies"
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--surface-panel)] py-1.5 pr-8 pl-8 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--accent-focus)] focus:outline-none"
                  />
                  {searchQuery ? (
                    <button
                      type="button"
                      onClick={() => handleSearchChange('')}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <kbd
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-1 font-mono text-[10px] text-[var(--ink-muted)] sm:inline-block"
                    >
                      /
                    </kbd>
                  )}
                </div>
              </div>

              {/* Content area */}
              <div id="worklist-results-panel" role="tabpanel">
                {errorMessage ? (
                  <div
                    role="alert"
                    className="flex flex-col items-start gap-3 px-6 py-10 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium text-[var(--signal-danger)]">
                        Unable to load study worklist
                      </p>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                        {errorMessage}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRetry}
                      className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                ) : isLoading ? (
                  <div aria-busy="true">
                    {/* Desktop 10-row skeleton matching real table dimensions to prevent footer CLS */}
                    <div className="hidden md:block">
                      <div className="h-[37px] border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)]" />
                      <div className="divide-y divide-[var(--border-subtle)]">
                        {Array.from({ length: 10 }, (_, idx) => (
                          <div
                            key={idx}
                            className="flex h-[67px] items-center gap-4 px-4"
                          >
                            <div className="h-11 w-11 shrink-0 animate-pulse rounded bg-[var(--surface-subtle)]" />
                            <div className="flex-1 space-y-2">
                              <div className="h-4 w-56 animate-pulse rounded bg-[var(--surface-subtle)]" />
                              <div className="h-3 w-72 animate-pulse rounded bg-[var(--surface-subtle)]" />
                            </div>
                            <div className="h-4 w-24 animate-pulse rounded bg-[var(--surface-subtle)]" />
                            <div className="h-5 w-16 animate-pulse rounded bg-[var(--surface-subtle)]" />
                          </div>
                        ))}
                      </div>
                    </div>
                    {/* Mobile 10-card skeleton matching real list dimensions to prevent footer CLS */}
                    <div className="divide-y divide-[var(--border-subtle)] md:hidden">
                      {Array.from({ length: 10 }, (_, idx) => (
                        <div
                          key={idx}
                          className="flex h-[98px] items-start gap-3 px-4 py-3.5"
                        >
                          <div className="h-12 w-12 shrink-0 animate-pulse rounded bg-[var(--surface-subtle)]" />
                          <div className="flex-1 space-y-2">
                            <div className="h-4 w-32 animate-pulse rounded bg-[var(--surface-subtle)]" />
                            <div className="h-4 w-48 animate-pulse rounded bg-[var(--surface-subtle)]" />
                            <div className="h-3 w-40 animate-pulse rounded bg-[var(--surface-subtle)]" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : filteredStudies.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <p className="text-sm font-medium text-[var(--ink-primary)]">
                      No studies match the current filter
                    </p>
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                      Clear the search or switch status tabs to inspect all available
                      studies.
                    </p>
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-4 rounded border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
                    >
                      Reset filters
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Desktop clinical queue table with scan scout thumbnails */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs font-medium text-[var(--ink-muted)]">
                            <th className="w-[72px] py-2.5 pr-2 pl-4">Scan</th>
                            <th className="px-3 py-2.5">Study</th>
                            <th className="w-44 px-3 py-2.5">Patient</th>
                            <th className="w-32 px-3 py-2.5">Accession</th>
                            <th className="w-28 px-3 py-2.5 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)]">
                          {filteredStudies.map((study, index) => {
                            const isActive = index === activeIndex;
                            const thumb = study.previewImages[0];
                            return (
                              <tr
                                key={study.id}
                                onMouseEnter={() => setSelectedIndex(index)}
                                onClick={() => openStudy(study.id)}
                                data-study-id={study.id}
                                data-selected={isActive ? 'true' : 'false'}
                                className={`cursor-pointer transition-colors ${
                                  isActive
                                    ? 'bg-[var(--accent-surface)]'
                                    : 'hover:bg-[var(--surface-hover)]'
                                }`}
                              >
                                <td
                                  className={`border-l-3 py-2.5 pr-2 pl-3.5 align-middle ${
                                    isActive
                                      ? 'border-l-[var(--accent-focus)]'
                                      : 'border-l-transparent'
                                  }`}
                                >
                                  <div className="relative h-11 w-11 overflow-hidden rounded border border-[var(--border-pacs)] bg-[#070a10]">
                                    {thumb ? (
                                      /* eslint-disable-next-line @next/next/no-img-element */
                                      <img
                                        src={thumb.imageUrl}
                                        alt=""
                                        width={44}
                                        height={44}
                                        aria-hidden="true"
                                        className="h-full w-full object-contain"
                                      />
                                    ) : null}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 align-middle">
                                  <Link
                                    href={`/studies/${encodeURIComponent(study.id)}`}
                                    aria-label={study.description}
                                    onClick={(e) => e.stopPropagation()}
                                    className="group block rounded py-0.5"
                                  >
                                    <span className="flex items-center gap-2">
                                      <span className="shrink-0 rounded border border-[var(--modality-border)] bg-[var(--modality-bg)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--modality-ink)]">
                                        {study.modality}
                                      </span>
                                      <span className="truncate font-medium text-[var(--ink-primary)] group-hover:text-[var(--accent-ink)]">
                                        {study.description}
                                      </span>
                                    </span>
                                    <span className="mt-1 block line-clamp-1 text-xs text-[var(--ink-secondary)]">
                                      {study.clinicalIndication}
                                    </span>
                                  </Link>
                                </td>
                                <td className="px-3 py-2.5 align-middle">
                                  <div className="truncate text-xs font-medium text-[var(--ink-primary)]">
                                    {study.patientName}
                                  </div>
                                  <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                                    {formatPatientMeta(study)}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 align-middle">
                                  <div className="font-mono text-xs text-[var(--ink-secondary)] tabular-nums">
                                    {study.accessionNumber}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
                                    {formatShortTimestamp(study.reportUpdatedAt)}
                                  </div>
                                </td>
                                <td className="px-3 py-2.5 text-right align-middle">
                                  <StatusIndicator status={study.reportStatus} />
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Narrow / mobile compact clinical list with scan thumbnails */}
                    <ul className="divide-y divide-[var(--border-subtle)] md:hidden">
                      {filteredStudies.map((study, index) => {
                        const isActive = index === activeIndex;
                        const thumb = study.previewImages[0];
                        return (
                          <li key={study.id}>
                            <Link
                              href={`/studies/${encodeURIComponent(study.id)}`}
                              data-study-id={study.id}
                              className={`flex items-start gap-3 border-l-3 px-4 py-3.5 transition-colors ${
                                isActive
                                  ? 'border-l-[var(--accent-focus)] bg-[var(--accent-surface)]'
                                  : 'border-l-transparent hover:bg-[var(--surface-hover)]'
                              }`}
                            >
                              <div className="h-12 w-12 shrink-0 overflow-hidden rounded border border-[var(--border-pacs)] bg-[#070a10]">
                                {thumb ? (
                                  /* eslint-disable-next-line @next/next/no-img-element */
                                  <img
                                    src={thumb.imageUrl}
                                    alt=""
                                    width={48}
                                    height={48}
                                    aria-hidden="true"
                                    className="h-full w-full object-contain"
                                  />
                                ) : null}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <span className="rounded border border-[var(--modality-border)] bg-[var(--modality-bg)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--modality-ink)]">
                                      {study.modality}
                                    </span>
                                    <StatusIndicator status={study.reportStatus} />
                                  </div>
                                  <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                                    {study.accessionNumber}
                                  </span>
                                </div>
                                <p className="mt-1.5 truncate text-sm font-medium text-[var(--ink-primary)]">
                                  {study.description}
                                </p>
                                <div className="mt-0.5 flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                                  <span>
                                    {study.patientName} ({study.patientAge}
                                    {study.patientSex})
                                  </span>
                                  <span className="tabular-nums">
                                    {study.imageCount} images
                                  </span>
                                </div>
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
            </section>

            <p className="mt-3 hidden text-xs text-[var(--ink-muted)] sm:block">
              Use <kbd className="font-mono text-[11px]">↑</kbd> /{' '}
              <kbd className="font-mono text-[11px]">↓</kbd> to preview a study,{' '}
              <kbd className="font-mono text-[11px]">Enter</kbd> to open,{' '}
              <kbd className="font-mono text-[11px]">/</kbd> to filter, and{' '}
              <kbd className="font-mono text-[11px]">1–4</kbd> to switch status tabs.
            </p>
          </div>

          {/* Live desktop PACS Scout Preview panel */}
          <ScoutPreviewPanel
            study={selectedStudy}
            isLoading={isLoading}
            onOpenStudy={openStudy}
          />
        </div>
      </main>

      {/* Grounded clinical workstation footer */}
      <footer className="mt-auto border-t border-[var(--border-subtle)] bg-[var(--surface-header)]">
        <div className="mx-auto flex w-full max-w-[1380px] flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-3.5 text-xs text-[var(--ink-muted)] sm:px-6">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span
              data-db-health={healthStatus}
              className="inline-flex min-w-[156px] items-center gap-1.5 text-[var(--ink-secondary)]"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  healthStatus === 'connected'
                    ? 'bg-[var(--status-signed)]'
                    : healthStatus === 'offline'
                      ? 'bg-[var(--signal-danger)]'
                      : 'bg-[var(--signal-warning)]'
                }`}
                aria-hidden="true"
              />
              {healthStatus === 'connected'
                ? 'PostgreSQL connected'
                : healthStatus === 'offline'
                  ? 'Database unreachable'
                  : 'Checking connection'}
            </span>
            <span>Synthetic mock dataset — no PHI</span>
            <button
              type="button"
              onClick={() => setShowShortcuts(true)}
              className="rounded py-1 text-[var(--ink-secondary)] underline-offset-2 hover:text-[var(--ink-primary)] hover:underline"
            >
              Shortcuts guide
            </button>
          </div>
        </div>
      </footer>

      {showShortcuts ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Worklist keyboard shortcuts"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 py-6 sm:p-6"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            ref={shortcutsDialogRef}
            tabIndex={-1}
            className="flex max-h-[calc(100dvh-3rem)] w-full max-w-md flex-col overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-5 focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
                Worklist shortcuts
              </h2>
              <button
                type="button"
                data-autofocus=""
                onClick={() => setShowShortcuts(false)}
                aria-label="Close shortcuts"
                className="rounded p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-3 min-h-0 flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto pr-1 text-xs">
              {[
                ['Move selection & preview', '↑ / ↓ or j / k'],
                ['Open selected study', 'Enter'],
                ['Focus search', '/'],
                ['Switch filter tabs', '1 All, 2 Unread, 3 Draft, 4 Signed'],
                ['Close dialog or clear search', 'Esc'],
              ].map(([label, keys]) => (
                <div
                  key={label}
                  className="flex items-center justify-between py-2"
                >
                  <dt className="text-[var(--ink-secondary)]">{label}</dt>
                  <dd className="font-mono text-[11px] text-[var(--ink-primary)]">
                    {keys}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : null}
    </div>
  );
}
