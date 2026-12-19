'use client';

import { useCallback, useMemo, useState, type DragEvent } from 'react';
import {
  DRAG_IMAGE_MIME,
  buildImageUsageMap,
} from './filmRail.utils';

export interface UseFilmRailOptions {
  placedImageIds: string[];
  readOnly: boolean;
}

export function useFilmRail({ placedImageIds, readOnly }: UseFilmRailOptions) {
  const [draggingImageId, setDraggingImageId] = useState<string | null>(null);

  const usageMap = useMemo(
    () => buildImageUsageMap(placedImageIds),
    [placedImageIds],
  );

  const handleDragStart = useCallback(
    (event: DragEvent<HTMLElement>, imageId: string) => {
      if (readOnly) {
        event.preventDefault();
        return;
      }
      event.dataTransfer.setData(DRAG_IMAGE_MIME, imageId);
      event.dataTransfer.setData('text/plain', imageId);
      event.dataTransfer.effectAllowed = 'copy';
      setDraggingImageId(imageId);
    },
    [readOnly],
  );

  const handleDragEnd = useCallback(() => {
    setDraggingImageId(null);
  }, []);

  return {
    draggingImageId,
    usageMap,
    handleDragStart,
    handleDragEnd,
  };
}
