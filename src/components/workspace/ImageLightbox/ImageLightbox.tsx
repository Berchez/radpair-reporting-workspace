'use client';

import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import type { StudyImage } from '@/lib/types';
import { useImageLightbox } from './useImageLightbox';

export interface ImageLightboxProps {
  images: StudyImage[];
  activeIndex: number | null;
  readOnly: boolean;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
  onInsertImage: (image: StudyImage) => void;
}

export function ImageLightbox(props: ImageLightboxProps) {
  const {
    dialogRef,
    isOpen,
    currentImage,
    handlePrevious,
    handleNext,
    handleInsertAndClose,
  } = useImageLightbox(props);

  if (!isOpen || !currentImage || props.activeIndex === null) {
    return null;
  }

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={`Study image viewer: ${currentImage.seriesLabel}`}
      className="fixed inset-0 z-50 flex flex-col bg-[#0a0d12]/98 text-[var(--ink-on-pacs)] focus:outline-none"
      onClick={props.onClose}
    >
      {/* Top viewer bar */}
      <div
        className="flex h-13 shrink-0 items-center justify-between border-b border-[var(--border-pacs)] bg-[var(--surface-pacs)] px-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="rounded bg-[var(--surface-film)] px-2 py-0.5 font-mono text-xs tabular-nums">
            {props.activeIndex + 1}/{props.images.length}
          </span>
          <h2 className="truncate text-sm font-medium text-[var(--ink-on-pacs)]">
            {currentImage.seriesLabel}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {!props.readOnly ? (
            <button
              type="button"
              onClick={handleInsertAndClose}
              className="inline-flex items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Insert at cursor
            </button>
          ) : null}
          <button
            type="button"
            onClick={props.onClose}
            aria-label="Close image viewer"
            className="rounded border border-[var(--border-pacs)] bg-[var(--surface-film)] p-1.5 text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Diagnostic frame canvas */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-hidden p-4 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {props.images.length > 1 ? (
          <button
            type="button"
            onClick={handlePrevious}
            aria-label="Previous image"
            className="absolute left-3 z-10 rounded-full border border-[var(--border-pacs)] bg-[var(--surface-pacs)]/90 p-2 text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)] sm:left-6"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        ) : null}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentImage.imageUrl}
          alt={currentImage.seriesLabel}
          className="max-h-full max-w-full rounded border border-[var(--border-pacs)] bg-[#090c11] object-contain"
        />

        {props.images.length > 1 ? (
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next image"
            className="absolute right-3 z-10 rounded-full border border-[var(--border-pacs)] bg-[var(--surface-pacs)]/90 p-2 text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)] sm:right-6"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        ) : null}
      </div>

      {/* Caption & keyboard hint bar */}
      <div
        className="flex flex-col gap-1 border-t border-[var(--border-pacs)] bg-[var(--surface-pacs)] px-4 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-[var(--ink-on-pacs)]">{currentImage.defaultCaption}</p>
        <p className="shrink-0 text-[var(--ink-on-pacs-muted)]">
          <kbd className="font-mono text-[11px]">←</kbd> /{' '}
          <kbd className="font-mono text-[11px]">→</kbd> navigate,{' '}
          {!props.readOnly ? (
            <>
              <kbd className="font-mono text-[11px]">Enter</kbd> insert,{' '}
            </>
          ) : null}
          <kbd className="font-mono text-[11px]">Esc</kbd> close
        </p>
      </div>
    </div>
  );
}
