# RLZX HQ supplied app icon

## Completed

- Preserved the user's 1254 × 1254 JPEG byte-for-byte in `packages/app/src/rlzx/icon.jpg`.
- Replaced the initial R mark with that image in the shared app brand component. Vite imports the asset, so its URL follows web base paths and desktop bundling.
- Replaced web favicon ICO, 180px Apple touch icon, and 192/512px PWA icons. Removed the obsolete R SVG favicon.
- Replaced the existing PNG, ICO and ICNS desktop assets across dev, beta and prod, including the macOS Icon Composer image and Dock PNG. Existing platform sizes and packaging paths are retained.
- Added `script/rlzx-icons.py` for reproducible size/format conversion using Python 3 and Pillow. Original artwork and colours are retained.

Asset decoding, dimensions, source SHA-256, ICO frames and ICNS/Dock correspondence are recorded in [assets.json](ui-icon-evidence/assets.json).

## Verification

| Check | Result |
| --- | --- |
| Web icon build, base-path and HTTP integration | 8 passed |
| Existing desktop packaging configuration contracts | 22 passed |
| App TypeScript | Passed |
| Root lint | Passed, existing warnings retained |
| Standalone web production build | Passed |
| Electron source build with beta assets | Passed |
| Decoded asset validation | 158 assets passed |
| Built web/Electron brand image | Exact original JPEG bytes in both bundles |
| Desktop copied icon resources | Exact match to beta source assets |

Exact commands, return codes and build logs are in `docs/ui-icon-evidence/`.

## Acceptance still pending

Native Windows/macOS/Linux installation and installed icon rendering have not been tested. macOS system icon styles and padding need visual acceptance. This change prepares native assets; it does not deliver signed platform installers or reconfigure upstream application identifiers/update feeds.

The CLI binary bundled by the desktop build is the previous source-built reading release. Its embedded web UI predates this icon change. The new standalone web output and Electron renderer contain this icon; rebuild the CLI before distributing a combined release.
