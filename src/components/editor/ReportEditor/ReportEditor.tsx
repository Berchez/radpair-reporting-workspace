'use client';

import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import { TextSelection } from '@tiptap/pm/state';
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
import type {
  ReportDocument,
  ReportStatus,
  StudyDetail,
  StudyImage,
} from '@/lib/types';
import { KeyImageContext } from '@/components/editor/KeyImageNode';
import { formatSignedDateTime } from '@/components/workspace/WorkspaceHeader';
import { LOCATE_HIGHLIGHT_KEY, useReportEditor } from './useReportEditor';

export interface ReportEditorHandle {
  insertKeyImageAtCursor: (image: StudyImage) => void;
  focusEditor: () => void;
  locateBlock: (
    blockIndex: number,
    focusCaption?: boolean,
    matchedTerm?: string,
  ) => void;
}

export interface ReportEditorProps {
  study: StudyDetail;
  reportStatus: ReportStatus;
  signedAt: string | null;
  initialContent: ReportDocument;
  syncKey: number;
  images: StudyImage[];
  readOnly: boolean;
  onChange: (doc: ReportDocument) => void;
  onInspectImageById: (imageId: string) => void;
  onOpenKeyImagePicker: () => void;
}

function formatStudyDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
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
          ? 'bg-[var(--accent-primary)] text-white'
          : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink-primary)]'
      } disabled:cursor-not-allowed disabled:opacity-35`}
    >
      {children}
    </button>
  );
}

export const ReportEditor = forwardRef<ReportEditorHandle, ReportEditorProps>(
  function ReportEditor(
    {
      study,
      reportStatus,
      signedAt,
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

    useEffect(() => {
      return () => {
        if (locateTimerRef.current !== null) {
          clearTimeout(locateTimerRef.current);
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
        locateBlock: (
          blockIndex: number,
          focusCaption = false,
          matchedTerm?: string,
        ) => {
          if (!editor || editor.isDestroyed) return;
          if (blockIndex < 0 || blockIndex >= editor.state.doc.childCount) {
            return;
          }

          if (locateTimerRef.current !== null) {
            clearTimeout(locateTimerRef.current);
            locateTimerRef.current = null;
          }

          let blockStart = 0;
          for (let i = 0; i < blockIndex; i += 1) {
            blockStart += editor.state.doc.child(i).nodeSize;
          }
          const blockNode = editor.state.doc.child(blockIndex);

          let highlightTr = editor.state.tr
            .setMeta(LOCATE_HIGHLIGHT_KEY, blockIndex)
            .setMeta('addToHistory', false);

          let selectedExactTerm = false;
          if (!focusCaption && !readOnly && matchedTerm) {
            const needle = matchedTerm.trim().toLowerCase();
            if (needle.length > 0) {
              blockNode.descendants((node, offset) => {
                if (selectedExactTerm || !node.isText || !node.text) {
                  return !selectedExactTerm;
                }
                const matchIdx = node.text.toLowerCase().indexOf(needle);
                if (matchIdx >= 0) {
                  const from = blockStart + 1 + offset + matchIdx;
                  const to = from + needle.length;
                  if (to <= editor.state.doc.content.size) {
                    highlightTr = highlightTr.setSelection(
                      TextSelection.create(editor.state.doc, from, to),
                    );
                    selectedExactTerm = true;
                  }
                }
                return !selectedExactTerm;
              });
            }
          }

          if (selectedExactTerm) {
            editor.view.dom.focus({ preventScroll: true });
          }

          editor.view.dispatch(highlightTr);

          const target = editor.view.dom.children[blockIndex] as
            | HTMLElement
            | undefined;
          target?.scrollIntoView({ behavior: 'smooth', block: 'center' });

          if (focusCaption && target) {
            const captionInput = target.querySelector<HTMLInputElement>(
              '[data-key-image-caption]',
            );
            captionInput?.focus({ preventScroll: true });
          }

          locateTimerRef.current = setTimeout(() => {
            if (!editor.isDestroyed) {
              const clearTr = editor.state.tr
                .setMeta(LOCATE_HIGHLIGHT_KEY, null)
                .setMeta('addToHistory', false);
              editor.view.dispatch(clearTr);
            }
            locateTimerRef.current = null;
          }, 1800);
        },
      }),
      [editor, insertKeyImageAtCursor, readOnly],
    );

    const statusStamp =
      reportStatus === 'signed'
        ? {
            label: 'Signed',
            classes:
              'border-[var(--status-signed-border)] bg-[var(--status-signed-bg)] text-[var(--status-signed)]',
          }
        : reportStatus === 'draft'
          ? {
              label: 'Draft',
              classes:
                'border-[var(--sheet-border-strong)] bg-[var(--sheet-subtle)] text-[var(--sheet-ink-secondary)]',
            }
          : {
              label: 'Unread',
              classes:
                'border-[var(--sheet-border-strong)] bg-[var(--sheet-subtle)] text-[var(--sheet-ink-muted)]',
            };

    return (
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Sticky clinical formatting bar — completely hidden when signed/read-only */}
        {!readOnly ? (
          <div
            role="toolbar"
            aria-label="Report formatting"
            className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-panel)] px-4 py-2 sm:px-6"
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
              className="inline-flex h-7 items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-2.5 text-xs font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-focus)] hover:bg-[var(--surface-hover)]"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Insert key image</span>
              <kbd className="hidden font-mono text-[10px] text-[var(--ink-muted)] sm:inline">
                Ctrl+Shift+K
              </kbd>
            </button>
          </div>
        ) : null}

        {/* Centered clinical report sheet on reading-room studio canvas */}
        <div
          data-report-scroller=""
          style={{ scrollbarGutter: 'stable' }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className="flex-1 overflow-y-auto bg-[var(--surface-canvas)] px-4 pt-5 pb-16 sm:px-8 sm:pt-8 sm:pb-12"
        >
          <div
            style={{ boxShadow: 'var(--sheet-shadow)' }}
            className={`mx-auto w-full max-w-[760px] rounded-md border bg-[var(--surface-sheet)] px-5 py-6 text-[var(--sheet-ink-primary)] transition-colors sm:px-10 sm:py-9 ${
              isDragOver
                ? 'border-[var(--accent-focus)] ring-2 ring-[var(--accent-focus)]/25'
                : 'border-[var(--sheet-border)]'
            }`}
          >
            {/* Formal clinical document letterhead integrated into the medical record */}
            <div
              data-report-letterhead=""
              className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-[var(--sheet-border)] pb-4"
            >
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                <dt className="font-medium text-[var(--sheet-ink-muted)]">
                  Exam
                </dt>
                <dd className="font-semibold text-[var(--sheet-ink-primary)]">
                  {study.description}
                </dd>
                <dt className="font-medium text-[var(--sheet-ink-muted)]">
                  Patient
                </dt>
                <dd className="text-[var(--sheet-ink-secondary)]">
                  {study.patientName} ({study.patientAge}
                  {study.patientSex}){' '}
                  <span className="font-mono text-[11px] text-[var(--sheet-ink-muted)]">
                    {study.patientMrn}
                  </span>
                </dd>
                <dt className="font-medium text-[var(--sheet-ink-muted)]">
                  Accession
                </dt>
                <dd className="font-mono text-[11px] text-[var(--sheet-ink-secondary)] tabular-nums">
                  {study.accessionNumber}{' '}
                  <span className="ml-2 font-sans text-xs text-[var(--sheet-ink-muted)]">
                    {study.modality} / {formatStudyDate(study.studyDate)}
                  </span>
                </dd>
              </dl>

              <span
                data-document-stamp={reportStatus}
                className={`inline-flex shrink-0 items-center rounded border px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wide ${statusStamp.classes}`}
              >
                {statusStamp.label}
              </span>
            </div>

            {isDragOver ? (
              <div className="mb-4 rounded border border-dashed border-[var(--accent-focus)] bg-[var(--accent-surface)] px-3 py-2 text-xs font-medium text-[var(--accent-ink)]">
                Drop image to place it as an inline key image in the report
              </div>
            ) : null}

            <div className="min-h-[540px]">
              <KeyImageContext.Provider value={keyImageContextValue}>
                <EditorContent editor={editor} />
              </KeyImageContext.Provider>
            </div>

            <div className="mt-8 border-t border-[var(--sheet-border)] pt-3.5 text-[11px] text-[var(--sheet-ink-muted)]">
              {reportStatus === 'signed'
                ? `Finalized clinical record — signed ${formatSignedDateTime(signedAt)}.`
                : 'Electronic draft — changes autosaved continuously.'}
            </div>
          </div>
        </div>
      </div>
    );
  },
);
