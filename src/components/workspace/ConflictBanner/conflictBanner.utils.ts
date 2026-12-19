import type { ReportStatus } from '@/lib/types';

export function getConflictHeadline(
  latestStatus: ReportStatus,
  latestVersion: number,
): string {
  if (latestStatus === 'signed') {
    return `This report was signed in another tab (version ${latestVersion}).`;
  }
  return `This report was updated in another tab (version ${latestVersion}).`;
}

export function getConflictDetail(latestStatus: ReportStatus): string {
  if (latestStatus === 'signed') {
    return 'Signed reports are read-only and cannot be overwritten. Your unsaved edits remain visible below so you can copy them before switching to the signed record.';
  }
  return 'Autosave is paused so neither tab silently overwrites the other. Compare the versions or choose how to proceed.';
}

export function canOverwriteConflict(latestStatus: ReportStatus): boolean {
  return latestStatus !== 'signed';
}
