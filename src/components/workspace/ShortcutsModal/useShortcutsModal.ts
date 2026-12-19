'use client';

import { useEffect, useRef } from 'react';
import { useModalFocusTrap } from '@/lib/use-modal-focus';

export interface UseShortcutsModalOptions {
  isOpen: boolean;
  onClose: () => void;
}

export function useShortcutsModal({
  isOpen,
  onClose,
}: UseShortcutsModalOptions) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(isOpen, dialogRef);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return { dialogRef };
}
