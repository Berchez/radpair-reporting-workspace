'use client';

import { useCallback, type KeyboardEvent } from 'react';
import { useEditorState, type NodeViewProps } from '@tiptap/react';
import { useKeyImageContext } from './KeyImageContext';
import {
  getKeyImageBoundaryState,
  moveKeyImageBlock,
} from './keyImageNode.utils';

export function useKeyImageNodeView({
  node,
  editor,
  getPos,
  updateAttributes,
  deleteNode,
}: Pick<
  NodeViewProps,
  'node' | 'editor' | 'getPos' | 'updateAttributes' | 'deleteNode'
>) {
  const imageId = String(node.attrs.imageId ?? '');
  const caption = String(node.attrs.caption ?? '');
  const { images, readOnly, onInspectImage } = useKeyImageContext();
  const imageIndex = images.findIndex((img) => img.id === imageId);
  const image = imageIndex >= 0 ? images[imageIndex] : undefined;
  const isEditable = !readOnly && editor.isEditable;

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

  const handleInspect = useCallback(() => {
    onInspectImage(imageId);
  }, [imageId, onInspectImage]);

  return {
    imageId,
    caption,
    imagesCount: images.length,
    imageIndex,
    image,
    isEditable,
    boundaries,
    handleMove,
    handleDelete,
    handleCaptionChange,
    handleCaptionKeyDown,
    handleInspect,
  };
}
