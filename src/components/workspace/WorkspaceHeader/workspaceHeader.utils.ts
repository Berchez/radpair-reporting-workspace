import type { ReportStatus } from '@/lib/types';

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'failed';

export function formatTime24(isoString: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatSignedDateTime(isoString: string | null): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function getSaveStatusLabel(
  saveStatus: SaveStatus,
  reportStatus: ReportStatus,
  lastSavedAt: string | null,
): string {
  if (reportStatus === 'signed') {
    return 'Read-only record';
  }
  switch (saveStatus) {
    case 'saving':
      return 'Saving...';
    case 'unsaved':
      return 'Unsaved changes';
    case 'failed':
      return 'Failed to save';
    case 'saved': {
      const time = formatTime24(lastSavedAt);
      return time ? `Saved ${time}` : 'Saved';
    }
  }
}
