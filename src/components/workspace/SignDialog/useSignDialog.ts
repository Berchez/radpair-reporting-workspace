'use client';

import { useEffect, useRef } from 'react';
import { useModalFocusTrap } from '@/lib/use-modal-focus';

export interface UseSignDialogOptions {
  isOpen: boolean;
  isSigning: boolean;
  onClose: () => void;
}

export function useSignDialog({
  isOpen,
  isSigning,
  onClose,
}: UseSignDialogOptions) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocusTrap(isOpen, dialogRef);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSigning) {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSigning, onClose]);

  return { dialogRef };
}
