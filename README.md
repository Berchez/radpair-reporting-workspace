# Radiology Reporting Workspace

**Live app:** https://radpair-reporting-workspace.vercel.app

A full-stack radiology reporting workspace built with Next.js (App Router, TypeScript strict), React 19, TipTap (ProseMirror), Drizzle ORM, and PostgreSQL (Neon in production, Docker locally).

## Running Locally

```bash
pnpm install
pnpm dev:local   # ensures .env.local, starts Postgres 16 via Docker, pushes schema, seeds 10 studies, starts http://localhost:3000
```

Verification: `pnpm typecheck && pnpm lint && pnpm test` (52 unit + PostgreSQL API integration tests) and `pnpm build && pnpm test:e2e` (8 Playwright Chromium end-to-end flows). CI runs the full suite in `.github/workflows/ci.yml`.

## Design Decisions

- **Stack:** Full-stack TypeScript (Next.js + Drizzle + PostgreSQL) keeps client and server Zod schemas shared with zero contract drift, ACID transactions across Docker/CI/Neon, and one-command local startup.
- **Key images (place & move):** Stored as a validated atomic TipTap block node (`keyImage` `{ imageId, caption }`, never raw HTML). Placed via click (`Insert` in film rail, Lightbox, or toolbar), drag-and-drop into document coordinates, or keyboard (`Ctrl/Cmd+Shift+K`; reorder via drag handle, buttons, or `Alt+↑`/`Alt+↓`).
- **Deleting text around a key image:** `keyImage` is an isolating top-level block (`topBlock` schema group, excluded from lists). `Backspace`/`Delete` from an adjacent paragraph selects the figure instead of deleting it; explicit removal supports `Ctrl+Z` and never deletes the source study image.
- **Two-tab conflicts:** PostgreSQL optimistic concurrency (`UPDATE reports ... WHERE study_id = $1 AND version = $2 AND status <> 'signed'`) returns `409 Conflict` with `latestReport`, paired with `BroadcastChannel` live sync. The stale tab keeps local edits, pauses autosave, and shows `Load latest`, `Keep my draft` (or `Copy my draft` if signed elsewhere), and `Compare` diff.
- **Narrow windows & visual direction:** Dark Reading-Room PACS default with a Light/Dark Swiss Clinical toggle, split worklist with live 2×2 scout preview, illuminated clinical letterhead sheet, and Lightbox Zoom/Window-Level/Invert tools. Desktop (`>=1024px`) uses a left film rail; split-screen (`640–1023px`) docks a collapsible horizontal ribbon (`I`) and Status Rail; mobile (`<640px`) switches between `Report` and `Images` tabs.
- **API & data model:** Three normalized tables (`studies`, `study_images`, `reports` with `jsonb` TipTap AST, `status`, `version`, `signed_at`). `/api/studies*` enforces `Content-Type` (`415`), streaming `128 KB` limit (`413`), iterative JSON depth `<= 18` & prototype-key checks (`400`), and Zod + image ownership (`422`) — never returning `500`.
- **Go further:** (1) Deterministic **Clinical Verification Engine** (zero LLM) checking laterality, distant anatomy, patient sex × anatomy, modality/contrast, Findings↔Impression negation, placeholders, out-of-scale units, and orphan figure references, with an inline alert strip, exact-term `Locate`, and persisted `Confirm`/`Undo`; (2) **Keyboard-first reporting** end-to-end including Lightbox (`Ctrl/Cmd+Shift+V`, `Z`/`W`/`I`/`0`), checks (`Ctrl/Cmd+Shift+L`), and post-sign `Next unread` (`Alt+→`); (3) **Operations** (`pnpm dev:local`, PHI-safe structured JSON request logging, `x-request-id`, `Server-Timing`, `@vercel/functions` custom metrics, error boundaries, Playwright E2E, CI).

## Left Out & Next Steps

Omitted intentionally: DICOM pixel/window-level rendering, LLM Impression drafting, revision timeline drawer, full offline IndexedDB queue, and authentication. With another day, I would add an append-only `report_revisions` history table, an IndexedDB offline queue feeding into the `409` conflict banner on reconnect, and post-signature addenda.

## Working With Coding Agents

Agents followed tracked guidelines (`AGENTS.md`, `REACT_COMPONENT_ARCHITECTURE.md`) across a design spec and atomic TDD tasks, verified with real Postgres tests, live Playwright visual/WCAG AA audits, and an independent read-only review subagent.

**Where I steered/corrected agent output:** I rejected the initial generic split-screen UI and directed a reading-room redesign with generated concept mockups (Dark PACS studio + Light toggle, formal letterhead, live scout preview), introduced `REACT_COMPONENT_ARCHITECTURE.md` to enforce TSX/hook/utils separation, and expanded the deterministic checker into non-accusatory advisory verification. Our reviewer subagent also caught subtle edge cases (`MAX_JSON_DEPTH = 12` rejecting 2-level TipTap lists and `KeyImageNodeView` controls staying active right after signing), which we fixed with regression tests.

---

All rights reserved to Walter Berchez.
