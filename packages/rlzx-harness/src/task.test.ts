import { expect, test } from "bun:test"
import { Model, Provider } from "@opencode/plugin"
import { assessTask, capabilityProfile, contextBudget } from "./task"

test("assessment validates real declared dependencies and leaves criteria unverified", () => {
  const input = {
    objective: "Refactor the runtime without losing permissions",
    criteria: ["Existing integration tests pass", "Existing integration tests pass"],
    tasks: [
      { id: "verify", dependsOn: ["edit"] },
      { id: "edit", dependsOn: ["inspect"] },
      { id: "inspect", dependsOn: [] },
    ],
  }
  const before = structuredClone(input)
  const result = assessTask(input)
  expect(result.mode).toBe("deep")
  expect(result.dependencyStages).toEqual([["inspect"], ["edit"], ["verify"]])
  expect(result.acceptance).toEqual([{ criterion: "Existing integration tests pass", status: "not_verified" }])
  expect(result.parallelExecutionAuthorized).toBe(false)
  expect(input).toEqual(before)
  expect(() => assessTask({ objective: "fix", tasks: [{ id: "a", dependsOn: ["missing"] }] })).toThrow("unknown")
  expect(() =>
    assessTask({
      objective: "fix",
      tasks: [
        { id: "a", dependsOn: ["b"] },
        { id: "b", dependsOn: ["a"] },
      ],
    }),
  ).toThrow("cycle")
  expect(() =>
    assessTask({
      objective: "fix",
      tasks: [
        { id: "a", dependsOn: [] },
        { id: "a", dependsOn: [] },
      ],
    }),
  ).toThrow("unique")
})

test("task modes are transparent hints, support Thai, and enforce input boundaries", () => {
  expect(assessTask({ objective: "แก้คำผิดในข้อความปุ่ม", files: ["src/button.ts"] }).mode).toBe("flash")
  expect(assessTask({ objective: "ปรับสิทธิ์เพื่อกู้คืน Session" }).mode).toBe("deep")
  expect(assessTask({ objective: "Add a function" }).mode).toBe("standard")
  expect(assessTask({ objective: "Add a function" }).missing).toHaveLength(1)
  expect(
    assessTask({
      objective: "Build",
      tasks: Array.from({ length: 8 }, (_, i) => ({ id: `stage${i}`, dependsOn: i ? [`stage${i - 1}`] : [] })),
    }).mode,
  ).toBe("mission")
  expect(() => assessTask({ objective: "ก".repeat(1334) })).toThrow("4000")
  expect(() => assessTask({ objective: "" })).toThrow("Objective")
  expect(() => assessTask({ objective: "password=exampleSecret" })).toThrow("credential")
  expect(() => assessTask({ objective: "fix", criteria: ["x".repeat(513)] })).toThrow("512")
})

test("native capability projection excludes secrets and never infers quality from model names", () => {
  const model = Model.Info.default(Provider.ID.make("test"), Model.ID.make("best-model-ever"))
  const info = {
    ...model,
    headers: { authorization: "private-secret" },
    settings: { apiKey: "private-secret" },
    capabilities: { tools: false, input: ["text"], output: ["text"] },
  }
  const ref = Model.Ref.make({ providerID: model.providerID, id: model.id })
  expect(capabilityProfile(info, ref)).toMatchObject({ selected: ref, tools: false, input: ["text"], freeform: [] })
  expect(JSON.stringify(capabilityProfile(info, ref))).not.toContain("private-secret")
  expect(capabilityProfile(undefined, ref)).toMatchObject({ selected: ref, tools: null, limits: null })
})

test("adaptive budgets cover modes, unknown catalogs, small windows and explicit overrides", () => {
  const model = {
    ...Model.Info.default(Provider.ID.make("test"), Model.ID.make("model")),
    limit: { context: 128_000, output: 8192 },
  }
  expect(contextBudget("flash", model).bytes).toBe(3000)
  expect(contextBudget("deep", model).bytes).toBe(12_000)
  expect(contextBudget("mission", model).bytes).toBe(14_976)
  expect(contextBudget("deep").bytes).toBe(6000)
  expect(contextBudget("flash").bytes).toBe(3000)
  expect(contextBudget("deep", { ...model, limit: { context: 0, input: 16_384, output: 2048 } }).bytes).toBe(2048)
  expect(contextBudget("deep", { ...model, limit: { context: 8192, input: 4096, output: 2048 } }).bytes).toBe(1024)
  expect(contextBudget("flash", model, 16_384).bytes).toBe(16_384)
  expect(() => contextBudget("standard", model, 1023)).toThrow("budget")
})
