export {
  REPORT_SYNC_CHANNEL,
  type ReportSyncMessage,
} from '@/lib/report-sync';

export const AUTOSAVE_DEBOUNCE_MS = 700;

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
