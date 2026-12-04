# Verification evidence migration and rollback

No database schema or public protocol changes. The plugin stores new preparations under generation `rlzx-evidence-v2` derived from the source fingerprint. Existing v1 plans report unknown overall freshness. Run `rlzx prepare`, execute the supplied exact command/workdir pairs, then `rlzx report`; old passes cannot be carried forward as fresh v2 evidence. Existing history is retained.

Reload the plugin through the existing application lifecycle to use changed source. No running user service was restarted by this increment. Windows packaging is not delivered here.

Rollback only the FS-001 hunks in `packages/rlzx-harness/src/evidence.ts` and its added tests/script if necessary, preserving earlier user modifications. The pre-change evidence/repository/checks/impact sources are in the phase evidence archive. Do not use a whole-worktree reset. Reverting the repair restores the reproduced integrity defect. No files edited by agents or users are rolled back by this change.
