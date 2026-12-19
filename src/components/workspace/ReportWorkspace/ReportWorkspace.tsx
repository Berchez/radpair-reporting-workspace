'use client';

import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  FileCheck2,
  RefreshCw,
} from 'lucide-react';
import { KeyImagePickerModal } from '@/components/editor/KeyImagePickerModal';
import { ReportEditor } from '@/components/editor/ReportEditor';
import { ClinicalCheckBanner } from '@/components/workspace/ClinicalCheckBanner';
import { ConflictBanner } from '@/components/workspace/ConflictBanner';
import { FilmRail } from '@/components/workspace/FilmRail';
import { ImageLightbox } from '@/components/workspace/ImageLightbox';
import { LateralityPopover } from '@/components/workspace/LateralityPopover';
import { ShortcutsModal } from '@/components/workspace/ShortcutsModal';
import { SignDialog } from '@/components/workspace/SignDialog';
import {
  WorkspaceHeader,
  formatSignedDateTime,
} from '@/components/workspace/WorkspaceHeader';
import { useReportWorkspace } from './useReportWorkspace';

export interface ReportWorkspaceProps {
  studyId: string;
}

export function ReportWorkspace({ studyId }: ReportWorkspaceProps) {
  const {
    editorRef,
    study,
    images,
    report,
    localContent,
    editorSyncKey,
    isLoading,
    loadError,
    saveStatus,
    saveError,
    conflictReport,
    isResolvingConflict,
    isSignDialogOpen,
    isSigning,
    isNavigatingBack,
    signError,
    lightboxIndex,
    isKeyImagePickerOpen,
    showLateralityPopover,
    showShortcutsModal,
    narrowRibbonCollapsed,
    mobileTab,
    nextUnreadStudy,
    placedImageIds,
    activeVerifyChecks,
    activeNoteChecks,
    confirmedChecks,
    setLightboxIndex,
    setIsKeyImagePickerOpen,
    setShowLateralityPopover,
    setShowShortcutsModal,
    setNarrowRibbonCollapsed,
    setMobileTab,
    setIsSignDialogOpen,
    handleEditorChange,
    handleRetrySave,
    handleLoadLatest,
    handleOverwriteWithDraft,
    handleBackToWorklist,
    handleRequestSign,
    handleConfirmSign,
    handleInsertImage,
    handleInspectImageById,
    handleConfirmCheck,
    handleUndoConfirmCheck,
    handleLocateCheck,
    handleOpenNextUnread,
    handleRetryLoad,
  } = useReportWorkspace(studyId);

  if (isLoading) {
    return (
      <div className="flex h-dvh flex-col overflow-hidden bg-[var(--surface-canvas)]">
        <div className="h-12 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--surface-header)] px-4 py-3 lg:h-13">
          <div className="h-6 w-64 animate-pulse rounded bg-[var(--surface-subtle)]" />
        </div>
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="hidden w-[276px] shrink-0 border-r border-[var(--border-pacs)] bg-[var(--surface-pacs)] p-2.5 lg:block xl:w-[292px]">
            <div className="space-y-2.5">
              <div className="aspect-[4/3] animate-pulse rounded bg-[var(--surface-film)]" />
              <div className="aspect-[4/3] animate-pulse rounded bg-[var(--surface-film)]" />
              <div className="aspect-[4/3] animate-pulse rounded bg-[var(--surface-film)]" />
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="h-11 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--surface-panel)] px-6 py-2">
              <div className="h-6 w-48 animate-pulse rounded bg-[var(--surface-subtle)]" />
            </div>
            <div className="flex-1 overflow-hidden px-4 pt-5 sm:px-8 sm:pt-8">
              <div className="mx-auto min-h-[720px] max-w-[760px] animate-pulse rounded-md border border-[var(--sheet-border)] bg-[var(--surface-sheet)]" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !study || !report || !localContent) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center px-6">
        <div className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-6">
          <p className="font-display text-sm font-semibold text-[var(--ink-primary)]">
            Unable to open study
          </p>
          <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
            {loadError ?? 'The requested study could not be loaded.'}
          </p>
          <div className="mt-4 flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--ink-primary)] hover:bg-[var(--surface-hover)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back to worklist
            </Link>
            <button
              type="button"
              onClick={handleRetryLoad}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      </main>
    );
  }

  const isSigned = report.status === 'signed';

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--surface-canvas)]">
      <WorkspaceHeader
        study={study}
        reportStatus={report.status}
        saveStatus={saveStatus}
        lastSavedAt={report.updatedAt}
        verifyCount={activeVerifyChecks.length}
        noteCount={activeNoteChecks.length}
        showLateralityPopover={showLateralityPopover}
        isSigning={isSigning}
        canSign={!isSigned && conflictReport === null}
        canReturnToWorklist={conflictReport === null && !isSigning}
        isReturningToWorklist={isNavigatingBack}
        onBackToWorklist={() => void handleBackToWorklist()}
        onToggleLaterality={() => setShowLateralityPopover((open) => !open)}
        onOpenShortcuts={() => setShowShortcutsModal(true)}
        onRequestSign={handleRequestSign}
      />

      {/* Mobile (<640px) clean segmented switcher */}
      <div
        role="tablist"
        aria-label="Workspace view"
        className="grid grid-cols-2 border-b border-[var(--border-subtle)] bg-[var(--surface-header)] sm:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'report'}
          aria-controls="workspace-report-panel"
          onClick={() => setMobileTab('report')}
          className={`py-2 text-xs font-medium transition-colors ${
            mobileTab === 'report'
              ? 'border-b-2 border-[var(--accent-focus)] text-[var(--ink-primary)]'
              : 'text-[var(--ink-secondary)]'
          }`}
        >
          Report
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === 'images'}
          aria-controls="workspace-images-panel"
          onClick={() => setMobileTab('images')}
          className={`py-2 text-xs font-medium transition-colors ${
            mobileTab === 'images'
              ? 'border-b-2 border-[var(--accent-focus)] text-[var(--ink-primary)]'
              : 'text-[var(--ink-secondary)]'
          }`}
        >
          Images ({images.length})
        </button>
      </div>

      {/* Narrow split-screen (640px - 1023px) docked horizontal dark filmstrip */}
      <div className="hidden sm:block lg:hidden">
        <FilmRail
          mode="narrow-ribbon"
          images={images}
          placedImageIds={placedImageIds}
          readOnly={isSigned}
          collapsed={narrowRibbonCollapsed}
          onToggleCollapse={() => setNarrowRibbonCollapsed((c) => !c)}
          onInspectImage={setLightboxIndex}
          onInsertImage={handleInsertImage}
        />
      </div>

      {/* Main workspace split */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop (>= 1024px) calibrated dark diagnostic left rail */}
        <div className="hidden h-full lg:flex">
          <FilmRail
            mode="desktop-rail"
            images={images}
            placedImageIds={placedImageIds}
            readOnly={isSigned}
            onInspectImage={setLightboxIndex}
            onInsertImage={handleInsertImage}
          />
        </div>

        {/* Mobile Images view (< 640px) */}
        <div
          id="workspace-images-panel"
          role="tabpanel"
          hidden={mobileTab !== 'images'}
          className={
            mobileTab === 'images'
              ? 'block flex-1 overflow-y-auto bg-[var(--surface-pacs)] sm:hidden'
              : 'hidden'
          }
        >
          {mobileTab === 'images' ? (
            <FilmRail
              mode="mobile-grid"
              images={images}
              placedImageIds={placedImageIds}
              readOnly={isSigned}
              onInspectImage={setLightboxIndex}
              onInsertImage={handleInsertImage}
            />
          ) : null}
        </div>

        {/* Clinical reporting column */}
        <main
          id="workspace-report-panel"
          className={`min-w-0 flex-1 flex-col overflow-hidden ${
            mobileTab === 'images' ? 'hidden sm:flex' : 'flex'
          }`}
        >
          {/* Signed read-only clinical confirmation strip */}
          {isSigned ? (
            <div
              data-signed-banner=""
              className="border-b border-[var(--status-signed-border)] bg-[var(--status-signed-bg)] px-4 py-2.5 sm:px-6"
            >
              <div className="mx-auto flex max-w-[760px] flex-wrap items-center justify-between gap-2 text-xs font-medium text-[var(--status-signed)]">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Signed on {formatSignedDateTime(report.signedAt)} — finalized
                    read-only clinical record.
                  </span>
                </div>
                {nextUnreadStudy ? (
                  <button
                    type="button"
                    data-next-unread-study={nextUnreadStudy.id}
                    onClick={handleOpenNextUnread}
                    title={`Open next unread study: ${nextUnreadStudy.description} (Alt+Right)`}
                    className="inline-flex items-center gap-1.5 rounded border border-[var(--status-signed-border)] bg-[var(--surface-panel)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--surface-hover)]"
                  >
                    <span>Next unread</span>
                    <kbd className="hidden font-mono text-[10px] text-[var(--ink-muted)] sm:inline">
                      Alt+→
                    </kbd>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Multi-tab conflict banner */}
          {conflictReport ? (
            <ConflictBanner
              localContent={localContent}
              latestReport={conflictReport}
              isResolving={isResolvingConflict}
              errorMessage={saveError}
              onLoadLatest={handleLoadLatest}
              onOverwriteWithDraft={() => void handleOverwriteWithDraft()}
            />
          ) : null}

          {/* Actionable failed-save banner preserving local text */}
          {saveError && !conflictReport ? (
            <div
              role="alert"
              data-save-error-banner=""
              className="border-b border-[var(--signal-danger-border)] bg-[var(--signal-danger-bg)] px-4 py-2.5 sm:px-6"
            >
              <div className="mx-auto flex max-w-[760px] flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[var(--signal-danger)]">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    <strong className="font-semibold">Failed to save.</strong>{' '}
                    {saveError}
                    {saveError.toLowerCase().includes('draft is preserved')
                      ? ''
                      : ' Your draft is preserved in the editor.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRetrySave}
                  className="inline-flex items-center gap-1 rounded border border-[var(--signal-danger-border)] bg-[var(--surface-panel)] px-2.5 py-1 text-xs font-medium text-[var(--signal-danger)] hover:bg-[var(--surface-hover)]"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Retry save
                </button>
              </div>
            </div>
          ) : null}

          {/* Inline clinical verification banner (yields when full panel is open or report is signed) */}
          {!isSigned &&
          !showLateralityPopover &&
          activeVerifyChecks.length > 0 ? (
            <ClinicalCheckBanner
              activeVerify={activeVerifyChecks}
              noteCount={activeNoteChecks.length}
              onLocate={handleLocateCheck}
              onConfirm={handleConfirmCheck}
              onOpenAll={() => setShowLateralityPopover(true)}
            />
          ) : null}

          {/* Deterministic clinical checks advisory panel */}
          <LateralityPopover
            isOpen={showLateralityPopover}
            readOnly={isSigned}
            activeVerify={activeVerifyChecks}
            activeNotes={activeNoteChecks}
            confirmedIssues={confirmedChecks}
            onLocate={handleLocateCheck}
            onConfirm={handleConfirmCheck}
            onUndoConfirm={handleUndoConfirmCheck}
            onClose={() => setShowLateralityPopover(false)}
          />

          <ReportEditor
            ref={editorRef}
            study={study}
            reportStatus={report.status}
            signedAt={report.signedAt}
            initialContent={localContent}
            syncKey={editorSyncKey}
            images={images}
            readOnly={isSigned}
            onChange={handleEditorChange}
            onInspectImageById={handleInspectImageById}
            onOpenKeyImagePicker={() => setIsKeyImagePickerOpen(true)}
          />
        </main>
      </div>

      <ImageLightbox
        images={images}
        activeIndex={lightboxIndex}
        readOnly={isSigned}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onInsertImage={handleInsertImage}
      />

      <KeyImagePickerModal
        isOpen={isKeyImagePickerOpen}
        images={images}
        onSelect={handleInsertImage}
        onClose={() => setIsKeyImagePickerOpen(false)}
      />

      <SignDialog
        isOpen={isSignDialogOpen}
        study={study}
        verifyIssues={activeVerifyChecks}
        noteIssues={activeNoteChecks}
        isSigning={isSigning}
        errorMessage={signError}
        onClose={() => setIsSignDialogOpen(false)}
        onConfirmSign={() => void handleConfirmSign()}
      />

      <ShortcutsModal
        isOpen={showShortcutsModal}
        onClose={() => setShowShortcutsModal(false)}
      />
    </div>
  );
}
