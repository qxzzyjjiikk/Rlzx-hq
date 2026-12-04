# RLZX HQ

**RLZX TEAM** · An OpenCode-based AI coding workspace.

The shared Web/Desktop interface now includes RLZX branding, light/dark themes, a sidebar-oriented layout, a conversation-first welcome, real prompt starters and mobile-specific spacing/touch targets. It retains the existing OpenCode engine, provider connections, tools and workspace controls.

- [Thinking activity sheet](docs/REASONING_ACTIVITY.md)
- [Measured performance changes and limits](docs/PERFORMANCE.md)
- [UI implementation and verification limits](docs/UI_IMPLEMENTATION.md)
- [Server button: Chrome and mobile access](docs/SERVER_ACCESS.md)
- [Coding harness extension: installation, real checks and limits](docs/HARNESS_ENHANCEMENTS.md)
- [Session memory and compaction limits](docs/MEMORY.md)
- [Engineering upgrade plan and acceptance criteria](docs/ENGINE_UPGRADE_PLAN.md)
- [Progress and known baseline issues](docs/PROGRESS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Upstream instructions and license](README.md)

Use the repository's pinned Bun `1.4.4` toolchain and lockfile. Web: `bun run --cwd packages/app build`. Desktop: follow the existing CLI-first build in `packages/desktop/script/build.ts`; do not substitute a published CLI when validating a local change.

The current artifacts are development source builds. Windows packaging, visual browser/device acceptance, team isolation and the remaining RLZX roadmap are tracked separately. This repository does not claim a production-ready team service or superiority over upstream without benchmarks.

Upstream OpenCode is MIT-licensed; its license and attribution are retained.
