'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import { Extension } from '@tiptap/core';
import Placeholder from '@tiptap/extension-placeholder';
import { NodeSelection, Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import StarterKit from '@tiptap/starter-kit';
import { useEditor, useEditorState } from '@tiptap/react';
import type { ReportDocument, StudyImage } from '@/lib/types';
import { DRAG_IMAGE_MIME } from '@/components/workspace/FilmRail';
import {
  KeyImageExtension,
  ReportDocumentNode,
} from '@/components/editor/KeyImageNode';
import {
  findInitialCursorPos,
  normalizeTipTapDocument,
} from './reportEditor.utils';

export const LOCATE_HIGHLIGHT_KEY = new PluginKey<number | null>(
  'locateHighlight',
);

const LocateHighlightExtension = Extension.create({
  name: 'locateHighlight',
  addProseMirrorPlugins() {
    return [
      new Plugin<number | null>({
        key: LOCATE_HIGHLIGHT_KEY,
        state: {
          init: () => null,
          apply(tr, prev) {
            const meta = tr.getMeta(LOCATE_HIGHLIGHT_KEY);
            if (meta !== undefined) {
              return meta as number | null;
            }
            return prev;
          },
        },
        props: {
          decorations(state) {
            const blockIndex = LOCATE_HIGHLIGHT_KEY.getState(state);
            if (
              typeof blockIndex !== 'number' ||
              blockIndex < 0 ||
              blockIndex >= state.doc.childCount
            ) {
              return DecorationSet.empty;
            }
            let pos = 0;
            for (let i = 0; i < blockIndex; i += 1) {
              pos += state.doc.child(i).nodeSize;
            }
            const node = state.doc.child(blockIndex);
            return DecorationSet.create(state.doc, [
              Decoration.node(pos, pos + node.nodeSize, {
                class: 'clinical-locate-highlight',
                'data-locate-highlighted': 'true',
              }),
            ]);
          },
        },
      }),
    ];
  },
});

export interface UseReportEditorOptions {
  initialContent: ReportDocument;
  syncKey: number;
  images: StudyImage[];
  readOnly: boolean;
  onChange: (doc: ReportDocument) => void;
}

export interface ToolbarActiveState {
  isBold: boolean;
  isItalic: boolean;
  isUnderline: boolean;
  isHeading2: boolean;
  isBulletList: boolean;
  isOrderedList: boolean;
  canUndo: boolean;
  canRedo: boolean;
}

const DEFAULT_TOOLBAR_STATE: ToolbarActiveState = {
  isBold: false,
  isItalic: false,
  isUnderline: false,
  isHeading2: false,
  isBulletList: false,
  isOrderedList: false,
  canUndo: false,
  canRedo: false,
};

export function useReportEditor({
  initialContent,
  syncKey,
  images,
  readOnly,
  onChange,
}: UseReportEditorOptions) {
  const imagesRef = useRef<StudyImage[]>(images);
  const onChangeRef = useRef(onChange);
  const lastAppliedSyncKeyRef = useRef<number>(syncKey);
  const hasAutoFocusedRef = useRef<boolean>(false);
  const [isDragOver, setIsDragOver] = useState(false);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const extensions = useMemo(
    () => [
      ReportDocumentNode,
      StarterKit.configure({
        document: false,
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        link: false,
        strike: false,
        trailingNode: false,
        heading: {
          levels: [2, 3],
        },
        underline: {},
        dropcursor: {
          color: '#1d5fd6',
          width: 2,
        },
      }),
      Placeholder.configure({
        placeholder: 'Dictate or write clinical findings and impression...',
      }),
      KeyImageExtension,
      LocateHighlightExtension,
    ],
    [],
  );

  const editorProps = useMemo(
    () => ({
      attributes: {
        class: 'report-editor-content min-h-[420px] focus:outline-none',
        'aria-label': 'Radiology report editor',
        role: 'textbox',
        'aria-multiline': 'true',
      },
      handleKeyDown: (view: { dom: HTMLElement }, event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          view.dom.blur();
          return true;
        }
        return false;
      },
    }),
    [],
  );

  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    content: initialContent,
    editorProps,
    extensions,
    onUpdate: ({ editor: current }) => {
      const normalized = normalizeTipTapDocument(current.getJSON());
      onChangeRef.current(normalized);
    },
  });

  // Subscribe cleanly to toolbar state on selection & stored-mark transactions (TipTap v3)
  const toolbarState =
    useEditorState({
      editor,
      selector: ({ editor: current }): ToolbarActiveState => {
        if (!current) return DEFAULT_TOOLBAR_STATE;
        return {
          isBold: current.isActive('bold'),
          isItalic: current.isActive('italic'),
          isUnderline: current.isActive('underline'),
          isHeading2: current.isActive('heading', { level: 2 }),
          isBulletList: current.isActive('bulletList'),
          isOrderedList: current.isActive('orderedList'),
          canUndo: current.can().undo(),
          canRedo: current.can().redo(),
        };
      },
    }) ?? DEFAULT_TOOLBAR_STATE;

  useEffect(() => {
    if (!editor) return;
    if (editor.isEditable !== !readOnly) {
      editor.setEditable(!readOnly, false);
    }
  }, [editor, readOnly]);

  // Focus the editor automatically on desktop/split-screen when opening an editable report
  // without scrolling the clinical letterhead out of view (preventing initial CLS).
  useEffect(() => {
    if (!editor || readOnly || hasAutoFocusedRef.current) return;
    hasAutoFocusedRef.current = true;

    if (
      typeof window === 'undefined' ||
      !window.matchMedia('(min-width: 640px)').matches
    ) {
      return;
    }

    const active = document.activeElement;
    if (
      active &&
      active !== document.body &&
      active !== document.documentElement
    ) {
      return;
    }

    const scroller = editor.view.dom.closest<HTMLElement>(
      '[data-report-scroller]',
    );
    const target = findInitialCursorPos(editor.state.doc);

    // For populated drafts ("end"), place cursor at start of the document body so focusing
    // never scrolls the formal clinical letterhead off-screen on initial load.
    const selection =
      target === 'end'
        ? TextSelection.atStart(editor.state.doc)
        : TextSelection.near(editor.state.doc.resolve(target));

    const tr = editor.state.tr
      .setSelection(selection)
      .setMeta('addToHistory', false);
    editor.view.dispatch(tr);
    editor.view.dom.focus({ preventScroll: true });

    if (scroller) {
      scroller.scrollTop = 0;
    }
  }, [editor, readOnly]);

  useEffect(() => {
    if (!editor) return;
    if (lastAppliedSyncKeyRef.current === syncKey) return;
    lastAppliedSyncKeyRef.current = syncKey;
    editor.commands.setContent(initialContent, { emitUpdate: false });
  }, [editor, initialContent, syncKey]);

  const insertKeyImageAtPosition = useCallback(
    (insertPos: number, image: StudyImage) => {
      if (!editor || !editor.isEditable) return;

      const { state } = editor;
      const nextNode =
        insertPos < state.doc.content.size
          ? state.doc.resolve(insertPos).nodeAfter
          : null;
      const hasEmptyParagraphAfter =
        nextNode?.type.name === 'paragraph' && nextNode.content.size === 0;

      const nodesToInsert = hasEmptyParagraphAfter
        ? {
            type: 'keyImage',
            attrs: { imageId: image.id, caption: image.defaultCaption },
          }
        : [
            {
              type: 'keyImage',
              attrs: { imageId: image.id, caption: image.defaultCaption },
            },
            { type: 'paragraph' },
          ];

      editor
        .chain()
        .focus()
        .insertContentAt(insertPos, nodesToInsert)
        .command(({ tr, dispatch }) => {
          // Place a TextSelection inside the paragraph right after the inserted keyImage
          // so continuing to type or pressing Backspace never deletes the newly placed image.
          const afterImagePos = insertPos + 1;
          if (afterImagePos < tr.doc.content.size) {
            tr.setSelection(
              TextSelection.near(tr.doc.resolve(afterImagePos), 1),
            );
            if (dispatch) dispatch(tr);
          }
          return true;
        })
        .run();
    },
    [editor],
  );

  const insertKeyImageAtCursor = useCallback(
    (image: StudyImage) => {
      if (!editor || !editor.isEditable) return;

      const { state } = editor;
      const { selection } = state;
      const { $to } = selection;

      const isNodeSelection = selection instanceof NodeSelection;
      const isInEmptyParagraph =
        !isNodeSelection &&
        $to.depth >= 1 &&
        $to.parent.type.name === 'paragraph' &&
        $to.parent.content.size === 0;

      const insertPos = isNodeSelection
        ? selection.to
        : isInEmptyParagraph
          ? $to.before(1)
          : $to.depth >= 1
            ? $to.after(1)
            : state.doc.content.size;

      insertKeyImageAtPosition(insertPos, image);
    },
    [editor, insertKeyImageAtPosition],
  );

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      if (readOnly) return;
      if (event.dataTransfer.types.includes(DRAG_IMAGE_MIME)) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        setIsDragOver(true);
      }
    },
    [readOnly],
  );

  const handleDragLeave = useCallback((event: DragEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>) => {
      setIsDragOver(false);
      if (readOnly || !editor || !editor.isEditable) return;

      const imageId = event.dataTransfer.getData(DRAG_IMAGE_MIME);
      if (!imageId) return;

      const matched = imagesRef.current.find((img) => img.id === imageId);
      if (!matched) return;

      event.preventDefault();
      event.stopPropagation();

      const coords = editor.view.posAtCoords({
        left: event.clientX,
        top: event.clientY,
      });

      let insertPos = editor.state.doc.content.size;
      if (coords) {
        const resolved = editor.state.doc.resolve(coords.pos);
        insertPos = resolved.depth >= 1 ? resolved.after(1) : resolved.pos;
      }

      insertKeyImageAtPosition(insertPos, matched);
    },
    [editor, insertKeyImageAtPosition, readOnly],
  );

  return {
    editor,
    toolbarState,
    isDragOver,
    insertKeyImageAtCursor,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
}
