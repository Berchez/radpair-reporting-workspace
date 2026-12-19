# Agent Guidelines

This document defines the engineering standards and domain invariants for coding agents working in this repository.

## Core Domain Invariants

Every change to the backend, database schema, or frontend editor must preserve these guarantees:

1. **Signed reports are immutable.**
   - Once a report's status is `signed`, it is strictly read-only.
   - The server must reject any mutation (content edit, key image change, caption edit, or status transition) on a signed report with a clear `409 Conflict` (or `403`/`422` where appropriate) response — never rely solely on UI disabled states.

2. **Never silently lose work or overwrite another tab.**
   - Autosave must run continuously without requiring manual save triggers and always surface explicit state (`Saved`, `Saving`, `Failed to save`).
   - Failed saves must preserve local edits in the editor and display actionable error details.
   - Concurrent edits across multiple tabs/clients must use optimistic concurrency control (e.g., monotonic version/revision check) so stale writes are rejected with `409 Conflict` rather than silently overwriting newer state.
   - Reloading the page must restore the exact report content and exact inline position and captions of all key images.

3. **Strict server-side validation — never crash with `500`.**
   - Validate all request params, bodies, payload sizes, content types, and JSON nesting depth on the server.
   - Malformed JSON, invalid field types, oversized payloads, or deeply nested structures must return deterministic `400` / `413` / `422` responses with structured, user-actionable error messages — never unhandled `500` errors.

4. **Real database persistence.**
   - All reads and mutations flow through the backend API backed by a real database (never in-memory stores or flat files).

## Frontend & UX Standards

- Use TypeScript and React with clean, predictable state boundaries.
- Design for clinical clarity and daily high-throughput use by radiologists: high legibility, disciplined visual hierarchy, aligned controls, consistent spacing, and graceful adaptation to narrow viewports.
- Avoid generic SaaS/AI template aesthetics (decorative cards, unnecessary badges, vague copy, or scattered animations).
- Keep error, empty, conflict, and offline/save-failure states direct and actionable.

## Verification & Testing Standards

- Write meaningful automated tests covering the most critical invariants: API validation (including malformed, oversized, and deeply nested inputs), signed-report immutability, optimistic concurrency / conflict rejection, and end-to-end persistence.
- Run tests, typechecks, and linters before finishing any task.
- Verify interactive flows in a real browser (including reload restoration, two-tab conflict handling, and simulated save failures).

## Documentation Hygiene

- Keep `README.md` concise (one page maximum) and accurate to the live implementation.
- Update this file when stack choices, commands, or architectural conventions are finalized.
