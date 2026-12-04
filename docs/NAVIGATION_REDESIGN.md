# RLZX HQ shared navigation and settings

Status: **Completed for shared UI source and live Web preview; Partial for native release acceptance**.

## Behavior

The Desktop renderer and Web use the same `@opencode/app` components. The desktop-width sidebar has an explicit, persistent Settings button at its foot, including configurations where project navigation is disabled. It opens the real existing Settings route. On phones the branded menu button opens a full-height left drawer with New Session, Server, MCP, Tools, Skills, Agents, recent sessions, Home, Settings and Help. The Agents action still uses the existing platform-aware folder picker; it does not create a multi-agent team.

Mobile Settings has a branded toolbar and a two-column chooser containing all twelve existing categories. Selecting a category changes the native route and renders its actual controls. Desktop Settings retains its larger sidebar navigation with matching RLZX branding and design tokens. The layout adapts to the viewport; it is shared behavior and visual identity, rather than a second disconnected mobile implementation. The native password-connection screen also displays RLZX identity.

## Source and compatibility

- `packages/app/src/shell/titlebar/titlebar.tsx`: permanent desktop Settings action, phone header and drawer; original routes/actions remain authoritative.
- `packages/app/src/shell/titlebar/mobile-tabs-machine.ts` and its existing test file: defer tool/dialog opening until the drawer closes, with reopen/dispose cancellation.
- `packages/app/src/shell/mobile-drawer.tsx`: optional left placement, existing bottom placement remains default.
- `packages/app/src/settings/navigation.tsx`: branded Settings and real category chooser, retaining search, disabled state and preload behavior.
- `packages/app/src/rlzx/navigation.css` (imported by `rlzx.css`): scoped presentation and touch sizing.
- `packages/app/src/servers/connect/screen.tsx` and `runtime/i18n/{en,th}.ts`: owned branding and labels.

No public API, generated client, database, model selection, token budget or tool permission was changed. Actual third-party provider names and errors remain truthful. OpenCode license and attribution remain in place. The screenshot's free-tier version rejection is a separate provider/runtime issue; this navigation work does not claim to fix it or hide the message.

## Verification

Raw commands, dates and exit codes are in [navigation-evidence](navigation-evidence/).

- 21 focused tests passed (drawer transition/action contracts and server state/URL contracts).
- Official application TypeScript passed. Root lint passed with existing repository warnings.
- Web production build passed. Electron main/preload/shared renderer source build also passed on retry after reclaiming obsolete generated build outputs and bounding build concurrency/heap. The first attempt exited -9 under memory pressure; both records are retained. No running service was stopped to build it. The existing desktop main/preload bundle syntax verifier passed.
- Real Chromium integration passed at 390×844 touch/mobile and 1440×1000 desktop. It signed into the actual backend, opened the left menu, opened Server after the drawer closed, enumerated all 12 settings categories, switched Appearance/Providers, and used the persistent desktop Settings button then Models. Zero browser page errors and zero provider prompts.
- Public HTTPS returned byte-identical latest built HTML, unauthenticated API 401 and authenticated API 200. TLS verification stayed enabled; backend PID was unchanged. A separate UI proxy serves assets and forwards native authentication rather than injecting credentials. Old asset requests fall back to the previous embedded build for already-open tabs.
- Canonical `bun run check` is **not green**: filtered installation lacks `@cloudflare/workers-types`, `@tsconfig/node22` and `gray-matter` in excluded service packages. See `rlzx-navigation-check.log`; checks were not bypassed.
- The required headed strobe comparison is **Blocked** by `NoPresentSource` / missing DISPLAY. No performance improvement is claimed.
- Physical iPhone/Safari, packaged Windows installer and a native desktop GUI interaction have not been tested. WebSocket terminal traffic was forwarded by the proxy but was not separately end-to-end exercised in this navigation smoke. The native installer and bundled CLI were not rebuilt by this renderer-only command.

## Previews

- [Phone menu](navigation-evidence/mobile-menu.png)
- [Phone Settings categories](navigation-evidence/mobile-settings.png)
- [Desktop Settings](navigation-evidence/desktop-settings.png)

## Live preview operation

The base URL is stored in the private runtime's `tunnel-public.json`. Refresh that existing URL for the latest UI; a spent pairing link cannot be reused. Browser authentication remains native and required. UI proxy 4173 forwards to the existing engine 4096. The temporary preview has not implemented team isolation, quotas or production deployment and must not be presented as those deliverables. Never publish `access.json`, databases, session files or tunnel credentials in source archives.
