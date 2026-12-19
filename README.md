# Radiology Reporting Workspace

**Live app:** https://radpair-reporting-workspace.vercel.app — Next.js (strict TS), React 19, TipTap, Drizzle ORM, PostgreSQL.

## Running Locally

```bash
pnpm install && pnpm dev:local   # Docker Postgres 16, schema push, 10 studies -> http://localhost:3000
```

Verify: `pnpm typecheck && pnpm lint && pnpm test` (52 unit + Postgres API tests) and `pnpm build && pnpm test:e2e` (8 Playwright flows). CI in `.github/workflows/ci.yml`; `pnpm db:reset` reseeds.

## Decisions & Trade-offs

- **API & schema:** `studies`, `study_images`, `reports` sharing Zod schemas client/server. `/api/studies*` enforces `415`, `128 KB` limit (`413`), depth `<= 18` & prototype checks (`400`), image ownership (`422`), and server-first signed immutability (`409`) — never `500`.
- **Key images & deletion:** Atomic TipTap `keyImage` node (validated JSON AST, no HTML) in an isolating `topBlock` group outside lists; placed via click, drag, or `Ctrl/Cmd+Shift+K`, moved via drag/arrows/`Alt+↑↓`. Adjacent `Backspace`/`Delete` selects instead of deleting (`Ctrl+Z` safe, keeps study image).
- **Two-tab conflicts:** Optimistic `version` lock (`409` + `latestReport`) plus `BroadcastChannel`. Stale tabs keep edits, pause autosave, and offer `Load latest`, `Keep my draft` (`Copy` if signed), and `Compare` diff.
- **Narrow windows:** Dark PACS default pairs a dark rail with a low-glare slate sheet (`#242E3D`) + Light toggle (`#FFFFFF`); desktop adds a 2×2 scout preview, `640–1023px` docks a collapsible ribbon (`I`), and `<640px` uses `Report`/`Images` tabs with `100dvh` modals.
- **Go further:** Zero-LLM **Clinical Verification Engine** (8 advisory rule families, inline alerts, exact-term `Locate`, persisted `Confirm`/`Undo`); **Keyboard-first** flow (Lightbox `Z`/`W`/`I`/`0`, `Alt+→` next unread); **Operations** (`pnpm dev:local`, PHI-safe JSON logs, `x-request-id`, `Server-Timing`, metrics, error boundaries, E2E, CI).

## Left Out & Next Steps

Omitted: DICOM windowing, LLM Impression, revision history, offline queue, i18n (UI translation without calibrated clinical dictionaries adds rough edges), and auth. Next: `report_revisions` history, IndexedDB offline queue into `409` reconciliation, and addenda.

## Working With Coding Agents

`AGENTS.md` and `REACT_COMPONENT_ARCHITECTURE.md` guided atomic TDD slices verified via Postgres API tests, adversarial payloads, Playwright E2E, WCAG AA audits, and an independent review subagent.

- **Clinical blind spot:** Typing *"Right knee"* in `MRI Brain` raised no alert (agent checked only `left`/`right`); I steered a broader advisory engine (*"confirm this is intended"*) pinned by a zero-false-positive test across all seeded studies.
- **UI & ergonomics:** Rejected the generic SaaS split view for a PACS redesign, swapped the glaring dark-mode white sheet for slate (`#242E3D`), and fixed mobile modals touching viewport edges with `100dvh` bounds.
- **Editor & backend bugs:** Review/E2E caught `MAX_JSON_DEPTH = 12` blocking nested lists, `MutationObserver` reverting DOM `Locate` highlights (moved to `Decoration.node`), `TrailingNode` mutating on open, and `KeyImageNodeView` staying editable after signing.

---
All rights reserved to Walter Berchez.
