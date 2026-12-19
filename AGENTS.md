# Agent Guidelines

This document defines the engineering standards, architecture conventions, and domain invariants for coding agents working in this repository.

## Stack & Commands

- **Stack:** Next.js 16 (App Router, React 19, TypeScript strict), Tailwind CSS v4, TipTap (ProseMirror), Drizzle ORM + PostgreSQL (`pg` Pool with `@vercel/functions` `attachDatabasePool`), Zod v4, Vitest, Playwright.
- **Component architecture:** Follow `REACT_COMPONENT_ARCHITECTURE.md` for all React components (`ComponentName.tsx`, `useComponentName.ts`, `componentName.utils.ts`, `index.ts` barrel entry point).
- **Commands:**
  - `pnpm dev:local` — one-command local startup (ensures `.env.local`, starts PostgreSQL 16 via Docker Compose, pushes schema + seeds 10 studies, starts Next.js dev server).
  - `docker compose up -d --wait && pnpm db:setup` — start local PostgreSQL 16, push Drizzle schema, and run idempotent seed (10 synthetic studies).
  - `pnpm dev` — start local Next.js development server.
  - `pnpm typecheck && pnpm lint` — run strict TypeScript check and ESLint.
  - `pnpm test` — run Vitest unit tests and PostgreSQL API integration tests.
  - `pnpm build && pnpm test:e2e` — build production bundle and run Playwright Chromium end-to-end suite.

## Core Domain Invariants

Every change to the backend, database schema, or frontend editor must preserve these guarantees:

1. **Signed reports are immutable.**
   - Once a report's status is `signed`, it is strictly read-only in both UI (including inline `KeyImageNodeView` controls) and server.
   - The server must reject any mutation (`PATCH /report` or `POST /sign`) on a signed report with `409 Conflict` (`code: 'REPORT_SIGNED'`) and `latestReport` — checked before field/image ownership validation.

2. **Never silently lose work or overwrite another tab.**
   - Autosave runs continuously (`700ms` debounce, serialized in-flight queue, flushed before exiting to worklist or signing) and always surfaces explicit state (`Saved`, `Saving...`, `Unsaved changes`, `Failed to save`).
   - Failed saves preserve local edits in the editor and display actionable error details with `Retry save`.
   - Concurrent edits across multiple tabs/clients use PostgreSQL optimistic concurrency (`version` check returning `409 VERSION_CONFLICT` with `latestReport`) plus same-browser `BroadcastChannel` notifications so stale writes never silently overwrite newer state.
   - Reloading restores exact rich-text content, inline `keyImage` positions, and captions. `keyImage` nodes are atomic, isolating top-level blocks (`group: 'topBlock'`) protected from accidental deletion when backspacing adjacent paragraphs or dragging into lists.

3. **Strict server-side validation — never crash with `500`.**
   - `parseSafeJsonRequest` (`src/lib/validation.ts`) enforces `Content-Type: application/json` (`415`), streaming `128 KB` body limit (`413`), UTF-8/JSON syntax (`400`), iterative nesting depth `<= 18` (`400 NESTING_DEPTH_EXCEEDED`), and prototype-pollution key rejection (`400`).
   - Zod schemas validate query params, IDs, TipTap allowlisted nodes/marks, caption lengths, and study image ownership (`422`).

4. **Real database persistence.**
   - All reads and mutations flow through `/api/studies*` backed by PostgreSQL (`studies`, `study_images`, `reports`). Use lazy `getDb()` initialization so builds never require a live connection at import time.

## Frontend & UX Standards

- Design for clinical clarity and high-throughput radiology workflows: calibrated dark PACS film surface (`#12161D`) paired with a `72ch` white document sheet (`#FFFFFF`) on `#F2F4F7` canvas, `IBM Plex Sans` + `IBM Plex Mono` (codes/counters/keycaps only), sentence case copy, visible keyboard focus, and graceful adaptation across desktop (`>= 1024px`), narrow split-screen (`640–1023px`), and compact mobile (`< 640px`).
- Avoid generic SaaS/AI template aesthetics (card-soup, ALL-CAPS eyebrows, middot chains, vague error copy, scattered animations).

## Verification & Documentation Hygiene

- Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, and `pnpm test:e2e` before finishing substantial changes.
- Keep `README.md` concise (one page maximum) and accurate to the live implementation.
