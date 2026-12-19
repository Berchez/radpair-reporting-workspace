'use client';

import { useEffect, useRef, useState } from 'react';
import type { StudyImage } from '@/lib/types';
import { useModalFocusTrap } from '@/lib/use-modal-focus';

export interface UseKeyImagePickerModalOptions {
  isOpen: boolean;
  images: StudyImage[];
  onSelect: (image: StudyImage) => void;
  onClose: () => void;
}

export function useKeyImagePickerModal({
  isOpen,
  images,
  onSelect,
  onClose,
}: UseKeyImagePickerModalOptions) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const clampedIndex =
    images.length === 0 ? -1 : Math.min(selectedIndex, images.length - 1);

  useModalFocusTrap(isOpen, dialogRef);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setSelectedIndex((prev) =>
          images.length > 0 ? (prev + 1) % images.length : 0,
        );
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setSelectedIndex((prev) =>
          images.length > 0 ? (prev - 1 + images.length) % images.length : 0,
        );
        return;
      }

      if (event.key === 'Enter') {
        const target = event.target as HTMLElement | null;
        if (target?.closest('button[aria-label="Close key image picker"]')) {
          return;
        }
        const chosen = images[clampedIndex];
        if (chosen) {
          event.preventDefault();
          onSelect(chosen);
          onClose();
        }
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const num = Number(event.key);
      if (Number.isInteger(num) && num >= 1 && num <= images.length) {
        const chosen = images[num - 1];
        if (chosen) {
          event.preventDefault();
          onSelect(chosen);
          onClose();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [clampedIndex, images, isOpen, onClose, onSelect]);

  return {
    dialogRef,
    activeIndex: clampedIndex,
    setSelectedIndex,
  };
}
