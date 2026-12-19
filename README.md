# Radiology Reporting Workspace

**Live app:** https://radpair-reporting-workspace.vercel.app

A full-stack radiology reporting workspace built with Next.js (App Router, strict TypeScript), React 19, TipTap/ProseMirror, Drizzle ORM, and PostgreSQL (Neon in production, Docker locally).

## Running Locally

```bash
pnpm install
pnpm dev:local   # ensures .env.local, starts Postgres 16 in Docker, pushes schema, seeds 10 studies -> http://localhost:3000
```

Verify with `pnpm typecheck && pnpm lint && pnpm test` (52 unit + real PostgreSQL API tests) and `pnpm build && pnpm test:e2e` (8 Playwright Chromium flows). CI runs in `.github/workflows/ci.yml`; `pnpm db:reset` restores seeded data.

## Decisions & Trade-offs

- **Stack:** Single-repo TypeScript (Next.js + Drizzle + PostgreSQL) shares Zod schemas across client and server with zero contract drift, real ACID transactions across Docker/CI/Neon, and one-command startup.
- **Key images (place, move, delete safety):** Reports persist as a validated TipTap JSON AST (never raw HTML) with an atomic `keyImage` node (`{ imageId, caption }`) in an isolating `topBlock` group excluded from lists. Images place via click, drag-and-drop to exact coordinates, or `Ctrl/Cmd+Shift+K`, and move via drag handle, arrows, or `Alt+↑`/`Alt+↓`. `Backspace`/`Delete` next to a figure selects rather than deletes it; explicit removal supports `Ctrl+Z` without removing the study image.
- **Two-tab conflicts:** Optimistic concurrency (`WHERE study_id = $1 AND version = $2 AND status <> 'signed'`) returns `409` + `latestReport`, paired with `BroadcastChannel` sync. The stale tab keeps local edits, pauses autosave, and offers `Load latest`, `Keep my draft` (`Copy my draft` if signed elsewhere), and a line/image `Compare` diff.
- **Narrow windows & ergonomics:** Default Dark PACS mode pairs an obsidian film rail with a low-glare slate sheet (`#242E3D` / `#F8FAFC`) plus a persisted Light toggle (`#FFFFFF`). Desktop (`>=1024px`) adds a left rail and live 2×2 scout preview; split-screen (`640–1023px`) docks a collapsible ribbon (`I`) and Status Rail; mobile (`<640px`) switches `Report`/`Images` tabs with `100dvh` modals.
- **API & validation:** Three normalized tables (`studies`, `study_images`, `reports`). `/api/studies*` enforces `Content-Type` (`415`), streaming `128 KB` limit (`413`), iterative depth `<= 18` & prototype-key checks (`400`), Zod + image-ownership checks (`422`), and server-first signed immutability (`409 REPORT_SIGNED`) — never `500`.
- **Go further:** (1) Zero-LLM **Clinical Verification Engine** (laterality, distant anatomy, sex × anatomy, modality/contrast, Findings↔Impression negation, placeholders, out-of-scale units, orphan `Figure N` refs) with inline strip, exact-term `Locate`, and persisted `Confirm`/`Undo`; (2) **Keyboard-first reporting** including Lightbox (`Ctrl/Cmd+Shift+V`, `Z`/`W`/`I`/`0`), checks (`Ctrl/Cmd+Shift+L`), and post-sign `Next unread` (`Alt+→`); (3) **Operations** (`pnpm dev:local`, PHI-safe JSON logs, `x-request-id`, `Server-Timing`, `@vercel/functions` metrics, error boundaries, E2E, CI).

## Left Out & Next Steps

Omitted intentionally: DICOM pixel windowing, LLM Impression drafting, revision timeline UI, offline IndexedDB queue, multi-language i18n (translating UI without calibrated multi-language clinical dictionaries would add rough edges), and auth. With another day, I would add append-only `report_revisions` keyed on `version`, an IndexedDB offline queue feeding into the `409` banner on reconnect, and post-signature addenda.

## Working With Coding Agents

- **Splitting & verifying:** Conventions live upfront in `AGENTS.md` (invariants, validation limits, verification gates) and `REACT_COMPONENT_ARCHITECTURE.md` (TSX / hook / pure-utils separation). Work progressed in atomic TDD slices verified via live Postgres API tests, adversarial payloads, Playwright Chromium flows (two-tab conflicts, keyboard-only reporting), dual-theme WCAG AA audits, and an independent read-only review subagent.
- **Where I rejected and corrected agent output:**
  1. **Clinical blind spot caught live:** Typing *"Right knee, with pain and problems"* in `MRI Brain` raised no alert because the agent scoped checks strictly to unilateral left/right laterality. I steered a broader advisory engine (*"confirm this is intended"*, never accusatory) pinned by a zero-false-positive test across all seeded studies.
  2. **Generic UI & dark-room ergonomics:** I rejected the initial SaaS-style split view, drove a concept-led PACS reading-room redesign (scout preview, formal letterhead, Lightbox tools), and during dark/mobile review replaced the glaring white sheet with low-glare slate (`#242E3D`) and fixed modals touching mobile viewport edges with `100dvh` scroll bounds.
  3. **ProseMirror & backend edge cases:** Review and E2E caught `MAX_JSON_DEPTH = 12` blocking nested TipTap lists, ProseMirror's `MutationObserver` reverting DOM `Locate` highlights (fixed via a native `Decoration.node` plugin), `TrailingNode` mutating reports on open, and `KeyImageNodeView` staying editable immediately after signing.

---

All rights reserved to Walter Berchez.
