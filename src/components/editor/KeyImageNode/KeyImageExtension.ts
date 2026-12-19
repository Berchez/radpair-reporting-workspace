import { Node, mergeAttributes } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { KeyImageNodeView } from './KeyImageNodeView';
import { moveKeyImageBlock } from './keyImageNode.utils';

// Custom top-level Document node allows keyImage (group: 'topBlock') only at
// top-level document positions, preventing ProseMirror from ever nesting a
// keyImage inside a listItem where structured lists only permit paragraphs/sublists.
export const ReportDocumentNode = Node.create({
  name: 'doc',
  topNode: true,
  content: '(block | topBlock)+',
});

export const KeyImageExtension = Node.create({
  name: 'keyImage',
  group: 'topBlock',
  atom: true,
  isolating: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      imageId: {
        default: '',
      },
      caption: {
        default: '',
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure[data-key-image]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['figure', mergeAttributes({ 'data-key-image': '' }, HTMLAttributes)];
  },

  addNodeView() {
    return ReactNodeViewRenderer(KeyImageNodeView);
  },

  addKeyboardShortcuts() {
    return {
      // Protect key images from accidental deletion when backspacing at the
      // start of a top-level paragraph directly below a key image.
      Backspace: () => {
        if (!this.editor.isEditable) return false;
        const { state, view } = this.editor;
        const { selection } = state;

        if (selection instanceof NodeSelection) {
          return false; // Explicitly selected node can be removed with Backspace
        }

        if (!selection.empty) return false;

        const { $from } = selection;
        if ($from.depth !== 1 || $from.parentOffset !== 0) {
          return false;
        }

        const beforePos = $from.before(1);
        if (beforePos <= 0) return false;

        const resolvedBefore = state.doc.resolve(beforePos);
        const prevNode = resolvedBefore.nodeBefore;
        if (prevNode && prevNode.type.name === this.name) {
          const prevNodePos = beforePos - prevNode.nodeSize;
          const tr = state.tr.setSelection(
            NodeSelection.create(state.doc, prevNodePos),
          );
          view.dispatch(tr);
          return true;
        }

        return false;
      },

      // Protect key images from accidental forward Delete at the very end of the
      // block immediately preceding a key image (without hijacking mid-list deletes).
      Delete: () => {
        if (!this.editor.isEditable) return false;
        const { state, view } = this.editor;
        const { selection } = state;

        if (selection instanceof NodeSelection) {
          return false;
        }

        if (!selection.empty) return false;

        const { $from } = selection;
        if (
          $from.depth < 1 ||
          $from.parentOffset !== $from.parent.content.size
        ) {
          return false;
        }

        // If inside a nested structure (e.g. a list), only intercept at the very last child all the way up
        for (let d = 1; d < $from.depth; d++) {
          if ($from.index(d) !== $from.node(d).childCount - 1) {
            return false;
          }
        }

        const afterPos = $from.after(1);
        if (afterPos >= state.doc.content.size) return false;

        const resolvedAfter = state.doc.resolve(afterPos);
        const nextNode = resolvedAfter.nodeAfter;
        if (nextNode && nextNode.type.name === this.name) {
          const tr = state.tr.setSelection(
            NodeSelection.create(state.doc, afterPos),
          );
          view.dispatch(tr);
          return true;
        }

        return false;
      },

      'Alt-ArrowUp': () => {
        if (!this.editor.isEditable) return false;
        const { selection } = this.editor.state;
        if (
          selection instanceof NodeSelection &&
          selection.node.type.name === this.name
        ) {
          return moveKeyImageBlock(this.editor, selection.from, 'up');
        }
        return false;
      },

      'Alt-ArrowDown': () => {
        if (!this.editor.isEditable) return false;
        const { selection } = this.editor.state;
        if (
          selection instanceof NodeSelection &&
          selection.node.type.name === this.name
        ) {
          return moveKeyImageBlock(this.editor, selection.from, 'down');
        }
        return false;
      },
    };
  },
});
