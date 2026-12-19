'use client';

import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Maximize2,
  Trash2,
} from 'lucide-react';
import { MAX_CAPTION_CHARS } from '@/lib/validation';
import { useKeyImageNodeView } from './useKeyImageNodeView';

export function KeyImageNodeView(props: NodeViewProps) {
  const {
    imageId,
    caption,
    imagesCount,
    imageIndex,
    image,
    isEditable,
    boundaries,
    handleMove,
    handleDelete,
    handleCaptionChange,
    handleCaptionKeyDown,
    handleInspect,
  } = useKeyImageNodeView(props);

  return (
    <NodeViewWrapper
      as="figure"
      data-key-image-block=""
      data-image-id={imageId}
      className="my-4 select-none"
    >
      <div className="key-image-frame overflow-hidden rounded border border-[var(--sheet-border)] bg-[var(--sheet-subtle)]">
        {/* Figure header bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sheet-border)] bg-[var(--sheet-card-bg)] px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {isEditable ? (
              <span
                data-drag-handle=""
                draggable="true"
                title="Drag to reposition key image"
                className="cursor-grab text-[var(--sheet-ink-muted)] hover:text-[var(--sheet-ink-primary)] active:cursor-grabbing"
              >
                <GripVertical className="h-4 w-4" aria-hidden="true" />
              </span>
            ) : null}
            <span className="font-mono text-[11px] font-medium text-[var(--sheet-ink-secondary)] tabular-nums">
              Key image {imageIndex >= 0 ? `${imageIndex + 1}/${imagesCount}` : ''}
            </span>
            {image ? (
              <span className="truncate text-xs text-[var(--sheet-ink-muted)]">
                {image.seriesLabel}
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1">
            {isEditable ? (
              <>
                <button
                  type="button"
                  onClick={() => handleMove('up')}
                  disabled={!boundaries.canMoveUp}
                  aria-label="Move key image up"
                  title="Move up (Alt+Up)"
                  className="rounded p-1.5 text-[var(--sheet-ink-secondary)] hover:bg-[var(--sheet-hover)] hover:text-[var(--sheet-ink-primary)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove('down')}
                  disabled={!boundaries.canMoveDown}
                  aria-label="Move key image down"
                  title="Move down (Alt+Down)"
                  className="rounded p-1.5 text-[var(--sheet-ink-secondary)] hover:bg-[var(--sheet-hover)] hover:text-[var(--sheet-ink-primary)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={handleInspect}
              aria-label="View enlarged key image"
              title="View larger"
              className="rounded p-1.5 text-[var(--sheet-ink-secondary)] hover:bg-[var(--sheet-hover)] hover:text-[var(--sheet-ink-primary)]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            {isEditable ? (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Remove key image from report"
                title="Remove from report"
                className="rounded p-1.5 text-[var(--sheet-ink-secondary)] hover:bg-[var(--signal-danger-bg)] hover:text-[var(--signal-danger)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Calibrated dark diagnostic frame */}
        <div className="flex items-center justify-center bg-[var(--surface-pacs)] p-3">
          {image ? (
            <button
              type="button"
              onClick={handleInspect}
              aria-label={`Inspect ${image.seriesLabel}`}
              className="block max-w-full cursor-zoom-in rounded focus-visible:outline-[var(--accent-focus)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.imageUrl}
                alt={caption || image.seriesLabel}
                width={image.width}
                height={image.height}
                className="h-64 w-64 max-w-full rounded object-contain"
              />
            </button>
          ) : (
            <div className="py-10 text-xs text-[var(--ink-on-pacs-muted)]">
              Image {imageId} unavailable
            </div>
          )}
        </div>

        {/* Inline clinical caption */}
        <figcaption className="border-t border-[var(--sheet-border)] bg-[var(--sheet-card-bg)] px-3 py-2">
          {isEditable ? (
            <label className="flex items-center gap-2">
              <span className="shrink-0 text-xs font-medium text-[var(--sheet-ink-secondary)]">
                Caption
              </span>
              <input
                type="text"
                value={caption}
                maxLength={MAX_CAPTION_CHARS}
                data-key-image-caption=""
                onChange={(event) => handleCaptionChange(event.target.value)}
                onKeyDown={handleCaptionKeyDown}
                onMouseDown={(event) => event.stopPropagation()}
                placeholder="Describe the finding shown in this image"
                className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-xs text-[var(--sheet-ink-primary)] placeholder:text-[var(--sheet-ink-muted)] hover:border-[var(--sheet-border)] focus:border-[var(--accent-focus)] focus:bg-[var(--surface-sheet)] focus:outline-none"
              />
            </label>
          ) : (
            <p className="text-xs text-[var(--sheet-ink-secondary)]">
              {caption || (
                <span className="italic text-[var(--sheet-ink-muted)]">
                  No caption
                </span>
              )}
            </p>
          )}
        </figcaption>
      </div>
    </NodeViewWrapper>
  );
}
