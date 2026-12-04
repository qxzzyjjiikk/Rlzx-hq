# RLZX HQ memory

## 2026-12-02 — source-linked project notes

The existing session behavior below remains the default. `remember`, `recall`, `forget` and `clear-memory` now also accept `scope: "project"` for the current workspace's private project notes. Remember requires an evidence `path` and optionally `kind: "note" | "decision" | "error"`. A SHA-256 source fingerprint and origin Session are stored; recall marks changed/missing sources stale. Both note and source reads reject common credential patterns and use native read permissions. Every claim remains **unverified** even when its source hash is current.

Project notes are retrieved only on explicit recall, capped at 64 notes of 2 KiB each; recall has a 1024–16384 UTF-8 byte budget, default 6000. If the next whole note cannot fit, increase the budget rather than repeatedly requesting the same offset. Project notes survive their origin Session's deletion; remove them with explicit project forget/clear. There is no per-member/team ACL or semantic verification engine. See [runtime progress](HARNESS_RUNTIME_PROGRESS.md) for evidence and remaining gates.

## Original session notes

RLZX HQ now keeps a small set of explicit session notes in OpenCode's persistent plugin KV (SQLite). The notes survive a context summary and plugin reload. They are **scoped to the current workspace and session**; `recall` cannot ask for another session's notes. The memory body is loaded only on demand, not added to every model request.

The existing `rlzx` tool accepts these actions:

| Action | Input | Result |
| --- | --- | --- |
| `remember` | `text` (1–2048 UTF-8 bytes) | Save or refresh one note; returns its SHA-256 ID |
| `recall` | optional `query`, `offset`, `limit` (1–10, default 5) | Search current-session notes and return a small page |
| `forget` | `id` | Delete one note |
| `clear-memory` | none | Delete all notes in the current session |

There can be at most 64 notes per session. Duplicate text reuses one ID. The tool rejects common credential patterns and does not log note bodies, but this check is not a guarantee against every secret format. Notes are labeled **unverified agent notes**; check them against the user's latest request and current files before acting. Session deletion also requests note cleanup through the native `session.deleted` event. If that event stream is unavailable, use `clear-memory` before deleting the session.

OpenCode still stores normal session history and performs context compaction when the chosen model's window fills. This feature **does not change the compaction threshold or prove fewer compactions**. Its purpose is to keep a small number of important requirements and decisions retrievable after compaction without repeating all notes in every prompt. Earlier chat is still limited by the model's context window. Shared member/team memory still requires identity and access control, which this release does not have; project notes above belong to the same workspace owner.

Source: `packages/rlzx-harness/src/memory.ts` and `src/index.ts`. Focused tests: `src/memory.test.ts` and `packages/core/test/plugin/rlzx-harness.test.ts`.
