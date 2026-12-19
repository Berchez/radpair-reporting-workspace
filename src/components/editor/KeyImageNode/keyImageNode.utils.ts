import type { Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';

function isEmptyParagraph(node: { type: { name: string }; content: { size: number } }): boolean {
  return node.type.name === 'paragraph' && node.content.size === 0;
}

export function moveKeyImageBlock(
  editor: Editor,
  nodePos: number,
  direction: 'up' | 'down',
): boolean {
  if (!editor.isEditable) return false;
  const { state, view } = editor;
  const { doc } = state;

  let targetIndex = -1;
  let offset = 0;
  const children: Array<{ pos: number; size: number }> = [];

  for (let i = 0; i < doc.childCount; i++) {
    const child = doc.child(i);
    children.push({ pos: offset, size: child.nodeSize });
    if (offset === nodePos) {
      targetIndex = i;
    }
    offset += child.nodeSize;
  }

  if (targetIndex === -1) return false;

  // Skip adjacent empty separator paragraphs so one click always produces a visible move
  const step = direction === 'up' ? -1 : 1;
  let destinationIndex = targetIndex + step;
  while (
    destinationIndex >= 0 &&
    destinationIndex < children.length &&
    isEmptyParagraph(doc.child(destinationIndex)) &&
    destinationIndex + step >= 0 &&
    destinationIndex + step < children.length
  ) {
    destinationIndex += step;
  }

  if (destinationIndex < 0 || destinationIndex >= children.length) {
    return false;
  }

  const currentNode = doc.child(targetIndex);
  const firstIndex = Math.min(targetIndex, destinationIndex);
  const lastIndex = Math.max(targetIndex, destinationIndex);

  const replaceFrom = children[firstIndex]!.pos;
  const replaceTo = children[lastIndex]!.pos + children[lastIndex]!.size;

  const betweenNodes = [];
  for (let i = firstIndex; i <= lastIndex; i++) {
    if (i !== targetIndex) {
      betweenNodes.push(doc.child(i));
    }
  }

  const newNodes =
    direction === 'up'
      ? [currentNode, ...betweenNodes]
      : [...betweenNodes, currentNode];

  const betweenSize = betweenNodes.reduce((sum, n) => sum + n.nodeSize, 0);
  const newNodePos =
    direction === 'up' ? replaceFrom : replaceFrom + betweenSize;

  const tr = state.tr.replaceWith(replaceFrom, replaceTo, newNodes);
  tr.setSelection(NodeSelection.create(tr.doc, newNodePos));
  tr.scrollIntoView();
  view.dispatch(tr);
  return true;
}

export function getKeyImageBoundaryState(
  editor: Editor,
  nodePos: number,
): { canMoveUp: boolean; canMoveDown: boolean } {
  const { doc } = editor.state;
  let offset = 0;
  for (let i = 0; i < doc.childCount; i++) {
    const child = doc.child(i);
    if (offset === nodePos) {
      return {
        canMoveUp: i > 0,
        canMoveDown: i < doc.childCount - 1,
      };
    }
    offset += child.nodeSize;
  }
  return { canMoveUp: false, canMoveDown: false };
}
