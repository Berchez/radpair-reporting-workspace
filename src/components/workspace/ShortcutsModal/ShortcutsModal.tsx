'use client';

import { X } from 'lucide-react';
import { useShortcutsModal } from './useShortcutsModal';

export interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<[string, string]> = [
  ['Insert key image at cursor', 'Ctrl/Cmd + Shift + K'],
  ['Inspect study images (Lightbox)', 'Ctrl/Cmd + Shift + V'],
  ['Lightbox tools (Zoom / W-L / Invert / Reset)', 'Z / W / I / 0'],
  ['Toggle clinical verification checks', 'Ctrl/Cmd + Shift + L'],
  ['Move selected key image up / down', 'Alt + ↑ / Alt + ↓'],
  ['Sign report (opens confirmation)', 'Ctrl/Cmd + Shift + Enter'],
  ['Open next unread study (after signing)', 'Alt + →'],
  ['Toggle narrow image strip', 'I (outside text input)'],
  ['Format bold / italic / underline', 'Ctrl/Cmd + B / I / U'],
  ['Undo / Redo', 'Ctrl/Cmd + Z / Ctrl/Cmd + Shift + Z'],
  ['Return to worklist', 'Alt + ←'],
  ['Leave editor focus (for ? / I / V)', 'Esc'],
  ['Show or hide this guide', '?'],
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  const { dialogRef } = useShortcutsModal({ isOpen, onClose });

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Editor keyboard shortcuts"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 py-6 sm:p-6"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[calc(100dvh-3rem)] w-full max-w-md flex-col overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] p-5 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <h2 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
            Reporting shortcuts
          </h2>
          <button
            type="button"
            data-autofocus=""
            onClick={onClose}
            aria-label="Close shortcuts"
            className="rounded p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-3 min-h-0 flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto pr-1 text-xs">
          {SHORTCUTS.map(([label, keys]) => (
            <div key={label} className="flex items-center justify-between gap-4 py-2">
              <dt className="text-[var(--ink-secondary)]">{label}</dt>
              <dd className="shrink-0 font-mono text-[11px] text-[var(--ink-primary)]">
                {keys}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
