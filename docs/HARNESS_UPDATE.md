# RLZX HQ source update

This is a cumulative **source overlay** for OpenCode `2.4.1`, commit `f25b09005e1b1559146e1bd164284c6ec8599959`. It includes the earlier RLZX UI, fonts, icon, sidebar, activity indicators and free-cloud configuration, plus the harness extension. It is not a complete upstream checkout, an installed desktop binary or a standalone HTML demo.

Use a fresh checkout of that exact upstream commit, preserve its MIT license, and extract the overlay at its repository root. Review conflicts before applying it to an existing edited checkout; do not reset or overwrite user changes. `RLZX_OVERLAY_MANIFEST.json` in the archive lists included file hashes. Dependencies, private local configuration, credentials and build caches are excluded.

Use Bun `1.4.4` and the included lockfile. On a sufficiently provisioned machine, run `bun install --frozen-lockfile`, then `bun run packages/cli/script/rlzx-harness-setup.ts`. To enable the extension in another selected project, append `--workspace /absolute/path/to/project`; keep this RLZX source directory available because setup uses a local plugin package URL. It does not automatically enable the extension for every folder or alter the selected model/provider budgets.

Optional free-cloud setup is described in [FREE_CLOUD_MODELS](FREE_CLOUD_MODELS.md). It requires a provider API key through the native Providers interface. No key is included. The free router is not a fixed model for performance comparisons.

Run extension tests and official checks from their package directories:

```sh
cd packages/rlzx-harness
bun run test
bun run typecheck:tsc
cd ../core
bun run script/test.ts test/plugin/rlzx-harness.test.ts test/plugin/promise-tool.test.ts test/plugin/promise-tool-cancel.test.ts
bun run typecheck:tsc
cd ../cli
bun run typecheck:tsc
cd ../..
bun run check
```

Build the shared Web app with `bun run --cwd packages/app build`. Follow the existing CLI-first desktop build in `packages/desktop/script/build.ts` for a full desktop source build. The harness source has separately passed bundling and real source-built server activation; a new portable installer with automatic extension delivery has not been produced.

Actual validation, installation scope, remaining baseline failures and outstanding benchmark/deployment gates are in [HARNESS_ENHANCEMENTS](HARNESS_ENHANCEMENTS.md) and [PROGRESS](PROGRESS.md). Do not expose the current backend as a production multi-user service before the team authorization/isolation work is complete.
