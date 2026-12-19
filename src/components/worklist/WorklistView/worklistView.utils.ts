import type { ReportStatus, StudyListItem } from '@/lib/types';

export type WorklistFilterStatus = 'all' | ReportStatus;

export interface StatusCounts {
  all: number;
  unread: number;
  draft: number;
  signed: number;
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
