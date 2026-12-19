'use client';

import { useCallback, useMemo, useState } from 'react';
import { buildReportComparison } from '@/lib/report-diff';
import type { ReportDocument, ReportRecord } from '@/lib/types';
import { extractPlainText } from '@/lib/validation';
import {
  canOverwriteConflict,
  getConflictDetail,
  getConflictHeadline,
} from './conflictBanner.utils';

export interface UseConflictBannerOptions {
  localContent: ReportDocument;
  latestReport: ReportRecord;
  isResolving: boolean;
  onLoadLatest: () => void;
  onOverwriteWithDraft: () => void;
}

export function useConflictBanner({
  localContent,
  latestReport,
  isResolving,
  onLoadLatest,
  onOverwriteWithDraft,
}: UseConflictBannerOptions) {
  const [isComparing, setIsComparing] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);

  const comparison = useMemo(
    () =>
      isComparing
        ? buildReportComparison(localContent, latestReport.content)
        : null,
    [isComparing, latestReport.content, localContent],
  );

  const toggleCompare = useCallback(() => {
    setIsComparing((open) => !open);
  }, []);

  const handleCopyUnsavedText = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(extractPlainText(localContent));
      setCopiedDraft(true);
      window.setTimeout(() => setCopiedDraft(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  }, [localContent]);

  return {
    headline: getConflictHeadline(latestReport.status, latestReport.version),
    detail: getConflictDetail(latestReport.status),
    allowOverwrite: canOverwriteConflict(latestReport.status),
    isSignedConflict: latestReport.status === 'signed',
    isComparing,
    comparison,
    copiedDraft,
    isResolving,
    toggleCompare,
    handleLoadLatest: onLoadLatest,
    handleOverwriteWithDraft: onOverwriteWithDraft,
    handleCopyUnsavedText,
  };
}
