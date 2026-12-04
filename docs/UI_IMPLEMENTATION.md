# RLZX HQ interface implementation

## Screenshot typography refinement

The user's subsequent mobile screenshot is the visual reference for the response reading treatment: dark background, serif Thai/Latin body text, thin framed tables, and a capsule-like composer. The text shown inside that screenshot is not application sample content or a requested engine feature.

The app now self-hosts **Source Serif 4** for Latin and **Noto Serif Thai** for Thai as a Unicode-ranged reading family. Unmodified upstream fonts and their SIL Open Font License notices are included under `packages/app/public/assets/rlzx-reading`; `SOURCES.json` pins the Google Fonts commit and font/license hashes. No proprietary Claude font was downloaded or claimed.

Response Markdown uses an 18px reading size with 1.75 desktop / 1.8 mobile line height, natural Thai spacing, thin table borders and stronger first-column labels. Interface chrome stays sans; code and terminal roles are preserved. This narrowly extends the typography roles for the supplied reference rather than making tool menus serif. An explicit UI font choice in Settings also overrides the reading face, and clearing that choice restores the reference treatment. No new persisted setting or schema migration is introduced.

Both Web and Desktop renderer HTML preload the shared reading assets. The mobile composer has rounder corners and a circular real submit/stop control, with existing keyboard docking and authorization unchanged. Font glyph coverage was checked for representative Thai letters, tone marks and Latin text; physical-device shaping, layout and streaming-scroll/performance acceptance still require visual QA when browser control is available.

The UI work was authorized after Phase Zero. This is a working-tree implementation on the existing OpenCode foundation, not the completion of all RLZX intelligence/team roadmap features.

## Direction and implementation

The reference is Claude's restrained, conversation-centred experience: left navigation, generous composing space, progressive disclosure and a mobile drawer. Public references: [Claude overview](https://claude.com/product/overview), [getting started](https://support.claude.com/en/articles/8114491-get-started-with-claude) and [desktop/web/mobile overview](https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile). No private Claude source, credentials, logos or proprietary assets were obtained. The reference image CDN returned 403; this is an adaptation, not a verified pixel-identical copy of the signed-in Claude UI.

- **Identity:** RLZX HQ / RLZX TEAM in the application title, landing page, sidebar, desktop renderer menu, About description and manifest. The user's supplied ghost icon now replaces the initial R monogram in the app, web/PWA and native desktop asset sets; see [icon delivery](APP_ICON.md). Existing provider-service names and upstream license/trademark notices remain truthful.
- **Navigation:** a 264px, resizable sidebar is the default for new preferences. Saved horizontal layouts remain supported. Real shortcuts open the existing Projects, Models and Extensions settings; Skills & MCP shares the real Extensions surface. The footer opens the actual About page, not a fake user account.
- **Start screen:** a quieter welcome and a 760px composing measure replace the animated OpenCode wordmark ornament. Existing decorative game implementation files remain in the repository, but their welcome-screen entry is replaced. Project selection, worktrees, uploads, provider tips and the real composer remain connected.
- **Prompt starters:** Explore, Plan and Fix populate the existing draft controller and restore editor focus. They do not submit automatically, switch permission modes or invoke an API. Existing attachment-preserving draft actions are reused; users retain the model/mode controls and Send decision.
- **Theme:** a separate `rlzx-hq` theme uses the existing resolver. Dark surfaces use `#141414`, `#1C1C1C`, `#262626`, red actions `#DC2626`, and readable text. Light mode uses warm neutral surfaces. The existing appearance chooser and saved/custom themes remain available. Primary red-button styling is restricted to the RLZX theme.
- **Mobile:** below 768px, the welcome uses narrow-screen spacing and a vertical starter list with 44px targets. Existing drawers, composer keyboard docking, safe-area handling and actual model/file/settings controls remain in place. No fixed viewport screenshot or fake phone frame is used as the application.

Implementation lives in [RLZX components/styles](../packages/app/src/rlzx/), [new-session view](../packages/app/src/new-session/view.tsx), [existing titlebar](../packages/app/src/shell/titlebar/titlebar.tsx) and [the RLZX theme](../packages/ui/src/theme/themes/rlzx-hq.json). No Core, Protocol, Server, provider runtime or database migration is changed by this UI work.

## Verification

The [UI evidence index](ui-evidence/README.md) records exact commands, durations, exit codes and logs, including early setup/test failures and corrected runs.

- Application unit + browser-condition DOM tests: **2,871 + 383 passed**. These are Bun/Happy DOM suites, not a real Chromium/mobile-device test.
- Official application TypeScript check: **passed**.
- Repository lint: **passed**, with upstream warnings retained in the log.
- RLZX contrast and existing theme resolver tests: **17 passed**. Both variants meet the tested AA ratios for primary, secondary and accent text; white primary-action text also passes. This is not a full WCAG certification.
- Channel/base-path icon build and HTTP asset tests: **8 passed**, including icon dimensions and emitted assets.
- Web/embedded Linux CLI build: **passed** with preview label `0.0.0-rlzx-hq-ui`.
- Desktop source-bundle result and artifact hashes are recorded in the UI evidence at handoff. This is not a Windows installer/signing/interaction claim.

No dependency or lockfile change was required. The earlier baseline MCP/CLI process-lifecycle failures are not fixed or hidden by this UI work.

## Verification limits

This managed environment did not offer the required browser-control tool for visual QA. Following the managed Sites workflow, no preview server or alternative browser-control path was started for screenshots. Consequently, live desktop/mobile layouts, drawer interactions, virtual-keyboard behaviour and pixel alignment still need real-browser review. No UI screenshots, live preview, Windows acceptance result or measured performance improvement is claimed.

Strobe was not installed, so no strobe performance result is reported. Theme, layout and navigation presentation changed; the session runner and timeline implementation did not. Retain the existing performance gate for future session/timeline work.

Build outputs under `/dev/shm` are volatile development artifacts. Preserve the source and evidence, then rebuild on a provisioned machine for release packaging and Windows validation.

## Verification

| Check | Result | Evidence |
| --- | --- | --- |
| App unit and DOM-condition suites: 2,871 + 383 passes | Passed | [log](ui-evidence/rlzx-app-tests-final.log), [metadata](ui-evidence/rlzx-app-tests-final.json) |
| Official application TypeScript check | Passed | [log](ui-evidence/rlzx-app-typecheck-final.log), [metadata](ui-evidence/rlzx-app-typecheck-final.json) |
| Root lint | Passed | [log](ui-evidence/rlzx-lint.log), [metadata](ui-evidence/rlzx-lint.json) |
| Theme contrast/resolver tests: 17 passes | Passed | [log](ui-evidence/rlzx-theme-tests.log), [metadata](ui-evidence/rlzx-theme-tests.json) |
| Icon and manifest integration tests: 8 passes | Passed | [log](ui-evidence/rlzx-icon-tests-path.log), [metadata](ui-evidence/rlzx-icon-tests-path.json) |
| Linux CLI build with current embedded Web UI | Passed | [log](ui-evidence/rlzx-cli-build.log), [metadata](ui-evidence/rlzx-cli-build.json) |
| Electron source bundle and bundle verification | Passed | [log](ui-evidence/rlzx-desktop-build.log), [metadata](ui-evidence/rlzx-desktop-build.json) |
| Real authenticated engine + RLZX HTML/manifest + SSE; zero prompts | Passed | [log](ui-evidence/rlzx-engine-ui-smoke.log), [metadata](ui-evidence/rlzx-engine-ui-smoke.json) |

An initial app test caught the expected horizontal-default snapshot; it was updated to the intentional sidebar default, and a compatibility test confirms a saved horizontal preference is retained. The initial icon-test invocation omitted `./`; the explicit-path run passes. Earlier results remain in the evidence directory.

Both V1 and V2 theme resolvers were also exercised directly for light/dark variants, producing valid legacy CSS and 206 V2 tokens per mode. [Artifact identity](ui-evidence/artifacts.json) records the locally built CLI hash and matching desktop-bundled binary. The Web title/manifest integration smoke verified **RLZX HQ**, rather than checking only source strings.

## Remaining validation and release boundaries

- **Visual QA is blocked in this chat:** the managed environment has no callable computer/browser-control tool. No preview browser, screenshots, viewport assertions or signed-in Claude session inspection were performed. The mobile CSS is implemented, but physical phone/browser visual acceptance remains pending.
- `strobe` is not installed, so no before/after performance benchmark or speed claim is made. Session/timeline execution logic was not rewritten.
- Electron source bundling passed on Linux. Native icon files have subsequently been replaced with the supplied RLZX artwork. Windows installer, native app identifiers/updater feeds, code signing, installed icon appearance and Windows GUI/ConPTY validation remain separate release work. The shared desktop renderer uses the new app UI; this is not a Windows installer delivery.
- The welcome's animated upstream wordmark/playground entry was replaced by the focused RLZX welcome; the original decorative implementation files remain in the repository. Harness tools, permissions, provider adapters, sessions, terminal and workspace APIs were preserved.
- Phase Zero's MCP/CLI lifecycle failures and full-monorepo environment limitations remain recorded; this UI verification does not erase them. Team isolation and intelligence engines remain roadmap items.
- Build artifacts and selected generated caches are on `/dev/shm` because of disk limits. They are volatile and must be rebuilt after environment replacement. Source and logs remain under `/workspace/rlzx-hq`.

## Screenshot refinement verification

| Check | Result | Evidence |
| --- | --- | --- |
| App tests: 2,872 unit + 383 DOM-condition | Passed | [log](ui-reading-evidence/rlzx-reading-app-tests.log) |
| Application TypeScript | Passed | [log](ui-reading-evidence/rlzx-reading-typecheck.log) |
| Root lint | Passed | [log](ui-reading-evidence/rlzx-reading-lint.log) |
| Web assets and Linux CLI source build | Passed | [log](ui-reading-evidence/rlzx-reading-cli-build.log) |
| Electron source bundle | Passed | [log](ui-reading-evidence/rlzx-reading-desktop-build.log) |
| Authenticated engine, RLZX HTML/manifest and both pinned font files over HTTP | Passed | [log](ui-reading-evidence/rlzx-reading-engine-smoke.log) |

[Artifact/font validation](ui-reading-evidence/artifact-validation.json) confirms the desktop bundle includes the exact licensed fonts and the same locally built CLI. Glyph checks cover representative Thai tone marks and Latin text; no screenshot or physical-device shaping/performance result is claimed. Existing Phase Zero lifecycle failures and Windows/browser validation limitations remain open.
