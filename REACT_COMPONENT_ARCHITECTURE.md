# React Component Architecture

This document defines the architectural conventions for organizing, implementing, and refactoring React components in this repository. All new components and refactors must follow these guidelines so the codebase remains modular, predictable, easy to test, and straightforward to evolve.

## Compatibility With Project Stack

This repository is structured for a **Next.js (App Router) + React + TypeScript (strict mode) + Tailwind CSS** codebase using the `@/` path alias mapped to `src/`:

- **Server vs. Client boundaries:** Only add `"use client"` to components or hooks that rely on React state, effects, refs, or browser APIs. Keep pure utility files (`*.utils.ts`) free of `"use client"` and free of React imports so they remain usable across Client Components, Server Components, and unit tests.
- **Domain vs. Component scope:** Cross-cutting domain logic shared with API routes or multiple features (for example, Zod schemas, domain DTOs, the typed API client, or deterministic clinical checkers) belongs in `src/lib/`. Logic specific to a single UI component stays co-located inside that component's folder.

---

## Standard Component Folder Structure

Whenever a component warrants separation of concerns, place it in its own PascalCase directory (either directly under `src/components/<ComponentName>/` for shared UI primitives or grouped by domain under `src/components/<domain>/<ComponentName>/`):

```text
src/components/<domain>/ComponentName/
├── ComponentName.tsx        # Presentation & JSX structure
├── useComponentName.ts      # Stateful behavior, effects, refs, and event handlers
├── componentName.utils.ts   # Pure, React-independent helper functions
└── index.ts                 # Public entry point (barrel export)
```

### Responsibilities of Each File

1. **`ComponentName.tsx` (Presentation & JSX)**
   - Owns visual markup, semantic HTML, accessibility attributes (ARIA roles, labels, focus targets), and Tailwind styling.
   - Remains declarative and concise: consumes state, derived values, and event callbacks from `useComponentName`.
   - Avoids inline business logic, complex state machines, raw `fetch` calls, or multi-line data transformations inside JSX.

2. **`useComponentName.ts` (Behavior & React Lifecycle)**
   - Owns all component-scoped React hooks: `useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`, keyboard listeners, timers, and calls to the typed API client.
   - Coordinates interaction flows and exposes a clean, typed interface of view state and action handlers for `ComponentName.tsx`.
   - Delegates non-trivial pure computation (sorting, filtering, label formatting, diff summaries) to `componentName.utils.ts`.

3. **`componentName.utils.ts` (Pure Utilities)**
   - Contains pure, deterministic functions specific to the component.
   - **Must not** import React, call hooks, access DOM globals implicitly, or depend on component lifecycle.
   - Directly unit-testable in isolation without mounting a component.

4. **`index.ts` (Public Entry Point)**
   - Re-exports the component (and its public prop types when needed) so consumers always use short, stable imports:
     ```ts
     import { ConflictBanner } from '@/components/workspace/ConflictBanner';
     ```
   - External modules must import from the folder's `index.ts` rather than deep-importing internal files (`ConflictBanner/ConflictBanner.tsx`, `ConflictBanner/useConflictBanner.ts`, or `ConflictBanner/conflictBanner.utils.ts`).

---

## Pragmatic Sizing: When to Use Fewer Files

Creating all four files is **not mandatory** for every component. Choose the smallest layout that preserves clean boundaries:

| Component Complexity | Files to Create | Example |
|---|---|---|
| **Simple / Presentational** (pure props -> JSX, no hooks or non-trivial helpers) | `ComponentName.tsx`, `index.ts` | `StatusIndicator`, `ShortcutKeycap` |
| **Presentational + Pure Helpers** (no local state/effects, but non-trivial formatting or class mapping) | `ComponentName.tsx`, `componentName.utils.ts`, `index.ts` | `LateralityBadge` |
| **Stateful UI** (local state/effects/refs, trivial data logic) | `ComponentName.tsx`, `useComponentName.ts`, `index.ts` | `SignDialog`, `ShortcutsModal` |
| **Complex / Interactive** (lifecycle orchestration, keyboard shortcuts, state transitions, and pure formatting/matching helpers) | `ComponentName.tsx`, `useComponentName.ts`, `componentName.utils.ts`, `index.ts` | `WorklistView`, `ReportWorkspace`, `ReportEditor`, `FilmRail`, `ConflictBanner` |

When a simple component grows to require effects, refs, keyboard handling, or multi-step derived state, extract `useComponentName.ts` and/or `componentName.utils.ts` inside the existing folder without changing any consumer import path.

---

## Core Architectural Rules

1. **Prioritize separation of concerns.** Keep rendering (`ComponentName.tsx`), stateful behavior (`useComponentName.ts`), and pure transformations (`componentName.utils.ts`) cleanly separated — especially in interactive and clinical workflow components.
2. **Avoid unnecessary boilerplate.** Do not create empty `use*.ts` or `*.utils.ts` files for trivial components; keep simple components lean with `ComponentName.tsx` + `index.ts`.
3. **Co-locate component-specific logic.** Keep hooks and helpers inside the folder of the component they serve. Only move a hook or helper to a shared directory (`src/hooks/` or `src/lib/`) once it is reused by two or more distinct components or shared with server code.
4. **Enforce consistent naming across the repository.**
   - Folder & JSX component: `PascalCase` (`FilmRail/`, `FilmRail.tsx`)
   - Custom hook: `use` + `PascalCase` (`useFilmRail.ts`, exporting `useFilmRail`)
   - Utility module: `camelCase` + `.utils.ts` (`filmRail.utils.ts`)
   - Public barrel: `index.ts`
   - Prop interface: `<ComponentName>Props` (e.g., `FilmRailProps`)
5. **Keep components focused and appropriately sized.** Avoid monolithic components that combine layout, domain rules, network retries, and formatting in a single file. When a component accumulates multiple distinct visual regions or independent interaction states, split child concerns into dedicated sibling or nested component folders.

---

## Reference Example

```text
src/components/workspace/ConflictBanner/
├── ConflictBanner.tsx
├── useConflictBanner.ts
├── conflictBanner.utils.ts
└── index.ts
```

### `conflictBanner.utils.ts`
```ts
import type { ReportStatus } from '@/lib/types';

export function getConflictHeadline(
  latestStatus: ReportStatus,
  latestVersion: number,
): string {
  if (latestStatus === 'signed') {
    return `Signed in another tab (version ${latestVersion}).`;
  }
  return `Updated in another tab (version ${latestVersion}).`;
}

export function canOverwriteConflict(latestStatus: ReportStatus): boolean {
  return latestStatus !== 'signed';
}
```

### `useConflictBanner.ts`
```ts
'use client';

import { useCallback, useState } from 'react';
import type { ReportStatus } from '@/lib/types';
import { canOverwriteConflict, getConflictHeadline } from './conflictBanner.utils';

export interface UseConflictBannerOptions {
  latestStatus: ReportStatus;
  latestVersion: number;
  onLoadLatest: () => void;
  onKeepDraft: () => void;
}

export function useConflictBanner({
  latestStatus,
  latestVersion,
  onLoadLatest,
  onKeepDraft,
}: UseConflictBannerOptions) {
  const [isComparing, setIsComparing] = useState(false);

  const toggleCompare = useCallback(() => {
    setIsComparing((open) => !open);
  }, []);

  return {
    headline: getConflictHeadline(latestStatus, latestVersion),
    allowOverwrite: canOverwriteConflict(latestStatus),
    isComparing,
    toggleCompare,
    handleLoadLatest: onLoadLatest,
    handleKeepDraft: onKeepDraft,
  };
}
```

### `ConflictBanner.tsx`
```tsx
'use client';

import type { ReportStatus } from '@/lib/types';
import { useConflictBanner } from './useConflictBanner';

export interface ConflictBannerProps {
  latestStatus: ReportStatus;
  latestVersion: number;
  onLoadLatest: () => void;
  onKeepDraft: () => void;
}

export function ConflictBanner(props: ConflictBannerProps) {
  const {
    headline,
    allowOverwrite,
    isComparing,
    toggleCompare,
    handleLoadLatest,
    handleKeepDraft,
  } = useConflictBanner(props);

  return (
    <section role="alert" aria-live="assertive">
      <p>{headline}</p>
      <div>
        <button type="button" onClick={handleLoadLatest}>
          Load latest
        </button>
        {allowOverwrite ? (
          <button type="button" onClick={handleKeepDraft}>
            Keep my draft
          </button>
        ) : null}
        <button type="button" onClick={toggleCompare} aria-expanded={isComparing}>
          {isComparing ? 'Hide comparison' : 'Compare'}
        </button>
      </div>
    </section>
  );
}
```

### `index.ts`
```ts
export { ConflictBanner } from './ConflictBanner';
export type { ConflictBannerProps } from './ConflictBanner';
```

### Consumer Import
```ts
import { ConflictBanner } from '@/components/workspace/ConflictBanner';
```

---

## Verification Checklist for New Components & Refactors

Before finalizing any component implementation or refactor, verify:

- [ ] Imports from outside the component folder go exclusively through `index.ts`.
- [ ] `ComponentName.tsx` contains declarative JSX and delegates stateful behavior to `useComponentName.ts` (when stateful/complex).
- [ ] `componentName.utils.ts` has zero React imports and zero side effects.
- [ ] Component-specific hooks and helpers remain co-located rather than placed in global directories prematurely.
- [ ] Naming strictly matches `ComponentName.tsx`, `useComponentName.ts`, `componentName.utils.ts`, and `index.ts`.
