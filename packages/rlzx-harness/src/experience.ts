import type { Plugin } from "@opencode/plugin"
import { Schema } from "effect"
import { relative, resolve } from "node:path"
import { createEvidence, namespace } from "./evidence"
import { digest, snapshot } from "./repository"
import { credential, readSource, sourceInfo } from "./source"

const Proposal = Schema.Struct({
  id: Schema.String,
  text: Schema.String,
  state: Schema.Literal("pending-review"),
  createdAt: Schema.Number,
  source: Schema.Struct({ path: Schema.String, hash: Schema.String }),
  evidence: Schema.Struct({
    fingerprint: Schema.String,
    generation: Schema.String,
    outcome: Schema.String,
    checks: Schema.Array(Schema.Struct({ id: Schema.String, status: Schema.String, attempts: Schema.Number })),
  }),
})
type Proposal = typeof Proposal.Type
type Evidence = Awaited<ReturnType<ReturnType<typeof createEvidence>["report"]>>
type Authorize = (files: readonly string[]) => Promise<void>
const decode = Schema.decodeUnknownSync(Proposal)

/** A review inbox, never executable knowledge. Native KV owns durability and isolation. */
export function createExperience(root: string, storage: Plugin.Context["storage"]) {
  let queue = Promise.resolve()
  const prefix = (session: string) => `${namespace(root, session)}/experience/`
  const all = async (session: string) => {
    const result = await storage.scan({ prefix: prefix(session), limit: 65 })
    if (result.next || result.entries.length > 64) throw new Error("Experience inbox exceeds its 64-proposal limit")
    return result.entries
      .map((entry) => decode(entry.value))
      .sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id))
  }
  return {
    async propose(
      session: string,
      text: string,
      path: string,
      report: () => Promise<Evidence>,
      authorize: Authorize,
      signal?: AbortSignal,
    ) {
      signal?.throwIfAborted()
      const value = text.trim()
      if (!value || Buffer.byteLength(value) > 2048) throw new Error("Experience proposal must be 1–2048 UTF-8 bytes")
      if (credential.test(value)) throw new Error("Experience may contain a credential; remove it first")
      const observed = await report()
      if (!("fresh" in observed) || !observed.fresh || !["passed", "failed", "inconsistent"].includes(observed.status))
        throw new Error(
          "Experience requires fresh, complete, settled, observed verification evidence; prepare and run real checks first",
        )
      const checks = observed.checks.filter((check) => ["passed", "failed", "inconsistent"].includes(check.status))
      if (!checks.length) throw new Error("No observed verification result supports this proposal")
      const info = await sourceInfo(root, path)
      await authorize([info.file])
      const source = await readSource(root, path, signal)
      const latest = await report()
      if (
        !("fresh" in latest) ||
        !latest.fresh ||
        latest.sourceFingerprint !== observed.sourceFingerprint ||
        latest.evidenceGeneration !== observed.evidenceGeneration ||
        latest.status !== observed.status
      )
        throw new Error("Verification evidence changed while preparing the experience; retry after review")
      const proposal: Proposal = {
        id: digest(`${value}\0${source.hash}\0${observed.evidenceGeneration}`),
        text: value,
        state: "pending-review",
        createdAt: Date.now(),
        source: { path: relative(root, info.file), hash: source.hash },
        evidence: {
          fingerprint: observed.sourceFingerprint,
          generation: observed.evidenceGeneration,
          outcome: observed.status,
          checks: checks.map((check) => ({ id: check.id, status: check.status, attempts: check.attempts })),
        },
      }
      const write = queue.then(async () => {
        signal?.throwIfAborted()
        const existing = await storage.get(prefix(session) + proposal.id)
        if (!existing && (await all(session)).length >= 64)
          throw new Error("Experience inbox is full; remove reviewed proposals first")
        if (!existing) await storage.set(prefix(session) + proposal.id, proposal)
        return {
          proposal: existing ? decode(existing) : proposal,
          activation: "disabled; independent review required outside this tool",
        }
      })
      queue = write.then(
        () => undefined,
        () => undefined,
      )
      return write
    },
    async list(session: string, budget = 6000, offset = 0, authorize?: Authorize, signal?: AbortSignal) {
      if (!Number.isInteger(budget) || budget < 1024 || budget > 16_384 || !Number.isInteger(offset) || offset < 0)
        throw new Error("Experience list requires a 1024–16384 byte budget and offset >= 0")
      const proposals = await all(session)
      const current = await snapshot(root, signal)
      const results = []
      for (const proposal of proposals.slice(offset, offset + 10)) {
        signal?.throwIfAborted()
        const info = await sourceInfo(root, proposal.source.path).catch(() => undefined)
        if (info) await authorize?.([info.file])
        // An unavailable source cannot justify exposing its linked text without checking the saved path.
        if (!info) {
          await authorize?.([resolve(root, proposal.source.path)])
        }
        const source = info ? await readSource(root, proposal.source.path, signal).catch(() => undefined) : undefined
        signal?.throwIfAborted()
        results.push({
          ...proposal,
          stale:
            !current.complete ||
            current.fingerprint !== proposal.evidence.fingerprint ||
            source?.hash !== proposal.source.hash,
        })
      }
      const output = {
        scope: "current-session-only",
        trust:
          "Agent-proposed claims, pending independent review. Test outcomes do not prove the proposed causal explanation.",
        activation: "disabled; proposals are never injected, installed as Skills, or executed",
        total: proposals.length,
        proposals: results,
        nextOffset: offset + results.length < proposals.length ? offset + results.length : null,
        budgetBytes: budget,
      }
      while (Buffer.byteLength(JSON.stringify(output)) > budget && results.length) {
        results.pop()
        output.nextOffset = offset + results.length
      }
      if (offset < proposals.length && !results.length)
        throw new Error("Experience budget cannot fit the next whole proposal; increase it")
      return output
    },
    async forget(session: string, id: string) {
      if (!/^[a-f0-9]{64}$/.test(id)) throw new Error("Experience ID must be a SHA-256 hex digest")
      const write = queue.then(async () => {
        const found = await storage.get(prefix(session) + id)
        if (found) await storage.remove(prefix(session) + id)
        return { removed: found !== undefined }
      })
      queue = write.then(
        () => undefined,
        () => undefined,
      )
      return write
    },
    async clear(session: string) {
      const write = queue.then(async () => {
        const proposals = await all(session)
        for (const proposal of proposals) await storage.remove(prefix(session) + proposal.id)
        return { removed: proposals.length }
      })
      queue = write.then(
        () => undefined,
        () => undefined,
      )
      return write
    },
  }
}
