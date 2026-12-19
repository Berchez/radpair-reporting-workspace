'use client';

import { useEffect, useRef } from 'react';
import type { StudyImage } from '@/lib/types';
import { useModalFocusTrap } from '@/lib/use-modal-focus';

export interface UseImageLightboxOptions {
  images: StudyImage[];
  activeIndex: number | null;
  readOnly: boolean;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
  onInsertImage: (image: StudyImage) => void;
}

export function useImageLightbox({
  images,
  activeIndex,
  readOnly,
  onChangeIndex,
  onClose,
  onInsertImage,
}: UseImageLightboxOptions) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const isOpen =
    activeIndex !== null && activeIndex >= 0 && activeIndex < images.length;
  const currentImage = isOpen ? images[activeIndex]! : null;

  useModalFocusTrap(isOpen, dialogRef);

  useEffect(() => {
    if (!isOpen || activeIndex === null || !currentImage) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        const prev = (activeIndex! - 1 + images.length) % images.length;
        onChangeIndex(prev);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        const next = (activeIndex! + 1) % images.length;
        onChangeIndex(next);
      } else if (event.key === 'Enter' && !readOnly) {
        const target = event.target as HTMLElement | null;
        if (target?.tagName !== 'BUTTON') {
          event.preventDefault();
          onInsertImage(currentImage!);
          onClose();
        }
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeIndex, currentImage, images.length, isOpen, onChangeIndex, onClose, onInsertImage, readOnly]);

  const handlePrevious = () => {
    if (activeIndex === null) return;
    onChangeIndex((activeIndex - 1 + images.length) % images.length);
  };

  const handleNext = () => {
    if (activeIndex === null) return;
    onChangeIndex((activeIndex + 1) % images.length);
  };

  const handleInsertAndClose = () => {
    if (!currentImage || readOnly) return;
    onInsertImage(currentImage);
    onClose();
  };

  return {
    dialogRef,
    isOpen,
    currentImage,
    handlePrevious,
    handleNext,
    handleInsertAndClose,
  };
}
