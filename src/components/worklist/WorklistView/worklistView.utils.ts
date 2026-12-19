import type { ReportRecord, ReportStatus, StudyListItem } from '@/lib/types';

export type WorklistFilterStatus = 'all' | ReportStatus;
export type WorklistSortOption = 'priority' | 'updated' | 'accession';

export interface StatusCounts {
  all: number;
  unread: number;
  draft: number;
  signed: number;
}

export interface ParsedWorklistParams {
  status: WorklistFilterStatus;
  query: string;
  sort: WorklistSortOption;
}

const VALID_STATUS_SET = new Set<string>(['all', 'unread', 'draft', 'signed']);
const VALID_SORT_SET = new Set<string>(['priority', 'updated', 'accession']);

const STATUS_PRIORITY: Record<ReportStatus, number> = {
  unread: 0,
  draft: 1,
  signed: 2,
};

export function parseWorklistSearchParams(params: {
  get(name: string): string | null;
}): ParsedWorklistParams {
  const rawStatus = params.get('status') ?? 'all';
  const rawSort = params.get('sort') ?? 'priority';
  const rawQuery = params.get('q') ?? '';

  return {
    status: VALID_STATUS_SET.has(rawStatus)
      ? (rawStatus as WorklistFilterStatus)
      : 'all',
    query: rawQuery.slice(0, 100),
    sort: VALID_SORT_SET.has(rawSort)
      ? (rawSort as WorklistSortOption)
      : 'priority',
  };
}

export function buildWorklistQueryString(params: {
  status: WorklistFilterStatus;
  query: string;
  sort: WorklistSortOption;
}): string {
  const next = new URLSearchParams();
  if (params.status !== 'all') {
    next.set('status', params.status);
  }
  const trimmedQuery = params.query.trim().slice(0, 100);
  if (trimmedQuery) {
    next.set('q', trimmedQuery);
  }
  if (params.sort !== 'priority') {
    next.set('sort', params.sort);
  }
  return next.toString();
}

export function computeStatusCounts(studies: StudyListItem[]): StatusCounts {
  let unread = 0;
  let draft = 0;
  let signed = 0;

  for (const study of studies) {
    if (study.reportStatus === 'unread') unread += 1;
    else if (study.reportStatus === 'draft') draft += 1;
    else if (study.reportStatus === 'signed') signed += 1;
  }

  return {
    all: studies.length,
    unread,
    draft,
    signed,
  };
}

export function filterStudiesLocally(
  studies: StudyListItem[],
  status: WorklistFilterStatus,
  query: string,
): StudyListItem[] {
  const trimmed = query.trim().toLowerCase();

  return studies.filter((study) => {
    if (status !== 'all' && study.reportStatus !== status) {
      return false;
    }
    if (!trimmed) return true;
    const haystack = [
      study.accessionNumber,
      study.patientName,
      study.patientMrn,
      study.modality,
      study.bodyPart,
      study.description,
      study.clinicalIndication,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(trimmed);
  });
}

export function sortStudies(
  studies: StudyListItem[],
  sort: WorklistSortOption,
): StudyListItem[] {
  return [...studies].sort((a, b) => {
    if (sort === 'accession') {
      return a.accessionNumber.localeCompare(b.accessionNumber);
    }

    if (sort === 'priority') {
      const rankDiff =
        STATUS_PRIORITY[a.reportStatus] - STATUS_PRIORITY[b.reportStatus];
      if (rankDiff !== 0) return rankDiff;
    }

    const timeDiff =
      new Date(b.reportUpdatedAt).getTime() -
      new Date(a.reportUpdatedAt).getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.accessionNumber.localeCompare(b.accessionNumber);
  });
}

export function applyReportSyncToStudies(
  studies: StudyListItem[],
  studyId: string,
  report: ReportRecord,
): StudyListItem[] {
  let changed = false;
  const next = studies.map((study) => {
    if (study.id !== studyId) return study;
    if (report.version < study.reportVersion) return study;
    changed = true;
    return {
      ...study,
      reportStatus: report.status,
      reportVersion: report.version,
      reportUpdatedAt: report.updatedAt,
      reportSignedAt: report.signedAt,
    };
  });
  return changed ? next : studies;
}

export function formatShortTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatSyncTime(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatPatientMeta(study: StudyListItem): string {
  return `${study.patientAge}${study.patientSex}  ${study.patientMrn}`;
}

export function getStatusLabel(status: ReportStatus): string {
  switch (status) {
    case 'unread':
      return 'Unread';
    case 'draft':
      return 'Draft';
    case 'signed':
      return 'Signed';
  }
}

export function getNextSelectedIndex(
  currentIndex: number,
  delta: number,
  total: number,
): number {
  if (total <= 0) return -1;
  if (currentIndex < 0) return delta >= 0 ? 0 : total - 1;
  return Math.max(0, Math.min(total - 1, currentIndex + delta));
}
