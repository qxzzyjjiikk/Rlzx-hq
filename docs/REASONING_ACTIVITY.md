# RLZX HQ reasoning activity sheet

Status: **Completed in shared UI source; native installer and live-model acceptance unverified**.

Compact reasoning rows now open a rounded activity sheet. Phones use a bottom sheet; wider windows use the existing large dialog preset. Both timeline renderers use `components/reasoning-activity.tsx`, retaining lazy native Markdown rendering and the existing full/inline reasoning preference.

The content comes exclusively from the provider-supplied reasoning part. Paragraphs receive visual bullet/rail styling; they are not AI-generated summaries or verified tool executions. Actual tools retain their existing execution rows. A one-second UI clock runs only for active reasoning with a supplied start timestamp. Completed duration uses the supplied completion timestamp and does not keep growing. Missing timestamps produce no invented duration; missing reasoning text displays an explicit unavailable message. No model request, extra token budget or inference parameter was added.

The native dialog stack owns focus, dismissal and lifecycle. Closing returns focus without scrolling; removing/changing the source row closes its own sheet. Full reasoning still renders inline when selected. The new `sheet` variant is implemented in the shared UI dialog, keeping size policy in its owning component and preserving other dialog variants.

## Files

- `packages/session-ui/src/components/reasoning-activity.tsx` and `.css`
- `packages/session-ui/src/message/message-content.tsx`
- `packages/session-ui/src/timeline-next/tools/thought.tsx`
- `packages/ui/src/overlays/dialog/dialog.{tsx,css}`
- `packages/ui/src/i18n/en.ts`, `th.ts`
- Owning browser keeper: `component-tests/reasoning-activity.spec.ts`, with the existing lazy-render keeper in `basic-tool.spec.ts` updated for the portal.

The Thai completed title follows the exact phrasing in the user's supplied localized screenshot and the existing Thai duration translations. New unsupported phrases use the existing English fallback. No locale-specific branching was added.

## Verification and limits

687 unit tests passed, with two existing skips. Application official TypeScript and root lint passed. Eleven browser component checks passed, covering touch layout, desktop resizing, lazy content, live/frozen timing, full preference, missing data, focus restoration and removal of the source row. The five new browser scenarios also passed ten repeats (50 cases). Final Web and Electron main/preload/shared-renderer source builds passed, as did the desktop bundle syntax verifier. This is not a packaged Windows installer.

Initial verification caught a forbidden experimental-story import, CSS specificity/Markdown wrapper styling, and a test querying an aria-hidden background control. These were corrected without disabling boundary tests or bypassing checks. The initial repetition timed out on that test query; the final query explicitly includes the hidden fixture control to simulate host-driven row removal.

Canonical root `bun run check` remains non-green because the filtered installation lacks Node/@tsconfig and gray-matter dependencies in other monorepo packages. The headed strobe timeline comparison is blocked by missing DISPLAY (`NoPresentSource`). No frame-rate improvement, native Windows installation or live-model trial is claimed. Browser screenshots use labelled supplied-message fixtures and make zero AI requests.

Evidence and previews: [reasoning-evidence](reasoning-evidence/). No application/backend was restarted.
