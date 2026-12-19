'use client';

import { useEffect, useRef, useState } from 'react';
import type { StudyImage } from '@/lib/types';
import { useModalFocusTrap } from '@/lib/use-modal-focus';

export type LightboxZoom = 1 | 1.5 | 2;
export type LightboxContrastPreset = 'default' | 'high' | 'soft';

export interface UseImageLightboxOptions {
  images: StudyImage[];
  activeIndex: number | null;
  readOnly: boolean;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
  onInsertImage: (image: StudyImage) => void;
}

const ZOOM_STEPS: LightboxZoom[] = [1, 1.5, 2];
const CONTRAST_STEPS: LightboxContrastPreset[] = ['default', 'high', 'soft'];

export function useImageLightbox({
  images,
  activeIndex,
  readOnly,
  onChangeIndex,
  onClose,
  onInsertImage,
}: UseImageLightboxOptions) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<LightboxZoom>(1);
  const [contrastPreset, setContrastPreset] =
    useState<LightboxContrastPreset>('default');
  const [inverted, setInverted] = useState(false);

  const isOpen =
    activeIndex !== null && activeIndex >= 0 && activeIndex < images.length;
  const currentImage = isOpen ? images[activeIndex]! : null;

  useModalFocusTrap(isOpen, dialogRef);

  useEffect(() => {
    if (!isOpen || activeIndex === null || !currentImage) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const lower = event.key.toLowerCase();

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
      } else if (lower === 'z') {
        event.preventDefault();
        setZoom((prev) => {
          const idx = ZOOM_STEPS.indexOf(prev);
          return ZOOM_STEPS[(idx + 1) % ZOOM_STEPS.length] ?? 1;
        });
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        setZoom((prev) => {
          const idx = ZOOM_STEPS.indexOf(prev);
          return ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, idx + 1)] ?? 2;
        });
      } else if (event.key === '-') {
        event.preventDefault();
        setZoom((prev) => {
          const idx = ZOOM_STEPS.indexOf(prev);
          return ZOOM_STEPS[Math.max(0, idx - 1)] ?? 1;
        });
      } else if (lower === 'w') {
        event.preventDefault();
        setContrastPreset((prev) => {
          const idx = CONTRAST_STEPS.indexOf(prev);
          return CONTRAST_STEPS[(idx + 1) % CONTRAST_STEPS.length] ?? 'default';
        });
      } else if (lower === 'i') {
        event.preventDefault();
        setInverted((v) => !v);
      } else if (event.key === '0') {
        event.preventDefault();
        setZoom(1);
        setContrastPreset('default');
        setInverted(false);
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
  }, [
    activeIndex,
    currentImage,
    images.length,
    isOpen,
    onChangeIndex,
    onClose,
    onInsertImage,
    readOnly,
  ]);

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

  const handleCycleZoom = () => {
    setZoom((prev) => {
      const idx = ZOOM_STEPS.indexOf(prev);
      return ZOOM_STEPS[(idx + 1) % ZOOM_STEPS.length] ?? 1;
    });
  };

  const handleCycleContrast = () => {
    setContrastPreset((prev) => {
      const idx = CONTRAST_STEPS.indexOf(prev);
      return CONTRAST_STEPS[(idx + 1) % CONTRAST_STEPS.length] ?? 'default';
    });
  };

  const handleToggleInvert = () => {
    setInverted((v) => !v);
  };

  const handleResetView = () => {
    setZoom(1);
    setContrastPreset('default');
    setInverted(false);
  };

  const hasAdjustments = zoom !== 1 || contrastPreset !== 'default' || inverted;

  const imageFilter = [
    contrastPreset === 'high'
      ? 'contrast(1.38) brightness(1.06)'
      : contrastPreset === 'soft'
        ? 'contrast(0.9) brightness(1.12)'
        : '',
    inverted ? 'invert(1)' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    dialogRef,
    isOpen,
    currentImage,
    zoom,
    contrastPreset,
    inverted,
    hasAdjustments,
    imageFilter: imageFilter || undefined,
    handlePrevious,
    handleNext,
    handleInsertAndClose,
    handleCycleZoom,
    handleCycleContrast,
    handleToggleInvert,
    handleResetView,
  };
}
