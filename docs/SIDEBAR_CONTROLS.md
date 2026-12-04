# RLZX HQ sidebar controls

The left sidebar now groups Projects, Models, MCP, Tools, Skills and Agents.

| Button | Actual action |
| --- | --- |
| MCP | Opens Settings → Extensions → MCPs. |
| Tools | Opens OpenCode's existing command search, including available workspace/tool commands. |
| Skills | Opens Settings → Extensions → Skills. |
| Agents | Opens the platform-aware directory picker and starts a new draft in the selected directory. |

`packages/app/src/rlzx/sidebar-actions.ts` owns the RLZX shortcuts. `packages/app/src/shell/titlebar/titlebar.tsx` renders the existing SidebarAction buttons. Labels use the typed English i18n source. The Agents button reuses the existing directory picker, server/project registration and draft APIs. Cancellation does not open a draft; failed project registration uses the existing error reporting. No execution is submitted by selecting a folder.

The browser flow verifies four visible buttons, real command search, selected Skills/MCP tabs, picker cancellation and selection of a real temporary folder followed by a draft in that workspace. It uses an isolated authenticated source-built backend with the latest built web UI. No mocked server or model prompt is used.

| Verification | Result |
| --- | --- |
| App TypeScript | Passed |
| Root lint | Passed, existing warnings retained |
| Web production build | Passed |
| Electron source build | Passed |
| Real browser sidebar/folder flow | Passed; six checks, zero page errors, zero model prompts |

Evidence is in `docs/ui-sidebar-evidence/`. Web and Electron source builds passed; native installation is tracked separately. The Windows/macOS native picker and installers have not been exercised by this Linux browser check. This change targets the left desktop sidebar; the existing mobile navigation is unchanged. Agents selects a single-agent workspace; it does not add team orchestration.

A screenshot-readiness check initially used the visible capitalization “Build”; the DOM text is “build” with CSS capitalization. The check now waits for the stable accessible “Choose agent” button, and the final ready-state browser run passes. The failed harness run is retained alongside the passing result.
