'use client';

import { X } from 'lucide-react';
import type { StudyImage } from '@/lib/types';
import { useKeyImagePickerModal } from './useKeyImagePickerModal';

export interface KeyImagePickerModalProps {
  isOpen: boolean;
  images: StudyImage[];
  onSelect: (image: StudyImage) => void;
  onClose: () => void;
}

export function KeyImagePickerModal({
  isOpen,
  images,
  onSelect,
  onClose,
}: KeyImagePickerModalProps) {
  const { dialogRef, activeIndex, setSelectedIndex } = useKeyImagePickerModal({
    isOpen,
    images,
    onSelect,
    onClose,
  });

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Insert key image at cursor"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 py-6 sm:p-6"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="flex max-h-[calc(100dvh-3rem)] w-full max-w-lg flex-col overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--surface-panel)] focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-[var(--ink-primary)]">
              Insert key image at cursor
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
              Press <kbd className="font-mono text-[11px]">1–{images.length}</kbd>{' '}
              or <kbd className="font-mono text-[11px]">Enter</kbd> to place
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close key image picker"
            className="rounded p-1.5 text-[var(--ink-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ul className="min-h-0 flex-1 divide-y divide-[var(--border-subtle)] overflow-y-auto pb-2">
          {images.map((image, index) => {
            const isSelected = index === activeIndex;
            return (
              <li key={image.id}>
                <button
                  type="button"
                  data-autofocus={index === 0 ? '' : undefined}
                  onMouseEnter={() => setSelectedIndex(index)}
                  onClick={() => {
                    onSelect(image);
                    onClose();
                  }}
                  className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-[var(--accent-surface)]'
                      : 'hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded bg-[var(--surface-pacs)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image.imageUrl}
                      alt={image.seriesLabel}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-[var(--ink-primary)]">
                      {image.seriesLabel}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[var(--ink-secondary)]">
                      {image.defaultCaption}
                    </p>
                  </div>
                  <kbd className="rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)] tabular-nums">
                    {index + 1}
                  </kbd>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
