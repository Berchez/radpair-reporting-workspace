'use client';

import { createContext, useContext } from 'react';
import type { StudyImage } from '@/lib/types';

export interface KeyImageContextValue {
  images: StudyImage[];
  readOnly: boolean;
  onInspectImage: (imageId: string) => void;
}

export const KeyImageContext = createContext<KeyImageContextValue>({
  images: [],
  readOnly: false,
  onInspectImage: () => {},
});

export function useKeyImageContext(): KeyImageContextValue {
  return useContext(KeyImageContext);
}
