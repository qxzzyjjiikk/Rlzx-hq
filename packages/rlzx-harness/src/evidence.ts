import type { Plugin } from "@opencode/plugin"
import { Schema } from "effect"
import { resolve } from "node:path"
import { digest, snapshot } from "./repository"
import { checks } from "./checks"

const Check = Schema.Struct({ id: Schema.String, kind: Schema.String, command: Schema.String, workdir: Schema.String, scriptHash: Schema.String })
const Plan = Schema.Struct({
  generation: Schema.String, fingerprint: Schema.String, complete: Schema.Boolean,
  checks: Schema.Array(Check), preparedAt: Schema.Number,
})
export type Plan = typeof Plan.Type
const Record = Schema.Struct({
  checkId: Schema.String, command: Schema.String, workdir: Schema.String,
  status: Schema.Literals(["running", "passed", "failed", "blocked", "unknown"]),
  startedAt: Schema.Number, updatedAt: Schema.Number,
  exit: Schema.optionalKey(Schema.Number), signature: Schema.optionalKey(Schema.String),
  shellID: Schema.optionalKey(Schema.String), outputPath: Schema.optionalKey(Schema.String),
  sourceFingerprint: Schema.optionalKey(Schema.String), sourceComplete: Schema.optionalKey(Schema.Boolean),
})
type Record = typeof Record.Type
const ShellInput = Schema.Struct({ command: Schema.String, workdir: Schema.optionalKey(Schema.String) })
const Metadata = Schema.Struct({
  status: Schema.optionalKey(Schema.String), exit: Schema.optionalKey(Schema.Number),
  shellID: Schema.optionalKey(Schema.String), signal: Schema.optionalKey(Schema.String),
  killed: Schema.optionalKey(Schema.Boolean), timeout: Schema.optionalKey(Schema.Boolean),
})
const MachineOutput = Schema.Struct({ outputPath: Schema.optionalKey(Schema.String) })
type Storage = Plugin.Context["storage"]
const sourceGeneration = (fingerprint: string) => digest(`rlzx-evidence-v2\0${fingerprint}`)

export function namespace(root: string, session: string) { return `workspace/${digest(root)}/session/${session}` }

export function createEvidence(root: string, storage: Storage) {
  const key = (session: string) => namespace(root, session)
  const readPlan = async (session: string) => {
    const value = await storage.get(`${key(session)}/plan`)
    return value === undefined ? undefined : Schema.decodeUnknownSync(Plan)(value)
  }
  const callKey = (session: string, generation: string, id: string) => `${key(session)}/calls/${generation}/${id}`

  return {
    async prepare(session: string, path: string, signal?: AbortSignal, changed: readonly string[] = []) {
      const found = await checks(root, path, changed)
      const state = await snapshot(root, signal)
      const previous = await readPlan(session)
      // Older records did not observe the source at command execution boundaries.
      const generation = sourceGeneration(state.fingerprint)
      const selected = [...new Map([
        ...(previous?.generation === generation ? previous.checks : []), ...found.checks,
      ].map((check) => [check.id, check])).values()]
      const plan = { generation, fingerprint: state.fingerprint, complete: state.complete, checks: selected, preparedAt: Date.now() }
      await storage.set(`${key(session)}/plan`, plan)
      return { ...plan, reason: found.reason, unavailable: state.unavailable, sourceUnchanged: state.complete }
    },
    async before(session: string, id: string, input: unknown) {
      const plan = await readPlan(session)
      if (!plan) return
      const value = Schema.decodeUnknownSync(ShellInput)(input)
      const check = plan.checks.find((check) => check.command === value.command.trim() && check.workdir === resolve(root, value.workdir ?? "."))
      if (!check) return
      const source = await snapshot(root)
      const now = Date.now()
      await storage.set(callKey(session, plan.generation, id), {
        checkId: check.id, command: check.command, workdir: check.workdir, status: "running", startedAt: now, updatedAt: now,
        sourceFingerprint: plan.fingerprint,
        sourceComplete: plan.complete && source.complete && source.fingerprint === plan.fingerprint,
      })
    },
    async after(session: string, id: string, outcome: {
      status: "completed" | "error"; metadata?: unknown; output?: unknown; content?: string; error?: string
    }) {
      const plan = await readPlan(session)
      if (!plan) return
      const path = callKey(session, plan.generation, id)
      const value = await storage.get(path)
      if (value === undefined) return
      const previous = Schema.decodeUnknownSync(Record)(value)
      if (outcome.status === "error") {
        await storage.set(path, { ...previous, status: "blocked", updatedAt: Date.now(), signature: digest(outcome.error ?? "tool failed") })
        return
      }
      const metadata = Schema.decodeUnknownSync(Metadata)(outcome.metadata ?? {})
      const output = Schema.decodeUnknownSync(MachineOutput)(outcome.output ?? {})
      const status = metadata.timeout || metadata.killed || metadata.signal || metadata.status === "timeout" || metadata.status === "killed" ? "failed" :
        metadata.status === "running" ? "running" :
        metadata.exit === 0 ? "passed" : metadata.exit !== undefined ? "failed" : "unknown"
      const source = await snapshot(root)
      const sourceComplete = previous.sourceComplete === true && source.complete && source.fingerprint === previous.sourceFingerprint
      const record: Record = {
        ...previous, status: status === "passed" && !sourceComplete ? "unknown" : status, sourceComplete, updatedAt: Date.now(),
        ...(metadata.exit !== undefined ? { exit: metadata.exit } : {}),
        ...(metadata.shellID ? { shellID: metadata.shellID } : {}),
        ...(output.outputPath ? { outputPath: output.outputPath } : {}),
        ...(status === "failed" ? { signature: digest(`${metadata.exit}\0${outcome.content ?? ""}`) } : {}),
      }
      await storage.set(path, record)
      if (metadata.shellID) await storage.set(`workspace/${digest(root)}/background/${metadata.shellID}`, { path })
    },
    async exited(id: string, exit: number | undefined, status: string) {
      const pointer = await storage.get(`workspace/${digest(root)}/background/${id}`)
      if (pointer === undefined) return false
      const { path } = Schema.decodeUnknownSync(Schema.Struct({ path: Schema.String }))(pointer)
      const value = await storage.get(path)
      if (value === undefined) return false
      const record = Schema.decodeUnknownSync(Record)(value)
      // Replayed terminal events cannot promote an unknown result after source restoration.
      if (record.status !== "running") return true
      const source = await snapshot(root)
      const sourceComplete = record.sourceComplete === true && source.complete && source.fingerprint === record.sourceFingerprint
      await storage.set(path, {
        ...record, status: status === "exited" && exit === 0 ? sourceComplete ? "passed" : "unknown" : "failed",
        sourceComplete, updatedAt: Date.now(),
        ...(exit !== undefined ? { exit } : {}),
      })
      return true
    },
    async report(session: string, healthy: boolean, signal?: AbortSignal) {
      const plan = await readPlan(session)
      if (!plan) return { status: "unprepared", checks: [], message: "Prepare verification before running checks; no pass has been inferred." }
      const state = await snapshot(root, signal)
      const records: Record[] = []
      let after: string | undefined
      do {
        const page = await storage.scan({ prefix: `${key(session)}/calls/${plan.generation}/`, after, limit: 200 })
        records.push(...page.entries.map((entry) => Schema.decodeUnknownSync(Record)(entry.value)))
        after = page.next
      } while (after && records.length < 2_000)
      const fresh = healthy && !after && plan.complete && state.complete && state.fingerprint === plan.fingerprint &&
        plan.generation === sourceGeneration(plan.fingerprint)
      const byCheck = new Map<string, Record[]>()
      for (const record of records) {
        const attempts = byCheck.get(record.checkId) ?? []
        attempts.push(record)
        byCheck.set(record.checkId, attempts)
      }
      const results = plan.checks.map((check) => {
        const attempts = (byCheck.get(check.id) ?? []).sort((a, b) => a.updatedAt - b.updatedAt)
        const latest = attempts.at(-1)
        const failures = attempts.filter((attempt) => attempt.status === "failed")
        const signatures = new Set<string>()
        const repeatedFailure = failures.some((failure) => {
          if (!failure.signature) return false
          if (signatures.has(failure.signature)) return true
          signatures.add(failure.signature)
          return false
        })
        // Concurrent calls can settle in the same millisecond. Derive from all observations rather than
        // mistaking a timestamp tie or a green rerun for a stable pass on unchanged source.
        const status = attempts.some((attempt) => attempt.status === "running") ? "running" :
          failures.length && attempts.some((attempt) => attempt.status === "passed") ? "inconsistent" :
          failures.length ? "failed" : attempts.some((attempt) => attempt.status === "unknown") ? "unknown" :
          attempts.some((attempt) => attempt.status === "blocked") ? "blocked" :
          attempts.length ? "passed" : "not_run"
        return {
          ...check, status, attempts: attempts.length,
          exits: [...new Set(attempts.flatMap((attempt) => attempt.exit === undefined ? [] : [attempt.exit]))],
          ...(latest?.outputPath ? { outputPath: latest.outputPath } : {}),
          failures: failures.length,
          repeatedFailure,
        }
      })
      const status = !fresh ? state.fingerprint !== plan.fingerprint ? "stale" : "unknown" :
        !results.length ? "no_checks_discovered" :
        results.some((check) => check.status === "inconsistent") ? "inconsistent" :
        results.some((check) => check.status === "failed" || check.status === "blocked") ? "failed" :
        results.some((check) => check.status === "running") ? "running" :
        results.some((check) => check.status !== "passed") ? results.some((check) => check.status === "passed") ? "partial" : "not_run" :
        "passed"
      return { status, fresh, checks: results, historyComplete: !after, trackingHealthy: healthy, unavailable: state.unavailable,
        sourceFingerprint: state.fingerprint, evidenceGeneration: plan.generation }
    },
  }
}
