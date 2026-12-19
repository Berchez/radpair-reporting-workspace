'use client';

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { EditorContent } from '@tiptap/react';
import {
  Bold,
  Heading2,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Underline,
  Undo2,
} from 'lucide-react';
import type { ReportDocument, StudyImage } from '@/lib/types';
import { KeyImageContext } from '@/components/editor/KeyImageNode';
import { useReportEditor } from './useReportEditor';

export interface ReportEditorHandle {
  insertKeyImageAtCursor: (image: StudyImage) => void;
  focusEditor: () => void;
  locateBlock: (blockIndex: number, focusCaption?: boolean) => void;
}

export interface ReportEditorProps {
  initialContent: ReportDocument;
  syncKey: number;
  images: StudyImage[];
  readOnly: boolean;
  onChange: (doc: ReportDocument) => void;
  onInspectImageById: (imageId: string) => void;
  onOpenKeyImagePicker: () => void;
}

function ToolbarButton({
  active,
  disabled,
  label,
  onClick,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded px-2 text-xs font-medium transition-colors sm:h-7 sm:min-w-7 ${
        active
          ? 'bg-[var(--ink-primary)] text-white'
          : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-canvas)] hover:text-[var(--ink-primary)]'
      } disabled:cursor-not-allowed disabled:opacity-35`}
    >
      {children}
    </button>
  );
}

export const ReportEditor = forwardRef<ReportEditorHandle, ReportEditorProps>(
  function ReportEditor(
    {
      initialContent,
      syncKey,
      images,
      readOnly,
      onChange,
      onInspectImageById,
      onOpenKeyImagePicker,
    },
    ref,
  ) {
    const {
      editor,
      toolbarState,
      isDragOver,
      insertKeyImageAtCursor,
      handleDragOver,
      handleDragLeave,
      handleDrop,
    } = useReportEditor({
      initialContent,
      syncKey,
      images,
      readOnly,
      onChange,
    });

    const keyImageContextValue = useMemo(
      () => ({
        images,
        readOnly,
        onInspectImage: onInspectImageById,
      }),
      [images, onInspectImageById, readOnly],
    );

    const locateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const locatedElRef = useRef<HTMLElement | null>(null);

    useEffect(() => {
      return () => {
        if (locateTimerRef.current !== null) {
          clearTimeout(locateTimerRef.current);
        }
        if (locatedElRef.current) {
          locatedElRef.current.classList.remove('clinical-locate-highlight');
          locatedElRef.current.removeAttribute('data-locate-highlighted');
          locatedElRef.current = null;
        }
      };
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        insertKeyImageAtCursor,
        focusEditor: () => {
          editor?.commands.focus();
        },
        locateBlock: (blockIndex: number, focusCaption = false) => {
          if (!editor) return;
          const root = editor.view.dom;
          const target = root.children[blockIndex] as HTMLElement | undefined;
          if (!target) return;

          if (locateTimerRef.current !== null) {
            clearTimeout(locateTimerRef.current);
            locateTimerRef.current = null;
          }
          if (locatedElRef.current) {
            locatedElRef.current.classList.remove('clinical-locate-highlight');
            locatedElRef.current.removeAttribute('data-locate-highlighted');
          }

          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.classList.add('clinical-locate-highlight');
          target.setAttribute('data-locate-highlighted', 'true');
          locatedElRef.current = target;

          if (focusCaption) {
            const captionInput = target.querySelector<HTMLInputElement>(
              '[data-key-image-caption]',
            );
            captionInput?.focus({ preventScroll: true });
          }

          locateTimerRef.current = setTimeout(() => {
            target.classList.remove('clinical-locate-highlight');
            target.removeAttribute('data-locate-highlighted');
            if (locatedElRef.current === target) {
              locatedElRef.current = null;
            }
            locateTimerRef.current = null;
          }, 1800);
        },
      }),
      [editor, insertKeyImageAtCursor],
    );

    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Sticky clinical formatting bar — completely hidden when signed/read-only */}
        {!readOnly ? (
          <div
            role="toolbar"
            aria-label="Report formatting"
            className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-white px-4 py-2 sm:px-6"
          >
            <div className="flex flex-wrap items-center gap-0.5">
              <ToolbarButton
                label="Bold (Ctrl+B)"
                active={toolbarState.isBold}
                disabled={!editor}
                onClick={() => editor?.chain().focus().toggleBold().run()}
              >
                <Bold className="h-3.5 w-3.5" />
              </ToolbarButton>
              <ToolbarButton
                label="Italic (Ctrl+I)"
                active={toolbarState.isItalic}
                disabled={!editor}
                onClick={() => editor?.chain().focus().toggleItalic().run()}
              >
                <Italic className="h-3.5 w-3.5" />
              </ToolbarButton>
              <ToolbarButton
                label="Underline (Ctrl+U)"
                active={toolbarState.isUnderline}
                disabled={!editor}
                onClick={() => editor?.chain().focus().toggleUnderline().run()}
              >
                <Underline className="h-3.5 w-3.5" />
              </ToolbarButton>

              <span
                aria-hidden="true"
                className="mx-1.5 h-4 w-px bg-[var(--border-subtle)]"
              />

              <ToolbarButton
                label="Section heading"
                active={toolbarState.isHeading2}
                disabled={!editor}
                onClick={() =>
                  editor?.chain().focus().toggleHeading({ level: 2 }).run()
                }
              >
                <Heading2 className="h-3.5 w-3.5" />
              </ToolbarButton>
              <ToolbarButton
                label="Bullet list"
                active={toolbarState.isBulletList}
                disabled={!editor}
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
              >
                <List className="h-3.5 w-3.5" />
              </ToolbarButton>
              <ToolbarButton
                label="Numbered list"
                active={toolbarState.isOrderedList}
                disabled={!editor}
                onClick={() =>
                  editor?.chain().focus().toggleOrderedList().run()
                }
              >
                <ListOrdered className="h-3.5 w-3.5" />
              </ToolbarButton>

              <span
                aria-hidden="true"
                className="mx-1.5 h-4 w-px bg-[var(--border-subtle)]"
              />

              <ToolbarButton
                label="Undo (Ctrl+Z)"
                disabled={!toolbarState.canUndo}
                onClick={() => editor?.chain().focus().undo().run()}
              >
                <Undo2 className="h-3.5 w-3.5" />
              </ToolbarButton>
              <ToolbarButton
                label="Redo (Ctrl+Shift+Z)"
                disabled={!toolbarState.canRedo}
                onClick={() => editor?.chain().focus().redo().run()}
              >
                <Redo2 className="h-3.5 w-3.5" />
              </ToolbarButton>
            </div>

            <button
              type="button"
              onClick={onOpenKeyImagePicker}
              className="inline-flex items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-surface)] hover:text-[var(--accent-primary)]"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Insert key image</span>
              <kbd className="hidden font-mono text-[10px] text-[var(--ink-muted)] sm:inline">
                Ctrl+Shift+K
              </kbd>
            </button>
          </div>
        ) : null}

        {/* Centered clinical report sheet on quiet studio canvas */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className="flex-1 overflow-y-auto bg-[var(--surface-canvas)] px-4 py-6 sm:px-8 sm:py-8"
        >
          <div
            className={`mx-auto w-full max-w-[760px] rounded-md border bg-[var(--surface-sheet)] px-6 py-7 transition-colors sm:px-10 sm:py-9 ${
              isDragOver
                ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/20'
                : 'border-[var(--border-subtle)]'
            }`}
          >
            {isDragOver ? (
              <div className="mb-4 rounded border border-dashed border-[var(--accent-primary)] bg-[var(--accent-surface)] px-3 py-2 text-xs font-medium text-[var(--accent-primary)]">
                Drop image to place it as an inline key image in the report
              </div>
            ) : null}

            <KeyImageContext.Provider value={keyImageContextValue}>
              <EditorContent editor={editor} />
            </KeyImageContext.Provider>
          </div>
        </div>
      </div>
    );
  },
);
