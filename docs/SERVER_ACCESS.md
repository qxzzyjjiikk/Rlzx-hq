# RLZX HQ browser and phone access

Status: **Completed in the shared UI and Linux source-built Web/server bundle**. A Server button appears in the left sidebar beside the existing workspace tools; phones get a direct Server button in the top bar. The Thai label is “เซิร์ฟเวอร์”. Windows installer and physical-phone acceptance are not established by the Linux browser tests.

## Use

1. Open **Server / เซิร์ฟเวอร์**.
2. Select a server address. **This computer only** means localhost/loopback; use it in Chrome on the same computer. For a phone, choose a network address reachable from that phone through the same Wi-Fi, VPN or an existing secure tunnel.
3. Copy the URL or choose **Open in browser**. This uses the operating system's default browser; paste the URL into Chrome if it is not your default.
4. To sign another browser in without transferring the saved server password, choose **Create sign-in link**, then open or copy that link. It uses the upstream short-lived, single-use pairing API. The browser receives an HTTP-only session cookie. A used or expired link requires a new one.
5. **Refresh addresses** reads the current connection again; **Manage servers** opens the existing server settings.

Only the authenticated current endpoint and addresses actually returned by `server.info` appear. The feature does not invent a public URL, open a firewall, configure Wi-Fi/router forwarding or change a running server's bind address. If the only address is localhost, the phone cannot reach it. On a managed native service, the existing CLI setting `opencode service set hostname 0.0.0.0` enables listening on network interfaces; use the CLI supplied with RLZX HQ on the host computer and understand that changing service settings may restart that service. Native authentication must remain enabled. The feature itself never runs that command or restarts an existing app/server. For internet access, use the existing secure remote-access facility or a properly authenticated deployment; LAN addresses do not become public links.

## Implementation

- [Sidebar actions](../packages/app/src/rlzx/sidebar-actions.ts) opens the new [server dialog](../packages/app/src/rlzx/server-dialog.tsx) for the current server. Desktop/mobile entry points live in [titlebar](../packages/app/src/shell/titlebar/titlebar.tsx).
- [State machine](../packages/app/src/rlzx/server-machine.ts) handles loading, failure/retry, endpoint selection, pairing, expiry and disposal. Obsolete results and duplicate pending pairing requests cannot replace the current state. A changed connection is rejected before pairing until addresses are refreshed.
- The existing authenticated SDK calls `server.info` and `server.pair`; no new backend, protocol or generated client APIs were introduced. Existing backend authentication and cookie redemption are preserved.
- The existing address validator excludes credentials/query secrets and unsafe schemes. Wildcard bind addresses are not shown as usable links. Raw passwords/tokens never appear in the URL panel. Pairing codes remain only in component state and disappear on expiry, refresh or close.
- Copy uses the existing shared clipboard implementation, including its fallback for non-secure HTTP LAN origins. URL selection, close and retry remain usable without a successful clipboard write.
- The dialog uses existing theme tokens and fits a 390px browser viewport. Thai copy is provided for this explicitly requested button and its new panel.

## Verification and limits

18 unit checks passed: 11 new URL/state-machine contracts and 7 existing pairing-parser regressions. Official application TypeScript, root lint, production Web build and a Linux x64 source-built CLI with the latest embedded Web UI passed. Targeted lint reports no findings in the new RLZX modules. Full-monorepo baseline limitations remain in [progress](PROGRESS.md).

An isolated real authenticated source-built backend verified: sidebar and mobile navigation, actual advertised network URLs, no automatic pairing-code request, clipboard content, explicit pairing creation, opening a new browser to exchange the code for a cookie, authenticated API access from that browser, 401 on a spent code, read-error retry, no page errors, mobile viewport fit and Thai labels on a touch-enabled mobile Chromium context. The freshly compiled embedded Web UI also exposed the new Server button after the sign-in redirect. No AI prompt was sent and no existing user server was restarted. A local test-only authenticated proxy served the separately built frontend for the first window; the sign-in window used the real server directly. That proxy is test infrastructure, not shipped authentication behavior.

Raw commands, logs and screenshots are in [server-access-evidence](server-access-evidence/). Screenshot addresses and spent codes belong to the stopped disposable test server; they are not deployment links. Actual access from a separate physical phone, firewall/router configuration, public DNS/TLS, packaged Windows installation and production multi-user isolation remain separate acceptance gates. The initial isolated-network test encountered the execution environment's proxy and a missing mobile navigation entry; the proxy was bypassed only in the test process, the mobile entry was added, and the final native browser test passed.
