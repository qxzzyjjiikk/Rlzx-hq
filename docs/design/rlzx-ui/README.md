# RLZX HQ UI redesign (design only)

Approved mockups for the Desktop/Web app (`packages/app`). Nothing here is wired into the app yet; implementation follows
the plans in this folder's history once each part is approved.

## Decisions

- **Layout and interaction** follow the Claude mobile app pattern, with RLZX HQ branding (no Claude logo or name).
- **Icons:** `icons/icon-set.html` — 42 glyphs in 7 groups (thinking, files, code, terminal, web, helpers/RLZX, status).
  Deep two-stop gradient tiles ("B1 deep"), two-tone white glyphs (solid primary, 50% secondary, cut-outs in the tile
  colour). Regenerate with `python3 icons/generate.py`. Red is reserved for errors.
- **Activity motion:** three orbiting dots that pinch together and spread (`motion/orbit-spinner.mp4`), coloured by the
  kind of work, beside a light text sweep; a still pose for reduced motion. In the app this must be one element painted
  from a pre-baked APNG mask like `packages/ui/src/components/spinner.tsx`, not per-dot CSS animation.
- **Tool calls:** steps appear one by one, finished steps turn grey with `›`, a running shell streams output under its
  row, and the turn collapses to one summary row that opens a step sheet and then a command/output detail with copy
  buttons (`motion/tool-call-flow.mp4`, `mockup/tool-call-flow.html`).

## Mockup screens (`mockup/screen-N.png`, source `mockup/rlzx-ui-mockup.html`)

| # | Screen | # | Screen |
| --- | --- | --- | --- |
| 1 | Model sheet | 11 | Chat, AI answering |
| 2 | Effort | 12 | Chat, answer done |
| 3 | More models | 13 | Web search running |
| 4 | Tool summary sheet | 14 | Search detail sheet |
| 5 | Command detail | 15 | Search done + sources |
| 6 | Background tasks | 16 | Tool colour palette (superseded by the icon set) |
| 7 | Sidebar | 17 | Orbit spinner |
| 8–9 | Settings (from avatar) | 18–19 | Thin outline icons (rejected, kept for reference) |
| 10 | Chat, empty |  |  |

Screens 13–17 still use the earlier tile icons; the icon set above replaces them when implemented.
