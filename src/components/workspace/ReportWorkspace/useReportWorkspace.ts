'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ApiClientError,
  fetchStudies,
  fetchStudyDetail,
  saveStudyReport,
  signStudyReport,
} from '@/lib/api-client';
import { runClinicalChecks } from '@/lib/clinical-checks';
import type {
  ClinicalCheckIssue,
  ReportDocument,
  ReportRecord,
  StudyDetail,
  StudyImage,
} from '@/lib/types';
import { extractKeyImageIds } from '@/lib/validation';
import type { ReportEditorHandle } from '@/components/editor/ReportEditor';
import { partitionClinicalChecks } from '@/components/workspace/LateralityPopover';
import type { SaveStatus } from '@/components/workspace/WorkspaceHeader';
import {
  AUTOSAVE_DEBOUNCE_MS,
  REPORT_SYNC_CHANNEL,
  isEditableKeyboardTarget,
  readConfirmedCheckSignatures,
  writeConfirmedCheckSignatures,
  type ReportSyncMessage,
} from './reportWorkspace.utils';

export function useReportWorkspace(studyId: string) {
  const router = useRouter();
  const editorRef = useRef<ReportEditorHandle>(null);

  const [study, setStudy] = useState<StudyDetail | null>(null);
  const [images, setImages] = useState<StudyImage[]>([]);
  const [report, setReport] = useState<ReportRecord | null>(null);
  const [localContent, setLocalContent] = useState<ReportDocument | null>(null);
  const [editorSyncKey, setEditorSyncKey] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [conflictReport, setConflictReport] = useState<ReportRecord | null>(
    null,
  );
  const [isResolvingConflict, setIsResolvingConflict] = useState(false);

  const [isSignDialogOpen, setIsSignDialogOpen] = useState(false);
  const [isSigning, setIsSigning] = useState(false);
  const [isNavigatingBack, setIsNavigatingBack] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [isKeyImagePickerOpen, setIsKeyImagePickerOpen] = useState(false);
  const [showLateralityPopover, setShowLateralityPopover] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);

  const [narrowRibbonCollapsed, setNarrowRibbonCollapsed] = useState(false);
  const [mobileTab, setMobileTab] = useState<'report' | 'images'>('report');
  const [nextUnreadState, setNextUnreadState] = useState<{
    forStudyId: string;
    study: {
      id: string;
      description: string;
      accessionNumber: string;
    } | null;
  }>({ forStudyId: studyId, study: null });
  const [confirmedState, setConfirmedState] = useState<{
    studyId: string;
    signatures: string[];
  }>({ studyId, signatures: [] });

  // Mutable refs for race-free autosave serialization & cross-tab sync
  const senderIdRef = useRef<string>('');
  const channelRef = useRef<BroadcastChannel | null>(null);
  const versionRef = useRef<number>(1);
  const statusRef = useRef<'unread' | 'draft' | 'signed'>('unread');
  const localContentRef = useRef<ReportDocument | null>(null);
  const dirtyRef = useRef<boolean>(false);
  const inFlightPromiseRef = useRef<Promise<boolean> | null>(null);
  const conflictRef = useRef<ReportRecord | null>(null);
  const isSigningRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushSaveRef = useRef<(overrideVersion?: number) => Promise<boolean>>(
    async () => true,
  );

  const clearDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const broadcastUpdate = useCallback(
    (updated: ReportRecord) => {
      try {
        const message: ReportSyncMessage = {
          type: 'report-updated',
          studyId,
          senderId: senderIdRef.current,
          report: updated,
        };
        channelRef.current?.postMessage(message);
      } catch {
        // BroadcastChannel unsupported or closed
      }
    },
    [studyId],
  );

  // Keep browser tab title specific to the open study for multi-tab workflows
  useEffect(() => {
    if (!study) return;
    const prevTitle = document.title;
    document.title = `${study.description} — ${study.accessionNumber} | Radiology Reporting`;
    return () => {
      document.title = prevTitle;
    };
  }, [study]);

  // Initial load from backend API
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchStudyDetail(studyId, controller.signal)
      .then((detail) => {
        if (!active) return;
        setStudy(detail.study);
        setImages(detail.images);
        setReport(detail.report);
        setLocalContent(detail.report.content);
        localContentRef.current = detail.report.content;
        versionRef.current = detail.report.version;
        statusRef.current = detail.report.status;
        dirtyRef.current = false;
        conflictRef.current = null;
        setConflictReport(null);
        setSaveError(null);
        setSaveStatus('saved');
        setLoadError(null);
        setConfirmedState({
          studyId,
          signatures: readConfirmedCheckSignatures(studyId),
        });
        setEditorSyncKey((k) => k + 1);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setLoadError(
          error instanceof ApiClientError
            ? error.message
            : 'Unable to load this study right now.',
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
      clearDebounce();
    };
  }, [clearDebounce, reloadToken, studyId]);

  const flushSave = useCallback(
    async (overrideVersion?: number): Promise<boolean> => {
      clearDebounce();

      if (statusRef.current === 'signed' || isSigningRef.current) {
        return true;
      }

      if (inFlightPromiseRef.current) {
        return inFlightPromiseRef.current;
      }

      const contentToSave = localContentRef.current;
      if (!contentToSave) return true;
      if (!dirtyRef.current && overrideVersion === undefined) {
        return true;
      }

      const expectedVersion = overrideVersion ?? versionRef.current;
      dirtyRef.current = false;
      setSaveStatus('saving');
      setSaveError(null);

      const task = (async (): Promise<boolean> => {
        try {
          const updated = await saveStudyReport(studyId, {
            expectedVersion,
            content: contentToSave,
          });

          // Guard against a stale HTTP response clearing a newer BroadcastChannel conflict/signature
          if (
            (conflictRef.current &&
              conflictRef.current.version > updated.version) ||
            updated.version < versionRef.current
          ) {
            return false;
          }

          versionRef.current = updated.version;
          statusRef.current = updated.status;
          conflictRef.current = null;
          setReport(updated);
          setConflictReport(null);
          setSaveError(null);
          broadcastUpdate(updated);

          if (!dirtyRef.current) {
            setSaveStatus('saved');
          }
          return true;
        } catch (error: unknown) {
          dirtyRef.current = true;

          if (
            error instanceof ApiClientError &&
            error.status === 409 &&
            error.latestReport
          ) {
            conflictRef.current = error.latestReport;
            setConflictReport(error.latestReport);
            setSaveStatus('failed');
            setSaveError(null);
            return false;
          }

          setSaveStatus('failed');
          setSaveError(
            error instanceof ApiClientError
              ? error.message
              : 'Unable to save report. Your draft is preserved.',
          );
          return false;
        } finally {
          inFlightPromiseRef.current = null;
        }
      })();

      inFlightPromiseRef.current = task;
      const succeeded = await task;

      // If more edits arrived while save was in flight (and we are not signing), schedule next save
      if (
        succeeded &&
        dirtyRef.current &&
        !conflictRef.current &&
        !isSigningRef.current
      ) {
        debounceTimerRef.current = setTimeout(() => {
          void flushSaveRef.current();
        }, AUTOSAVE_DEBOUNCE_MS);
      }

      return succeeded;
    },
    [broadcastUpdate, clearDebounce, studyId],
  );

  useEffect(() => {
    flushSaveRef.current = flushSave;
  }, [flushSave]);

  // Same-browser cross-tab notification channel
  useEffect(() => {
    if (!senderIdRef.current) {
      senderIdRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `tab-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }
    if (typeof BroadcastChannel === 'undefined') return;

    const channel = new BroadcastChannel(REPORT_SYNC_CHANNEL);
    channelRef.current = channel;

    channel.onmessage = (event: MessageEvent<ReportSyncMessage>) => {
      const msg = event.data;
      if (!msg || msg.type !== 'report-updated') return;
      if (msg.studyId !== studyId || msg.senderId === senderIdRef.current) {
        return;
      }
      if (msg.report.version <= versionRef.current) {
        return;
      }

      const hasLocalEdits =
        dirtyRef.current ||
        inFlightPromiseRef.current !== null ||
        conflictRef.current !== null;

      if (!hasLocalEdits) {
        versionRef.current = msg.report.version;
        statusRef.current = msg.report.status;
        localContentRef.current = msg.report.content;
        setReport(msg.report);
        setLocalContent(msg.report.content);
        setSaveStatus('saved');
        setSaveError(null);
        setEditorSyncKey((k) => k + 1);
        if (msg.report.status === 'signed') {
          setIsSignDialogOpen(false);
          setIsKeyImagePickerOpen(false);
        }
      } else {
        clearDebounce();
        conflictRef.current = msg.report;
        setConflictReport(msg.report);
        setSaveStatus('failed');
      }
    };

    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [clearDebounce, studyId]);

  // Retry failed save automatically when connection returns
  useEffect(() => {
    function handleOnline() {
      if (
        saveStatus === 'failed' &&
        !conflictRef.current &&
        dirtyRef.current &&
        statusRef.current !== 'signed'
      ) {
        void flushSave();
      }
    }

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [flushSave, saveStatus]);

  // Guard browser unload when unsaved changes or conflicts exist
  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (
        dirtyRef.current ||
        saveStatus === 'saving' ||
        saveStatus === 'failed' ||
        conflictRef.current !== null
      ) {
        event.preventDefault();
        event.returnValue = '';
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveStatus]);

  const handleEditorChange = useCallback(
    (nextDoc: ReportDocument) => {
      if (statusRef.current === 'signed') return;

      localContentRef.current = nextDoc;
      setLocalContent(nextDoc);
      dirtyRef.current = true;

      if (conflictRef.current) {
        return;
      }

      if (!inFlightPromiseRef.current) {
        setSaveStatus('unsaved');
      }
      setSaveError(null);

      clearDebounce();
      debounceTimerRef.current = setTimeout(() => {
        void flushSave();
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [clearDebounce, flushSave],
  );

  const handleRetrySave = useCallback(() => {
    if (conflictRef.current) return;
    void flushSave();
  }, [flushSave]);

  const handleLoadLatest = useCallback(() => {
    const latest = conflictRef.current;
    if (!latest) return;

    clearDebounce();
    versionRef.current = latest.version;
    statusRef.current = latest.status;
    localContentRef.current = latest.content;
    dirtyRef.current = false;
    conflictRef.current = null;

    setReport(latest);
    setLocalContent(latest.content);
    setConflictReport(null);
    setSaveError(null);
    setSaveStatus('saved');
    setEditorSyncKey((k) => k + 1);
  }, [clearDebounce]);

  const handleOverwriteWithDraft = useCallback(async () => {
    const latest = conflictRef.current;
    if (!latest || latest.status === 'signed') return;

    setIsResolvingConflict(true);
    try {
      await flushSave(latest.version);
    } finally {
      setIsResolvingConflict(false);
    }
  }, [flushSave]);

  const handleBackToWorklist = useCallback(async () => {
    if (conflictRef.current) {
      const banner = document.querySelector<HTMLElement>('[data-conflict-banner]');
      banner?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      banner?.querySelector<HTMLButtonElement>('button')?.focus();
      return;
    }
    if (isSigningRef.current) {
      return;
    }

    setIsNavigatingBack(true);
    try {
      // Drain both any in-flight save and any subsequent edits typed while it was in flight
      while (
        inFlightPromiseRef.current !== null ||
        dirtyRef.current ||
        debounceTimerRef.current !== null
      ) {
        if (inFlightPromiseRef.current) {
          const prevOk = await inFlightPromiseRef.current;
          if (!prevOk || conflictRef.current) return;
        }
        if (dirtyRef.current || debounceTimerRef.current !== null) {
          const nextOk = await flushSave();
          if (!nextOk || conflictRef.current) return;
        }
      }

      router.push('/');
    } finally {
      setIsNavigatingBack(false);
    }
  }, [flushSave, router]);

  const handleRequestSign = useCallback(() => {
    if (statusRef.current === 'signed' || conflictRef.current) return;
    setSignError(null);
    setIsSignDialogOpen(true);
  }, []);

  const handleConfirmSign = useCallback(async () => {
    if (statusRef.current === 'signed' || isSigningRef.current) return;

    isSigningRef.current = true;
    clearDebounce();
    setIsSigning(true);
    setSignError(null);

    try {
      // Wait for any in-flight autosave to finish so expectedVersion is fresh
      if (inFlightPromiseRef.current) {
        await inFlightPromiseRef.current;
      }
      clearDebounce();

      if (conflictRef.current) {
        setIsSignDialogOpen(false);
        return;
      }

      const signed = await signStudyReport(studyId, {
        expectedVersion: versionRef.current,
        content: localContentRef.current ?? undefined,
      });

      versionRef.current = signed.version;
      statusRef.current = signed.status;
      localContentRef.current = signed.content;
      dirtyRef.current = false;
      conflictRef.current = null;

      setReport(signed);
      setLocalContent(signed.content);
      setConflictReport(null);
      setSaveStatus('saved');
      setSaveError(null);
      setIsSignDialogOpen(false);
      broadcastUpdate(signed);
    } catch (error: unknown) {
      if (
        error instanceof ApiClientError &&
        error.status === 409 &&
        error.latestReport
      ) {
        conflictRef.current = error.latestReport;
        setConflictReport(error.latestReport);
        setSaveStatus('failed');
        setIsSignDialogOpen(false);
        return;
      }

      setSignError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to sign report. Please try again.',
      );
    } finally {
      isSigningRef.current = false;
      setIsSigning(false);
    }
  }, [broadcastUpdate, clearDebounce, studyId]);

  const handleInsertImage = useCallback((image: StudyImage) => {
    if (statusRef.current === 'signed') return;
    setMobileTab('report');
    editorRef.current?.insertKeyImageAtCursor(image);
  }, []);

  const handleInspectImageById = useCallback(
    (imageId: string) => {
      const idx = images.findIndex((img) => img.id === imageId);
      if (idx >= 0) setLightboxIndex(idx);
    },
    [images],
  );

  const handleRetryLoad = useCallback(() => {
    setIsLoading(true);
    setLoadError(null);
    setReloadToken((n) => n + 1);
  }, []);

  // Resolve next unread study once the current report is signed so radiologists can jump straight ahead
  const isReportSigned = report?.status === 'signed';
  const nextUnreadStudy =
    isReportSigned && nextUnreadState.forStudyId === studyId
      ? nextUnreadState.study
      : null;

  useEffect(() => {
    if (!isReportSigned) return;

    const controller = new AbortController();
    let active = true;

    fetchStudies({ status: 'unread', signal: controller.signal })
      .then((unreadList) => {
        if (!active) return;
        const candidate = unreadList.find((item) => item.id !== studyId);
        setNextUnreadState({
          forStudyId: studyId,
          study: candidate
            ? {
                id: candidate.id,
                description: candidate.description,
                accessionNumber: candidate.accessionNumber,
              }
            : null,
        });
      })
      .catch(() => {
        if (active) {
          setNextUnreadState({ forStudyId: studyId, study: null });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isReportSigned, studyId]);

  const handleOpenNextUnread = useCallback(() => {
    if (!nextUnreadStudy) return;
    router.push(`/studies/${nextUnreadStudy.id}`);
  }, [nextUnreadStudy, router]);

  const anyModalOpen =
    lightboxIndex !== null ||
    isKeyImagePickerOpen ||
    isSignDialogOpen ||
    showShortcutsModal;

  // Global keyboard-first reporting shortcuts (suspended while any modal is open)
  useEffect(() => {
    if (anyModalOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      const mod = event.ctrlKey || event.metaKey;

      if (mod && event.shiftKey && event.key.toLowerCase() === 'k') {
        if (statusRef.current !== 'signed') {
          event.preventDefault();
          setIsKeyImagePickerOpen(true);
        }
        return;
      }

      if (mod && event.shiftKey && event.key.toLowerCase() === 'v') {
        if (images.length > 0) {
          event.preventDefault();
          setLightboxIndex(0);
        }
        return;
      }

      if (mod && event.shiftKey && event.key.toLowerCase() === 'l') {
        event.preventDefault();
        setShowLateralityPopover((open) => !open);
        return;
      }

      if (mod && event.shiftKey && event.key === 'Enter') {
        if (statusRef.current !== 'signed' && !conflictRef.current) {
          event.preventDefault();
          setSignError(null);
          setIsSignDialogOpen(true);
        }
        return;
      }

      if (event.altKey && event.key === 'ArrowLeft') {
        event.preventDefault();
        void handleBackToWorklist();
        return;
      }

      if (event.altKey && event.key === 'ArrowRight') {
        if (statusRef.current === 'signed' && nextUnreadStudy) {
          event.preventDefault();
          router.push(`/studies/${nextUnreadStudy.id}`);
        }
        return;
      }

      if (isEditableKeyboardTarget(event.target)) {
        return;
      }

      if (!mod && !event.altKey && event.key === '?') {
        event.preventDefault();
        setShowShortcutsModal((open) => !open);
        return;
      }

      if (!mod && !event.altKey && event.key.toLowerCase() === 'v') {
        if (images.length > 0) {
          event.preventDefault();
          setLightboxIndex(0);
        }
        return;
      }

      if (!mod && !event.altKey && event.key.toLowerCase() === 'i') {
        event.preventDefault();
        setNarrowRibbonCollapsed((collapsed) => !collapsed);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [anyModalOpen, handleBackToWorklist, images.length, nextUnreadStudy, router]);

  const handleConfirmCheck = useCallback(
    (signature: string) => {
      if (statusRef.current === 'signed') return;
      setConfirmedState((prev) => {
        const current = prev.studyId === studyId ? prev.signatures : [];
        if (current.includes(signature)) return prev;
        const next = [...current, signature];
        writeConfirmedCheckSignatures(studyId, next);
        return { studyId, signatures: next };
      });
    },
    [studyId],
  );

  const handleUndoConfirmCheck = useCallback(
    (signature: string) => {
      if (statusRef.current === 'signed') return;
      setConfirmedState((prev) => {
        if (prev.studyId !== studyId) return prev;
        const next = prev.signatures.filter((s) => s !== signature);
        writeConfirmedCheckSignatures(studyId, next);
        return { studyId, signatures: next };
      });
    },
    [studyId],
  );

  const handleLocateCheck = useCallback((issue: ClinicalCheckIssue) => {
    setMobileTab('report');
    const shouldFocusCaption = issue.id.startsWith('blank-caption-');
    editorRef.current?.locateBlock(
      issue.blockIndex,
      shouldFocusCaption,
      issue.matchedTerm,
    );
  }, []);

  const placedImageIds = useMemo(
    () => (localContent ? extractKeyImageIds(localContent) : []),
    [localContent],
  );

  const allClinicalChecks = useMemo(() => {
    if (!study || !localContent) return [];
    return runClinicalChecks(
      {
        laterality: study.laterality,
        bodyPart: study.bodyPart,
        description: study.description,
        modality: study.modality,
        patientSex: study.patientSex,
        patientAge: study.patientAge,
      },
      localContent,
    );
  }, [localContent, study]);

  const confirmedSignatureSet = useMemo(
    () =>
      new Set(
        confirmedState.studyId === studyId ? confirmedState.signatures : [],
      ),
    [confirmedState, studyId],
  );

  const {
    activeVerify: activeVerifyChecks,
    activeNotes: activeNoteChecks,
    confirmed: confirmedChecks,
  } = useMemo(
    () => partitionClinicalChecks(allClinicalChecks, confirmedSignatureSet),
    [allClinicalChecks, confirmedSignatureSet],
  );

  return {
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
  };
}
