'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ApiClientError,
  fetchHealthStatus,
  fetchStudies,
} from '@/lib/api-client';
import {
  REPORT_SYNC_CHANNEL,
  type ReportSyncMessage,
} from '@/lib/report-sync';
import type { StudyListItem } from '@/lib/types';
import { useModalFocusTrap } from '@/lib/use-modal-focus';
import {
  applyReportSyncToStudies,
  buildWorklistQueryString,
  computeStatusCounts,
  filterStudiesLocally,
  getNextSelectedIndex,
  parseWorklistSearchParams,
  sortStudies,
  type WorklistFilterStatus,
  type WorklistSortOption,
} from './worklistView.utils';

const SEARCH_URL_SYNC_MS = 250;

export type WorklistHealthStatus = 'checking' | 'connected' | 'offline';

export function useWorklistView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const shortcutsDialogRef = useRef<HTMLDivElement>(null);
  const searchUrlTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const parsedParams = useMemo(
    () => parseWorklistSearchParams(searchParams),
    [searchParams],
  );

  const [allStudies, setAllStudies] = useState<StudyListItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<WorklistFilterStatus>(
    parsedParams.status,
  );
  const [searchQuery, setSearchQuery] = useState<string>(parsedParams.query);
  const [sortBy, setSortBy] = useState<WorklistSortOption>(parsedParams.sort);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [healthStatus, setHealthStatus] =
    useState<WorklistHealthStatus>('checking');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const latestParamsRef = useRef({
    status: parsedParams.status,
    query: parsedParams.query,
    sort: parsedParams.sort,
  });

  useEffect(() => {
    latestParamsRef.current = {
      status: statusFilter,
      query: searchQuery,
      sort: sortBy,
    };
  }, [searchQuery, sortBy, statusFilter]);

  useModalFocusTrap(showShortcuts, shortcutsDialogRef);

  const replaceUrlParams = useCallback(
    (next: {
      status: WorklistFilterStatus;
      query: string;
      sort: WorklistSortOption;
    }) => {
      const qs = buildWorklistQueryString(next);
      router.replace(qs ? `/?${qs}` : '/', { scroll: false });
    },
    [router],
  );

  const clearSearchUrlTimer = useCallback(() => {
    if (searchUrlTimerRef.current !== null) {
      clearTimeout(searchUrlTimerRef.current);
      searchUrlTimerRef.current = null;
    }
  }, []);

  // Sync local filter state when the user navigates with browser Back/Forward
  useEffect(() => {
    function handlePopState() {
      const next = parseWorklistSearchParams(
        new URLSearchParams(window.location.search),
      );
      setStatusFilter(next.status);
      setSearchQuery(next.query);
      setSortBy(next.sort);
      setSelectedIndex(0);
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Load worklist studies and verify database health
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchStudies({ signal: controller.signal })
      .then((items) => {
        if (!active) return;
        setAllStudies(items);
        setLastSyncedAt(new Date());
        setErrorMessage(null);
        setHealthStatus('connected');
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setHealthStatus('offline');
        setErrorMessage(
          error instanceof ApiClientError
            ? error.message
            : 'Unable to load worklist. Please try again.',
        );
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      });

    fetchHealthStatus(controller.signal)
      .then((res) => {
        if (!active) return;
        setHealthStatus(
          res.status === 'ok' && res.database === 'connected'
            ? 'connected'
            : 'offline',
        );
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setHealthStatus('offline');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadToken]);

  // Live cross-tab sync: update worklist badges & counters when another tab saves/signs a study
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;

    const channel = new BroadcastChannel(REPORT_SYNC_CHANNEL);
    channel.onmessage = (event: MessageEvent<ReportSyncMessage>) => {
      const msg = event.data;
      if (!msg || msg.type !== 'report-updated') return;
      setAllStudies((prev) =>
        applyReportSyncToStudies(prev, msg.studyId, msg.report),
      );
      setLastSyncedAt(new Date());
    };

    return () => {
      channel.close();
    };
  }, []);

  useEffect(() => clearSearchUrlTimer, [clearSearchUrlTimer]);

  const counts = useMemo(() => computeStatusCounts(allStudies), [allStudies]);

  const filteredStudies = useMemo(() => {
    const filtered = filterStudiesLocally(allStudies, statusFilter, searchQuery);
    return sortStudies(filtered, sortBy);
  }, [allStudies, searchQuery, sortBy, statusFilter]);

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
    clearSearchUrlTimer();
    setStatusFilter('all');
    setSearchQuery('');
    setSortBy('priority');
    setSelectedIndex(0);
    replaceUrlParams({ status: 'all', query: '', sort: 'priority' });
  }, [clearSearchUrlTimer, replaceUrlParams]);

  const handleStatusChange = useCallback(
    (next: WorklistFilterStatus) => {
      clearSearchUrlTimer();
      setStatusFilter(next);
      setSelectedIndex(0);
      replaceUrlParams({
        status: next,
        query: latestParamsRef.current.query,
        sort: latestParamsRef.current.sort,
      });
    },
    [clearSearchUrlTimer, replaceUrlParams],
  );

  const handleSortChange = useCallback(
    (next: WorklistSortOption) => {
      clearSearchUrlTimer();
      setSortBy(next);
      setSelectedIndex(0);
      replaceUrlParams({
        status: latestParamsRef.current.status,
        query: latestParamsRef.current.query,
        sort: next,
      });
    },
    [clearSearchUrlTimer, replaceUrlParams],
  );

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchQuery(value);
      setSelectedIndex(0);
      clearSearchUrlTimer();
      if (!value.trim()) {
        replaceUrlParams({
          status: latestParamsRef.current.status,
          query: '',
          sort: latestParamsRef.current.sort,
        });
        return;
      }
      searchUrlTimerRef.current = setTimeout(() => {
        replaceUrlParams({
          status: latestParamsRef.current.status,
          query: value,
          sort: latestParamsRef.current.sort,
        });
      }, SEARCH_URL_SYNC_MS);
    },
    [clearSearchUrlTimer, replaceUrlParams],
  );

  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    setErrorMessage(null);
    setReloadToken((n) => n + 1);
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
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      if (event.key === 'Escape') {
        if (showShortcuts) {
          event.preventDefault();
          setShowShortcuts(false);
          return;
        }
        if (document.activeElement === searchInputRef.current) {
          if (searchQuery) {
            handleSearchChange('');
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
        if (target?.closest('button, a, [role="tab"], select')) {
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
    handleSearchChange,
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
  };
}
