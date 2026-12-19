import type { ReportRecord } from '@/lib/types';

export const REPORT_SYNC_CHANNEL = 'radpair-report-sync';
export const AUTOSAVE_DEBOUNCE_MS = 700;

export interface ReportSyncMessage {
  type: 'report-updated';
  studyId: string;
  senderId: string;
  report: ReportRecord;
}

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (typeof HTMLElement === 'undefined' || !(target instanceof HTMLElement)) {
    return false;
  }
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target.isContentEditable ||
    Boolean(target.closest('.ProseMirror'))
  );
}
