'use client';

import { useCallback, type KeyboardEvent } from 'react';
import {
  NodeViewWrapper,
  useEditorState,
  type NodeViewProps,
} from '@tiptap/react';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Maximize2,
  Trash2,
} from 'lucide-react';
import { MAX_CAPTION_CHARS } from '@/lib/validation';
import { useKeyImageContext } from './KeyImageContext';
import {
  getKeyImageBoundaryState,
  moveKeyImageBlock,
} from './keyImageNode.utils';

export function KeyImageNodeView({
  node,
  editor,
  getPos,
  updateAttributes,
  deleteNode,
}: NodeViewProps) {
  const imageId = String(node.attrs.imageId ?? '');
  const caption = String(node.attrs.caption ?? '');
  const { images, readOnly, onInspectImage } = useKeyImageContext();
  const imageIndex = images.findIndex((img) => img.id === imageId);
  const image = imageIndex >= 0 ? images[imageIndex] : undefined;
  const isEditable = !readOnly && editor.isEditable;

  // Recompute move boundaries reactively whenever surrounding document blocks change
  const boundaries = useEditorState({
    editor,
    selector: ({ editor: currentEditor }) => {
      const pos = typeof getPos === 'function' ? getPos() : undefined;
      if (typeof pos !== 'number') {
        return { canMoveUp: false, canMoveDown: false };
      }
      return getKeyImageBoundaryState(currentEditor, pos);
    },
  });

  const handleMove = useCallback(
    (direction: 'up' | 'down') => {
      if (!isEditable) return;
      const currentPos = typeof getPos === 'function' ? getPos() : undefined;
      if (typeof currentPos !== 'number') return;
      moveKeyImageBlock(editor, currentPos, direction);
    },
    [editor, getPos, isEditable],
  );

  const handleDelete = useCallback(() => {
    if (!isEditable) return;
    deleteNode();
  }, [deleteNode, isEditable]);

  const handleCaptionChange = useCallback(
    (value: string) => {
      if (!isEditable) return;
      updateAttributes({ caption: value });
    },
    [isEditable, updateAttributes],
  );

  const handleCaptionKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      event.stopPropagation();
      if (event.key === 'Escape' || event.key === 'Enter') {
        event.preventDefault();
        event.currentTarget.blur();
        editor.commands.focus();
      }
    },
    [editor],
  );

  return (
    <NodeViewWrapper
      as="figure"
      data-key-image-block=""
      data-image-id={imageId}
      className="my-4 select-none"
    >
      <div className="key-image-frame overflow-hidden rounded border border-[var(--border-subtle)] bg-[var(--surface-subtle)]">
        {/* Figure header bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-white px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {isEditable ? (
              <span
                data-drag-handle=""
                draggable="true"
                title="Drag to reposition key image"
                className="cursor-grab text-[var(--ink-muted)] hover:text-[var(--ink-primary)] active:cursor-grabbing"
              >
                <GripVertical className="h-4 w-4" aria-hidden="true" />
              </span>
            ) : null}
            <span className="font-mono text-[11px] font-medium text-[var(--ink-secondary)] tabular-nums">
              Key image {imageIndex >= 0 ? `${imageIndex + 1}/${images.length}` : ''}
            </span>
            {image ? (
              <span className="truncate text-xs text-[var(--ink-muted)]">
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
                  className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--surface-canvas)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove('down')}
                  disabled={!boundaries.canMoveDown}
                  aria-label="Move key image down"
                  title="Move down (Alt+Down)"
                  className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--surface-canvas)] hover:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={() => onInspectImage(imageId)}
              aria-label="View enlarged key image"
              title="View larger"
              className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--surface-canvas)] hover:text-[var(--ink-primary)]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            {isEditable ? (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Remove key image from report"
                title="Remove from report"
                className="rounded p-1 text-[var(--ink-secondary)] hover:bg-[var(--signal-danger-bg)] hover:text-[var(--signal-danger)]"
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
              onClick={() => onInspectImage(imageId)}
              aria-label={`Inspect ${image.seriesLabel}`}
              className="block max-w-full cursor-zoom-in rounded focus-visible:outline-[var(--accent-primary)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.imageUrl}
                alt={caption || image.seriesLabel}
                className="max-h-64 w-auto rounded object-contain"
              />
            </button>
          ) : (
            <div className="py-10 text-xs text-[var(--ink-on-pacs-muted)]">
              Image {imageId} unavailable
            </div>
          )}
        </div>

        {/* Inline clinical caption */}
        <figcaption className="border-t border-[var(--border-subtle)] bg-white px-3 py-2">
          {isEditable ? (
            <label className="flex items-center gap-2">
              <span className="shrink-0 text-xs font-medium text-[var(--ink-secondary)]">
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
                className="w-full rounded border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] hover:border-[var(--border-subtle)] focus:border-[var(--accent-primary)] focus:bg-white focus:outline-none"
              />
            </label>
          ) : (
            <p className="text-xs text-[var(--ink-secondary)]">
              {caption || (
                <span className="italic text-[var(--ink-muted)]">No caption</span>
              )}
            </p>
          )}
        </figcaption>
      </div>
    </NodeViewWrapper>
  );
}
