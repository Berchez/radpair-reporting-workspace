# Radiology Reporting Workspace

**Live app:** https://radpair-reporting-workspace.vercel.app

A clinical radiology reporting workspace built with Next.js (App Router, TypeScript strict), React 19, TipTap (ProseMirror), Drizzle ORM, and PostgreSQL (Neon in production, Docker locally). Includes a keyboard-navigable study worklist, rich-text report editor with inline key images, trustworthy autosave with multi-tab conflict protection, server-enforced immutable signing, and a deterministic zero-LLM clinical verification engine.

## Running Locally

```bash
pnpm install
pnpm dev:local     # creates .env.local, starts Postgres 16 via Docker, pushes schema, seeds 10 studies, starts http://localhost:3000
```

Verification: `pnpm typecheck && pnpm lint && pnpm test` (46 unit + PostgreSQL API tests) and `pnpm build && pnpm test:e2e` (8 Playwright Chromium end-to-end flows). CI runs the full suite on pushes to `main`/`feat/*` and pull requests in `.github/workflows/ci.yml`.

## Design Decisions

- **Stack (Full-stack TypeScript on Next.js + Drizzle + PostgreSQL):** Single repository with shared Zod validation schemas across client and API (zero contract drift), ACID PostgreSQL transactions across Docker/CI/Neon, one-command local startup, and fast iteration across front end and back end.
- **Key image placement & movement:** Stored as a custom atomic TipTap block node (`keyImage` with validated `{ imageId, caption }`, never raw HTML). Placed via three paths: click `Insert` (film rail, enlarged Lightbox, or toolbar picker), drag-and-drop from the film rail into exact document coordinates (plus drag handle reordering), or keyboard (`Ctrl/Cmd+Shift+K` picker; `Alt+↑`/`Alt+↓` or inline buttons to move).
- **Deleting text around a key image:** `keyImage` is an isolating top-level block (`topBlock` group, excluded from list items by schema). Pressing `Backspace` at the start of a paragraph below (or `Delete` at the end above) selects the key image block instead of silently deleting it; explicit removal supports `Ctrl+Z` undo and never deletes the source study image.
- **Two-tab conflict resolution:** Optimistic concurrency in PostgreSQL (`UPDATE reports ... WHERE study_id = $1 AND version = $2 AND status <> 'signed'`) returns `409 Conflict` with `latestReport`, complemented by same-browser `BroadcastChannel` sync. The stale tab preserves its local edits, pauses autosave, and displays an inline banner with `Load latest`, `Keep my draft` (omitted in favor of `Copy my draft` if signed in the other tab), and `Compare` (line- and key-image-level diff).
- **Narrow window layout:** Grounded in a radiology reading room — calibrated Dark Reading-Room PACS default with a Light/Dark Swiss Clinical theme toggle, split worklist with live 2×2 scout preview, overlay PACS filmstrip, formal clinical document letterhead, and Lightbox zoom/window-level/invert tools. Desktop (`>=1024px`) uses a left film rail; split-screen windows (`640–1023px`) dock a collapsible horizontal filmstrip ribbon (`I` shortcut) and two-tier Status Rail; compact widths (`<640px`) switch cleanly between `Report` and `Images` tabs.
- **API & data model:** Three normalized tables (`studies`, `study_images`, `reports` with `jsonb` TipTap AST, `status`, `version`, `signed_at`). REST routes under `/api/studies` enforce `Content-Type` (`415`), streaming `128 KB` limit (`413`), iterative JSON depth `<= 18` & prototype-key checks (`400`), and strict Zod + image-ownership checks (`422`) — never returning `500` on invalid input.
- **Go further:** (1) Deterministic **Clinical Verification Checks** (zero LLM) flagging laterality, distant anatomy/body-part, patient-sex anatomy, modality/contrast, Findings↔Impression negation contradictions, and unreplaced placeholders/completeness notes with interactive `Locate` highlighting and per-item `Confirm`/`Undo`; (2) **Keyboard-first reporting** from worklist to signed report without touching the mouse (`?` shortcut guide); (3) **Operations** (one-command `pnpm dev:local`, Playwright Chromium E2E, GitHub Actions CI).

## Left Out & Next Steps

Intentionally omitted: DICOM parsing/window-level canvas rendering, LLM Impression drafting, revision history diff drawer, full offline IndexedDB sync queue, and multi-user authentication. With another day, I would add an append-only `report_revisions` audit timeline leveraging `version`, an IndexedDB offline draft queue feeding into the `409` reconciliation banner on reconnect, and a post-signature addendum workflow.

## Working With Coding Agents

Work was guided by tracked instruction files (`AGENTS.md` and `REACT_COMPONENT_ARCHITECTURE.md`), structured into a design spec followed by 14 atomic TDD tasks (schema → validation/laterality → PostgreSQL API → UI components → E2E/CI → deployment) and verified with real database tests, browser screenshots, and an independent read-only code review subagent.

**Where I corrected/steered agent output:** I rejected the initial generic split-screen wireframe and directed a two-pass visual redesign tailored to radiology reading rooms (dark diagnostic film rail, collapsible narrow ribbon, two-tier Status Rail), and introduced `REACT_COMPONENT_ARCHITECTURE.md` to enforce strict TSX/hook/utils separation. Our independent reviewer also caught subtle edge cases — including `MAX_JSON_DEPTH = 12` rejecting valid 2-level nested TipTap lists with marks and `KeyImageNodeView` controls staying interactive immediately upon signing before reload — which we pinned with regression tests and fixed before deployment.

---

All rights reserved to Walter Berchez.
