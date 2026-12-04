# Current UI preview

Actual local Chromium captures of the built RLZX HQ web app, connected to an isolated authenticated source-built backend through a localhost-only preview proxy. No model prompts were submitted.

- Desktop: 1440 × 1000 CSS pixels, dark mode.
- Mobile: 390 × 844 CSS pixels at 2× pixel scale, touch/mobile emulation, dark mode.
- Screen: new-session welcome with the supplied icon, desktop sidebar and responsive mobile composer/navigation.
- Captures: `/workspace/rlzx-preview/rlzx-desktop.png` and `/workspace/rlzx-preview/rlzx-mobile.png`.
- Metadata: `/workspace/rlzx-preview/capture.json`.

The shared desktop-control tool failed during setup; the project’s installed Playwright and local Chromium captured the real app instead. The preview proxy’s response compression was corrected before the final captures. Temporary runtime credentials were kept out of screenshots.

This verifies the captured welcome layout. Installed Windows/macOS appearance, physical mobile keyboard behaviour and conversation/tool/diff interactions remain pending.
