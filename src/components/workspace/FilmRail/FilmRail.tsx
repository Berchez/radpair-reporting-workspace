'use client';

import { ChevronDown, ChevronUp, Maximize2, Plus } from 'lucide-react';
import type { StudyImage } from '@/lib/types';
import { useFilmRail } from './useFilmRail';
import { formatFrameCounter, getImageAccessibleLabel } from './filmRail.utils';

export type FilmRailMode = 'desktop-rail' | 'narrow-ribbon' | 'mobile-grid';

export interface FilmRailProps {
  mode: FilmRailMode;
  images: StudyImage[];
  placedImageIds: string[];
  readOnly: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onInspectImage: (index: number) => void;
  onInsertImage: (image: StudyImage) => void;
}

export function FilmRail({
  mode,
  images,
  placedImageIds,
  readOnly,
  collapsed = false,
  onToggleCollapse,
  onInspectImage,
  onInsertImage,
}: FilmRailProps) {
  const { draggingImageId, usageMap, handleDragStart, handleDragEnd } =
    useFilmRail({ placedImageIds, readOnly });

  if (mode === 'narrow-ribbon') {
    return (
      <section
        aria-label="Study images"
        data-film-mode="narrow-ribbon"
        className="border-b border-[var(--border-pacs)] bg-[var(--surface-pacs)] text-[var(--ink-on-pacs)]"
      >
        <div className="flex h-9 items-center justify-between px-4">
          <span className="text-xs font-medium text-[var(--ink-on-pacs)]">
            Study images ({images.length})
          </span>
          {onToggleCollapse ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="inline-flex min-h-6 items-center gap-1 rounded px-2 py-1 text-xs text-[var(--ink-on-pacs-muted)] hover:bg-[var(--surface-film)] hover:text-[var(--ink-on-pacs)]"
              aria-expanded={!collapsed}
            >
              <span>{collapsed ? 'Show' : 'Hide'}</span>
              <kbd className="font-mono text-[10px]">I</kbd>
              {collapsed ? (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          ) : null}
        </div>

        {!collapsed ? (
          <div className="flex gap-2.5 overflow-x-auto px-4 pb-3">
            {images.map((image, index) => {
              const placedCount = usageMap.get(image.id) ?? 0;
              return (
                <div
                  key={image.id}
                  draggable={!readOnly}
                  onDragStart={(e) => handleDragStart(e, image.id)}
                  onDragEnd={handleDragEnd}
                  className={`flex shrink-0 items-center gap-2.5 rounded border border-[var(--border-pacs)] bg-[var(--surface-film)] p-1.5 transition-colors ${
                    draggingImageId === image.id ? 'opacity-60' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onInspectImage(index)}
                    aria-label={`View ${getImageAccessibleLabel(image, index, images.length)}`}
                    className="relative h-14 w-14 shrink-0 cursor-zoom-in overflow-hidden rounded bg-[#0a0d12]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image.imageUrl}
                      alt={image.seriesLabel}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute right-1 bottom-0.5 rounded bg-black/70 px-1 font-mono text-[10px] text-white tabular-nums">
                      {formatFrameCounter(index, images.length)}
                    </span>
                  </button>

                  <div className="flex w-28 flex-col justify-between gap-1.5">
                    <p className="line-clamp-1 text-xs font-medium text-[var(--ink-on-pacs)]">
                      {image.seriesLabel}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onInspectImage(index)}
                        className="min-h-6 rounded border border-[var(--border-pacs)] px-2 py-1 text-[11px] text-[var(--ink-on-pacs-muted)] hover:bg-[var(--surface-film-hover)] hover:text-white"
                      >
                        View
                      </button>
                      {!readOnly ? (
                        <button
                          type="button"
                          onClick={() => onInsertImage(image)}
                          className="inline-flex min-h-6 items-center gap-0.5 rounded bg-[var(--accent-primary)] px-2 py-1 text-[11px] font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          Insert
                        </button>
                      ) : null}
                    </div>
                    {placedCount > 0 ? (
                      <span className="text-[10px] text-[#5eead4] tabular-nums">
                        In report ({placedCount})
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </section>
    );
  }

  if (mode === 'mobile-grid') {
    return (
      <section
        aria-label="Study images"
        data-film-mode="mobile-grid"
        className="flex-1 bg-[var(--surface-pacs)] p-4 text-[var(--ink-on-pacs)]"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {images.map((image, index) => {
            const placedCount = usageMap.get(image.id) ?? 0;
            return (
              <article
                key={image.id}
                className="overflow-hidden rounded border border-[var(--border-pacs)] bg-[var(--surface-film)]"
              >
                <button
                  type="button"
                  onClick={() => onInspectImage(index)}
                  aria-label={`View ${getImageAccessibleLabel(image, index, images.length)}`}
                  className="relative block aspect-square w-full cursor-zoom-in bg-[#0a0d12]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.imageUrl}
                    alt={image.seriesLabel}
                    className="h-full w-full object-contain"
                  />
                  <span className="absolute top-2 left-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] text-white tabular-nums">
                    {formatFrameCounter(index, images.length)}
                  </span>
                </button>
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-[var(--ink-on-pacs)]">
                      {image.seriesLabel}
                    </p>
                    {placedCount > 0 ? (
                      <p className="text-[11px] text-[#5eead4] tabular-nums">
                        In report ({placedCount})
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectImage(index)}
                      className="rounded border border-[var(--border-pacs)] px-2 py-1 text-xs text-[var(--ink-on-pacs)] hover:bg-[var(--surface-film-hover)]"
                    >
                      View
                    </button>
                    {!readOnly ? (
                      <button
                        type="button"
                        onClick={() => onInsertImage(image)}
                        className="rounded bg-[var(--accent-primary)] px-2 py-1 text-xs font-medium text-white hover:bg-[var(--accent-primary-hover)]"
                      >
                        Insert
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  }

  // Desktop diagnostic left rail (>= 1024px)
  return (
    <aside
      aria-label="Study images"
      data-film-mode="desktop-rail"
      className="flex h-full w-[296px] shrink-0 flex-col border-r border-[var(--border-pacs)] bg-[var(--surface-pacs)] text-[var(--ink-on-pacs)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-pacs)] px-4 py-3">
        <h2 className="text-xs font-medium text-[var(--ink-on-pacs)]">
          Study images ({images.length})
        </h2>
        {!readOnly ? (
          <span className="text-[11px] text-[var(--ink-on-pacs-muted)]">
            Drag or insert
          </span>
        ) : null}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {images.map((image, index) => {
          const placedCount = usageMap.get(image.id) ?? 0;
          return (
            <article
              key={image.id}
              draggable={!readOnly}
              onDragStart={(e) => handleDragStart(e, image.id)}
              onDragEnd={handleDragEnd}
              data-film-image-id={image.id}
              className={`overflow-hidden rounded border border-[var(--border-pacs)] bg-[var(--surface-film)] transition-colors hover:border-[#3e4c63] ${
                !readOnly ? 'cursor-grab active:cursor-grabbing' : ''
              } ${draggingImageId === image.id ? 'opacity-50' : ''}`}
            >
              <button
                type="button"
                onClick={() => onInspectImage(index)}
                aria-label={`View ${getImageAccessibleLabel(image, index, images.length)}`}
                className="group relative block aspect-[4/3] w-full cursor-zoom-in bg-[#090c11]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.imageUrl}
                  alt={image.seriesLabel}
                  className="h-full w-full object-contain"
                />
                <span className="absolute top-2 left-2 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] text-white tabular-nums">
                  {formatFrameCounter(index, images.length)}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute right-2 bottom-2 rounded bg-black/70 p-1 text-white/80 opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </span>
              </button>

              <div className="space-y-2 p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-[var(--ink-on-pacs)]">
                    {image.seriesLabel}
                  </p>
                  {placedCount > 0 ? (
                    <span className="shrink-0 rounded bg-[#113331] px-1.5 py-0.5 text-[10px] font-medium text-[#5eead4] tabular-nums">
                      Placed{placedCount > 1 ? ` ×${placedCount}` : ''}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onInspectImage(index)}
                    className="flex-1 rounded border border-[var(--border-pacs)] bg-transparent px-2 py-1 text-xs font-medium text-[var(--ink-on-pacs)] transition-colors hover:bg-[var(--surface-film-hover)]"
                  >
                    View
                  </button>
                  {!readOnly ? (
                    <button
                      type="button"
                      onClick={() => onInsertImage(image)}
                      data-insert-image-id={image.id}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-[var(--accent-primary)] px-2 py-1 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-primary-hover)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Insert
                    </button>
                  ) : null}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </aside>
  );
}
