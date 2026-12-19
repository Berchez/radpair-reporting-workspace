export {
  REPORT_SYNC_CHANNEL,
  type ReportSyncMessage,
} from '@/lib/report-sync';

export const AUTOSAVE_DEBOUNCE_MS = 700;
export const CONFIRMED_CHECKS_STORAGE_KEY = 'radpair-confirmed-checks-v1';

export function readConfirmedCheckSignatures(studyId: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CONFIRMED_CHECKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return [];
    }
    const entries = (parsed as Record<string, unknown>)[studyId];
    if (!Array.isArray(entries)) return [];
    return entries
      .filter((item): item is string => typeof item === 'string' && item.length > 0)
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function writeConfirmedCheckSignatures(
  studyId: string,
  signatures: string[],
): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(CONFIRMED_CHECKS_STORAGE_KEY);
    const parsed: Record<string, string[]> =
      raw && typeof JSON.parse(raw) === 'object' && !Array.isArray(JSON.parse(raw))
        ? (JSON.parse(raw) as Record<string, string[]>)
        : {};
    if (signatures.length === 0) {
      delete parsed[studyId];
    } else {
      parsed[studyId] = signatures.slice(0, 50);
    }
    window.localStorage.setItem(
      CONFIRMED_CHECKS_STORAGE_KEY,
      JSON.stringify(parsed),
    );
  } catch {
    // Storage quota or private browsing mode — safely ignore
  }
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
