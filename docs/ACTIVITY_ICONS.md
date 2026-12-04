# Activity icons and motion

## Implemented

| Work | Glyph | Active motion |
| --- | --- | --- |
| Read files, including grouped reads | Open book | Gentle tilt and fade |
| Run a command | Terminal | Soft opacity pulse |
| Reasoning | Brain | Gentle scale/opacity pulse |
| Search files or the web | Magnifier | Small scanning movement |

`ToolActivityIcon` in `packages/session-ui/src/components/` renders the glyph inside the existing `BasicTool` trigger. Grouped read rows reuse it. Both reasoning presentations now pass a brain glyph, and web search uses a magnifier. Existing legacy read/search glyph names map to their semantic counterparts without changing the execution API.

Animation uses only CSS opacity/transform, in a fixed 16px gutter. It follows existing `streaming`/`running` state; other tool statuses are static. No new execution timer, fake progress event or duplicate runtime state was added. Group headers select the active tool's glyph; when the agent is busy between finished tools, they show a brain instead of implying the completed file read is still running. OS `prefers-reduced-motion` and the app's `data-motion="reduce"` setting disable motion.

The terminal runner, permissions, tool execution, model providers and API schemas are unchanged. Pending-state rendering is tested; this does not introduce a new permission-status protocol.

## Verification

| Check | Result |
| --- | --- |
| Session UI unit suite | 687 passed, 2 existing skips |
| Basic tools, read grouping, shell and reasoning component checks | 28 passed |
| App TypeScript, including the changed dependency graph | Passed |
| Root lint | Passed with existing warnings |
| Standalone web production build | Passed |
| Electron source build | Passed |
| Headed strobe baseline | Blocked: `NoPresentSource`, no graphical display |

The component regression fails on the preceding UI because its four activity glyphs are absent, then passes with the implementation. It checks actual SVG glyphs, running/streaming browser animations, static completed/error/pending states, and both reduced-motion controls. A read-row truncation fixture was widened from 420px to 480px to retain its intended short-fits/long-overflows comparison after adding the fixed icon gutters; expansion and keyboard contracts still pass. An initial typecheck caught the tool schema's `name` field, corrected before the passing run.

The local component runner uses installed Chromium and disables Playwright's video option because its bundled ffmpeg is absent. Preview export uses system ffmpeg. No dependency was added to the application. The immutable logs include setup failures and the passing reruns in `docs/ui-activity-evidence/`.

## Preview and limits

`activity.gif` and `activity.mp4` in the evidence directory capture the actual production components driven by explicit test-fixture statuses: three seconds running, then one second completed. These are UI state demonstrations; they are not evidence of a model reading files, executing commands, thinking or searching. No provider prompt was submitted for this preview.

Physical mobile devices and installed Windows/macOS behaviour remain unverified. The animation is shared across web and desktop renderers. The strobe gate was attempted before production edits and refused the environment; no performance comparison or improvement is claimed. The desktop bundle still contains the preceding reading CLI build, whose embedded web UI must be rebuilt before a combined release, as documented in the icon delivery notes.
