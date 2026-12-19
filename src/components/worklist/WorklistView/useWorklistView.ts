'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ApiClientError, fetchStudies } from '@/lib/api-client';
import type { StudyListItem } from '@/lib/types';
import { useModalFocusTrap } from '@/lib/use-modal-focus';
import {
  computeStatusCounts,
  filterStudiesLocally,
  getNextSelectedIndex,
  type WorklistFilterStatus,
} from './worklistView.utils';

export function useWorklistView() {
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const shortcutsDialogRef = useRef<HTMLDivElement>(null);

  const [allStudies, setAllStudies] = useState<StudyListItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<WorklistFilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useModalFocusTrap(showShortcuts, shortcutsDialogRef);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchStudies({ signal: controller.signal })
      .then((items) => {
        if (!active) return;
        setAllStudies(items);
        setErrorMessage(null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setErrorMessage(
          error instanceof ApiClientError
            ? error.message
            : 'Unable to load worklist. Please try again.',
        );
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadToken]);

  const counts = useMemo(() => computeStatusCounts(allStudies), [allStudies]);

  const filteredStudies = useMemo(
    () => filterStudiesLocally(allStudies, statusFilter, searchQuery),
    [allStudies, statusFilter, searchQuery],
  );

  const activeIndex =
    filteredStudies.length === 0
      ? -1
      : Math.min(Math.max(selectedIndex, 0), filteredStudies.length - 1);

  const openStudy = useCallback(
    (studyId: string) => {
      router.push(`/studies/${encodeURIComponent(studyId)}`);
    },
    [router],
  );

  const resetFilters = useCallback(() => {
    setStatusFilter('all');
    setSearchQuery('');
    setSelectedIndex(0);
  }, []);

  const handleStatusChange = useCallback((next: WorklistFilterStatus) => {
    setStatusFilter(next);
    setSelectedIndex(0);
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value);
    setSelectedIndex(0);
  }, []);

  const handleRetry = useCallback(() => {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadToken((n) => n + 1);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;

      if (event.key === 'Escape') {
        if (showShortcuts) {
          event.preventDefault();
          setShowShortcuts(false);
          return;
        }
        if (document.activeElement === searchInputRef.current) {
          if (searchQuery) {
            setSearchQuery('');
          } else {
            searchInputRef.current?.blur();
          }
        }
        return;
      }

      if (showShortcuts) {
        if (event.key === '?') {
          event.preventDefault();
          setShowShortcuts(false);
        }
        return;
      }

      if (isTyping) {
        if (event.key === 'ArrowDown' && filteredStudies.length > 0) {
          event.preventDefault();
          searchInputRef.current?.blur();
          setSelectedIndex(0);
        }
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (event.key === '/') {
        event.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (event.key === '?') {
        event.preventDefault();
        setShowShortcuts((open) => !open);
        return;
      }

      if (event.key === 'ArrowDown' || event.key === 'j') {
        event.preventDefault();
        setSelectedIndex((prev) =>
          getNextSelectedIndex(prev, 1, filteredStudies.length),
        );
        return;
      }

      if (event.key === 'ArrowUp' || event.key === 'k') {
        event.preventDefault();
        setSelectedIndex((prev) =>
          getNextSelectedIndex(prev, -1, filteredStudies.length),
        );
        return;
      }

      if (event.key === 'Enter' && activeIndex >= 0) {
        if (target?.closest('button, a, [role="tab"]')) {
          return;
        }
        const chosen = filteredStudies[activeIndex];
        if (chosen) {
          event.preventDefault();
          openStudy(chosen.id);
        }
        return;
      }

      if (event.key === '1') handleStatusChange('all');
      else if (event.key === '2') handleStatusChange('unread');
      else if (event.key === '3') handleStatusChange('draft');
      else if (event.key === '4') handleStatusChange('signed');
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeIndex,
    filteredStudies,
    handleStatusChange,
    openStudy,
    searchQuery,
    showShortcuts,
  ]);

  return {
    searchInputRef,
    shortcutsDialogRef,
    counts,
    filteredStudies,
    statusFilter,
    searchQuery,
    activeIndex,
    isLoading,
    errorMessage,
    showShortcuts,
    setSelectedIndex,
    setShowShortcuts,
    handleStatusChange,
    handleSearchChange,
    openStudy,
    resetFilters,
    handleRetry,
  };
}
