import type { Model } from "@opencode/plugin"
import { Schema } from "effect"
import { credential } from "./source"

const Text = Schema.String.check(Schema.isMaxLength(4000))
const TaskNode = Schema.Struct({
  id: Schema.String,
  dependsOn: Schema.Array(Schema.String).check(Schema.isMaxLength(32)),
})
export const TaskRequest = Schema.Struct({
  objective: Text,
  criteria: Schema.optionalKey(Schema.Array(Text).check(Schema.isMaxLength(16))),
  files: Schema.optionalKey(Schema.Array(Schema.String).check(Schema.isMaxLength(128))),
  tasks: Schema.optionalKey(Schema.Array(TaskNode).check(Schema.isMaxLength(32))),
})
export type TaskRequest = typeof TaskRequest.Type
export type Mode = "flash" | "standard" | "deep" | "mission"
type CatalogModel = Pick<Model.Info, "capabilities" | "limit">

/** Declared facts and transparent heuristics, not an inference call or a second task scheduler. */
export function assessTask(input: TaskRequest) {
  const text = input.objective.trim()
  if (!text || Buffer.byteLength(text) > 4000) throw new Error("Objective must be 1–4000 UTF-8 bytes")
  const criteria = [...new Set(input.criteria ?? [])]
  const files = [...new Set(input.files ?? [])]
  const tasks = input.tasks ?? []
  if (criteria.length > 16 || files.length > 128 || tasks.length > 32)
    throw new Error("Task exceeds the criteria, file or dependency limit")
  for (const value of [...criteria, ...files])
    if (!value.trim() || Buffer.byteLength(value) > 512) throw new Error("Task items must be 1–512 UTF-8 bytes")
  if (credential.test(JSON.stringify(input))) throw new Error("Task may contain a credential; remove it first")
  const ids = new Set(tasks.map((item) => item.id))
  if (ids.size !== tasks.length || tasks.some((item) => !/^[\w-]{1,64}$/.test(item.id)))
    throw new Error("Dependency task IDs must be unique, 1–64 letters, digits, underscores or hyphens")
  if (tasks.some((item) => item.dependsOn.length > 32 || item.dependsOn.some((id) => !ids.has(id))))
    throw new Error("Dependency references an unknown task or exceeds its limit")
  const remaining = new Map(tasks.map((item) => [item.id, new Set(item.dependsOn)]))
  const stages: string[][] = []
  while (remaining.size) {
    const ready = [...remaining]
      .filter(([, dependencies]) => dependencies.size === 0)
      .map(([id]) => id)
      .sort()
    if (!ready.length) throw new Error("Task dependency cycle detected")
    stages.push(ready)
    for (const id of ready) remaining.delete(id)
    for (const dependencies of remaining.values()) for (const id of ready) dependencies.delete(id)
  }
  const risks = [
    {
      name: "data-or-remote-change",
      pattern: /\b(deploy|publish|migration|delete|drop|force.push)\b|เผยแพร่|ลบข้อมูล|ย้ายฐานข้อมูล/iu,
    },
    {
      name: "runtime-or-permission",
      pattern:
        /\b(permission|authentication|isolation|sandbox|concurrency|deadlock)\b|สิทธิ์|ยืนยันตัวตน|แยกพื้นที่|ทำงานพร้อมกัน/iu,
    },
    {
      name: "architecture-or-recovery",
      pattern:
        /\b(architect\w*|refactor|recovery|crash|multi.agent|repository.wide)\b|สถาปัตยกรรม|กู้คืน|หลายเอเจนต์|ทั้งโปรเจกต์/iu,
    },
  ]
    .filter((risk) => risk.pattern.test(text))
    .map((risk) => risk.name)
  const trivial =
    /\b(typo|spelling|rename|comment|label|colour|color)\b|คำผิด|เปลี่ยนชื่อ|เปลี่ยนสี|ข้อความปุ่ม/iu.test(text)
  const mode: Mode =
    tasks.length >= 8 || stages.length >= 4
      ? "mission"
      : risks.length || files.length > 4 || tasks.length > 2
        ? "deep"
        : trivial && files.length <= 1 && tasks.length === 0
          ? "flash"
          : "standard"
  return {
    method: "declared scope and lexical risk hints; not measured task difficulty",
    mode,
    risks,
    declaredFiles: files,
    dependencyStages: stages,
    parallelExecutionAuthorized: false,
    acceptance: criteria.map((criterion) => ({ criterion, status: "not_verified" })),
    missing: criteria.length ? [] : ["No acceptance criteria supplied; establish them before complex work."],
    workflow:
      mode === "flash"
        ? ["inspect relevant source", "edit", "verify relevant behavior"]
        : [
            "inspect implementation",
            "confirm acceptance criteria",
            "use native plan/goals if needed",
            "implement",
            "verify",
            "review evidence",
          ],
    execution:
      "Advisory only. Native agents, goals, permissions, retries and model selection remain authoritative. Dependency stages do not launch agents or grant concurrency.",
  }
}

/** Only advertised catalog fields. Do not expose settings, headers or credentials. */
export function capabilityProfile(
  model?: CatalogModel,
  selected?: { providerID: string; id: string; variant?: string },
) {
  return {
    selected: selected
      ? { providerID: selected.providerID, id: selected.id, ...(selected.variant ? { variant: selected.variant } : {}) }
      : null,
    source: model
      ? "native model catalog, not an empirical quality benchmark"
      : "selected model capability information unavailable",
    tools: model?.capabilities.tools ?? null,
    freeform: model?.capabilities.freeform ?? [],
    input: model?.capabilities.input ?? [],
    output: model?.capabilities.output ?? [],
    limits: model
      ? { context: model.limit.context, input: model.limit.input ?? null, output: model.limit.output }
      : null,
    editing: "Native tool/model policy selects the editing format; this profile does not override it.",
  }
}

/** Budget only newly requested RLZX data. No transcript/instruction pruning or token-limit override. */
export function contextBudget(mode: Mode, model?: CatalogModel, explicit?: number) {
  if (explicit !== undefined && (!Number.isInteger(explicit) || explicit < 1024 || explicit > 16_384))
    throw new Error("Context budget must be 1024–16384 UTF-8 bytes")
  const requested = { flash: 3000, standard: 6000, deep: 12_000, mission: 16_000 }[mode]
  const window = model && model.limit.context > 0 ? model.limit.context : undefined
  const input = model?.limit.input && model.limit.input > 0 ? model.limit.input : window
  // A response byte is a conservative sizing unit, not a tokenizer or remaining-window measurement.
  const allowance = input
    ? Math.max(1024, Math.floor((window ? Math.min(input, Math.max(0, window - model!.limit.output)) : input) / 8))
    : 6000
  return {
    bytes: explicit ?? Math.min(requested, allowance),
    basis:
      explicit !== undefined
        ? "explicit caller budget"
        : input
          ? "task mode and advertised model limits"
          : "task mode with unknown-model ceiling",
    mode,
    unit: "UTF-8 response bytes, including metadata; not an exact token count or total Session quota",
    preserved:
      "Original messages, instructions, tool schemas, selected model and native compaction limits are unchanged.",
  }
}
