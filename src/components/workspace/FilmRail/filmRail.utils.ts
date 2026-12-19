import type { StudyImage } from '@/lib/types';

export const DRAG_IMAGE_MIME = 'application/x-radpair-image-id';

export function formatFrameCounter(index: number, total: number): string {
  return `${index + 1}/${total}`;
}

export function buildImageUsageMap(placedImageIds: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const id of placedImageIds) {
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

export function getImageAccessibleLabel(
  image: StudyImage,
  index: number,
  total: number,
): string {
  return `Image ${index + 1} of ${total}: ${image.seriesLabel}`;
}
