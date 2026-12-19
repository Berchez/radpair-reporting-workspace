'use client';

import {
  ChevronLeft,
  ChevronRight,
  Contrast,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
  ZoomIn,
} from 'lucide-react';
import type { StudyImage } from '@/lib/types';
import {
  useImageLightbox,
  type LightboxContrastPreset,
} from './useImageLightbox';

export interface ImageLightboxProps {
  images: StudyImage[];
  activeIndex: number | null;
  readOnly: boolean;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
  onInsertImage: (image: StudyImage) => void;
}

const CONTRAST_LABELS: Record<LightboxContrastPreset, string> = {
  default: 'W/L Default',
  high: 'W/L High',
  soft: 'W/L Soft',
};

export function ImageLightbox(props: ImageLightboxProps) {
  const {
    dialogRef,
    isOpen,
    currentImage,
    zoom,
    contrastPreset,
    inverted,
    hasAdjustments,
    imageFilter,
    handlePrevious,
    handleNext,
    handleInsertAndClose,
    handleCycleZoom,
    handleCycleContrast,
    handleToggleInvert,
    handleResetView,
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
      className="fixed inset-0 z-50 flex flex-col bg-[#070a10]/98 text-[var(--ink-on-pacs)] focus:outline-none"
      onClick={props.onClose}
    >
      {/* Top PACS viewer bar */}
      <div
        className="flex min-h-13 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-pacs)] bg-[var(--surface-pacs)] px-4 py-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="rounded bg-[var(--surface-film)] px-2 py-0.5 font-mono text-xs tabular-nums">
            {props.activeIndex + 1}/{props.images.length}
          </span>
          <h2 className="truncate font-display text-sm font-semibold text-[var(--ink-on-pacs)]">
            {currentImage.seriesLabel}
          </h2>
        </div>

        {/* Diagnostic viewer tools + primary insert */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleCycleZoom}
            data-lightbox-zoom={zoom}
            aria-label={`Zoom level ${zoom}x`}
            title="Cycle zoom (Z or +/-)"
            className={`inline-flex h-8 items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors ${
              zoom !== 1
                ? 'border-[#38bdf8] bg-[#132839] text-[#eef3fa]'
                : 'border-[var(--border-pacs)] bg-[var(--surface-film)] text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)]'
            }`}
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-mono text-[11px] tabular-nums">{zoom}×</span>
          </button>

          <button
            type="button"
            onClick={handleCycleContrast}
            data-lightbox-contrast={contrastPreset}
            aria-label={`Window level preset: ${CONTRAST_LABELS[contrastPreset]}`}
            title="Cycle Window/Level preset (W)"
            className={`hidden h-8 items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors sm:inline-flex ${
              contrastPreset !== 'default'
                ? 'border-[#38bdf8] bg-[#132839] text-[#eef3fa]'
                : 'border-[var(--border-pacs)] bg-[var(--surface-film)] text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{CONTRAST_LABELS[contrastPreset]}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleInvert}
            aria-pressed={inverted}
            aria-label={inverted ? 'Disable inverted grayscale' : 'Invert grayscale'}
            title="Invert grayscale (I)"
            data-lightbox-invert={inverted ? 'true' : 'false'}
            className={`inline-flex h-8 items-center gap-1.5 rounded border px-2.5 text-xs font-medium transition-colors ${
              inverted
                ? 'border-[#38bdf8] bg-[#132839] text-[#eef3fa]'
                : 'border-[var(--border-pacs)] bg-[var(--surface-film)] text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)]'
            }`}
          >
            <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Invert</span>
          </button>

          {hasAdjustments ? (
            <button
              type="button"
              onClick={handleResetView}
              aria-label="Reset image adjustments"
              title="Reset view (0)"
              className="inline-flex h-8 items-center gap-1 rounded border border-[var(--border-pacs)] bg-[var(--surface-film)] px-2 text-xs text-[var(--ink-on-pacs-muted)] hover:bg-[var(--surface-film-hover)] hover:text-[var(--ink-on-pacs)]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Reset</span>
            </button>
          ) : null}

          {!props.readOnly ? (
            <button
              type="button"
              onClick={handleInsertAndClose}
              className="ml-1 inline-flex h-8 items-center gap-1.5 rounded bg-[var(--accent-primary)] px-3 text-xs font-semibold text-white hover:bg-[var(--accent-primary-hover)]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Insert at cursor
            </button>
          ) : null}

          <button
            type="button"
            onClick={props.onClose}
            aria-label="Close image viewer"
            className="inline-flex h-8 w-8 items-center justify-center rounded border border-[var(--border-pacs)] bg-[var(--surface-film)] text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Diagnostic frame canvas */}
      <div
        className="relative flex flex-1 items-center justify-center overflow-auto p-4 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {props.images.length > 1 ? (
          <button
            type="button"
            onClick={handlePrevious}
            aria-label="Previous image"
            className="fixed top-1/2 left-3 z-10 -translate-y-1/2 rounded-full border border-[var(--border-pacs)] bg-[var(--surface-pacs)]/90 p-2 text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)] sm:left-6"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        ) : null}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentImage.imageUrl}
          alt={currentImage.seriesLabel}
          style={{
            transform: zoom !== 1 ? `scale(${zoom})` : undefined,
            filter: imageFilter,
          }}
          className="max-h-full max-w-full rounded border border-[var(--border-pacs)] bg-[#06090f] object-contain transition-transform duration-150"
        />

        {props.images.length > 1 ? (
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next image"
            className="fixed top-1/2 right-3 z-10 -translate-y-1/2 rounded-full border border-[var(--border-pacs)] bg-[var(--surface-pacs)]/90 p-2 text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)] sm:right-6"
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
        <p className="text-[var(--ink-on-pacs)]">
          {currentImage.defaultCaption}
        </p>
        <p className="shrink-0 text-[var(--ink-on-pacs-muted)]">
          <kbd className="font-mono text-[11px]">←</kbd>/
          <kbd className="font-mono text-[11px]">→</kbd> nav ·{' '}
          <kbd className="font-mono text-[11px]">Z</kbd> zoom ·{' '}
          <kbd className="font-mono text-[11px]">W</kbd> W/L ·{' '}
          <kbd className="font-mono text-[11px]">I</kbd> invert ·{' '}
          <kbd className="font-mono text-[11px]">0</kbd> reset ·{' '}
          {!props.readOnly ? (
            <>
              <kbd className="font-mono text-[11px]">Enter</kbd> insert ·{' '}
            </>
          ) : null}
          <kbd className="font-mono text-[11px]">Esc</kbd> close
        </p>
      </div>
    </div>
  );
}
