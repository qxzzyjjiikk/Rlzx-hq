import { afterAll, beforeAll, expect } from "bun:test"
import { Agent } from "@opencode/schema/agent"
import { Agent as AgentService } from "@opencode/core/agent"
import { Model } from "@opencode/schema/model"
import { Provider } from "@opencode/schema/provider"
import { Session } from "@opencode/core/session"
import { SessionMessage } from "@opencode/schema/session-message"
import type { SessionHooks } from "@opencode/plugin/effect/session"
import { Plugin } from "@opencode/core/plugin"
import { PluginHooks } from "@opencode/core/plugin/hooks"
import { PluginHost } from "@opencode/core/plugin/host"
import { PluginPromise } from "@opencode/core/plugin/promise"
import { Tool } from "@opencode/core/tool"
import { Permission } from "@opencode/core/permission"
import { Workspace } from "@opencode/core/workspace"
import { Location } from "@opencode/core/location"
import { Bus } from "@opencode/core/bus"
import { Skill } from "@opencode/core/skill"
import { AbsolutePath } from "@opencode/core/schema"
import { SessionEvent } from "@opencode/core/session/event"
import { Money } from "@opencode/schema/money"
import { PersistentPty } from "@opencode/core/persistent-pty"
import { Shell } from "@opencode/core/shell"
import { ShellSelect } from "@opencode/core/shell/select"
import { ShellTool } from "@opencode/core/tool/plugin/shell"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { join } from "node:path"
import { Effect, Exit, Layer } from "effect"
import harness, { guidance } from "../../../rlzx-harness/src/index"
import { buildGuidance } from "../../../rlzx-harness/src/guidance"
import { toLLMMessages } from "@opencode/core/session/runner/to-llm-message"
import { DateTime } from "effect"
import { testEffect } from "../lib/effect"
import { makePluginTestLayer, PluginTestLayer } from "./fixture"
import { disabledPersistentPtyLayer } from "../fixture/persistent-pty"

// Default switches register four focused tools; each action lives in exactly one of them.
const toolByAction: Record<string, string> = {
  ...Object.fromEntries(["inspect", "paths", "symbols", "relations", "map", "clear-index", "retrieve"].map((action) => [action, "rlzx_explore"])),
  ...Object.fromEntries(
    ["remember", "recall", "forget", "clear-memory", "propose-experience", "experiences", "forget-experience"].map((action) => [action, "rlzx_memory"]),
  ),
  ...Object.fromEntries(["prepare", "report", "status"].map((action) => [action, "rlzx_verify"])),
  ...Object.fromEntries(["assess", "model-profile", "skill-search"].map((action) => [action, "rlzx_plan"])),
}
const toolFor = (action: unknown) => {
  const name = toolByAction[String(action)]
  if (!name) throw new Error(`No RLZX tool for action ${String(action)}`)
  return name
}

// Ablation switches are read at plugin setup; ambient RLZX_* values must not change what these tests measure.
const ambientSwitches = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.startsWith("RLZX_")))
beforeAll(() => {
  for (const key of Object.keys(ambientSwitches)) delete process.env[key]
})
afterAll(() => {
  Object.assign(process.env, ambientSwitches)
})

const it = testEffect(PluginTestLayer)
const permissionIt = testEffect(makePluginTestLayer(null))
const shellIt = testEffect(
  makePluginTestLayer(
    undefined,
    undefined,
    [PersistentPty.node.replace(disabledPersistentPtyLayer)],
    LayerNode.group([Shell.node, ShellSelect.node]),
  ),
)

permissionIt.live("RLZX cached AST and source honor real native relative and absolute deny policies", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const tools = yield* Tool.Service
    const location = yield* Location.Service
    const agents = yield* AgentService.Service
    const sessions = yield* Session.Service
    const sessionID = Session.ID.make("ses_real_read_policy")
    yield* sessions.create({
      id: sessionID,
      title: "Native code policy",
      location: Location.Ref.make({ directory: location.directory }),
    })
    yield* Effect.promise(() => Bun.write(join(location.directory, "dep.ts"), "export function privateFact() {}\n"))
    const rules = (resource?: string) =>
      agents.transform((editor) =>
        editor.update(Agent.ID.make("build"), (agent) => {
          agent.permissions = [
            { action: "*", resource: "*", effect: "allow" },
            ...(resource ? [{ action: "read", resource, effect: "deny" as const }] : []),
          ]
        }),
      )
    yield* rules()
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const registry = yield* tools.snapshot()
    let sequence = 0
    const invoke = (input: Record<string, unknown>) =>
      registry.execute({
        sessionID,
        agent: Agent.ID.make("build"),
        messageID: SessionMessage.ID.make("msg_real_read_policy"),
        call: { type: "tool-call", id: `policy_${sequence++}`, name: toolFor(input.action), input },
      })
    const requests = [
      { action: "map", budget: 16000 },
      { action: "symbols", path: "dep.ts" },
      { action: "relations", path: "dep.ts" },
      { action: "retrieve", query: "privateFact" },
    ]
    for (const request of requests) yield* invoke(request)
    for (const resource of ["dep.ts", join(location.directory, "dep.ts")]) {
      yield* rules(resource)
      for (const request of requests) expect(Exit.isFailure(yield* invoke(request).pipe(Effect.exit))).toBe(true)
    }
    yield* rules()
    for (const request of requests) expect(Exit.isSuccess(yield* invoke(request).pipe(Effect.exit))).toBe(true)
  }),
)

it.live("RLZX refuses host filesystem setup for sandbox workspace placements", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const location = yield* Location.Service
    const tools = yield* Tool.Service
    const host = yield* PluginHost.make(plugins, "rlzx.harness")
    const result = yield* PluginPromise.fromPromise(harness)
      .effect({
        ...host,
        location: new Location.Info({
          directory: location.directory,
          project: location.project,
          workspaceID: Workspace.ID.make("wrk_non_hosted"),
        }),
      })
      .pipe(Effect.exit)
    expect(Exit.isFailure(result)).toBe(true)
    expect((yield* tools.snapshot()).definitions.some((tool) => tool.name.startsWith("rlzx"))).toBe(false)
  }),
)

it.live("RLZX derived AST index survives plugin scope reconstruction in the real native SQLite KV", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const location = yield* Location.Service
    const tools = yield* Tool.Service
    yield* Effect.promise(() => Bun.write(join(location.directory, "saved.ts"), "export function storedFact() {}\n"))
    const run = (id: string) =>
      Effect.scoped(
        Effect.gen(function* () {
          yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
          const registry = yield* tools.snapshot()
          const result = yield* registry.execute({
            sessionID: Session.ID.make("ses_persisted_code_index"),
            agent: Agent.ID.make("build"),
            messageID: SessionMessage.ID.make("msg_persisted_index"),
            call: { type: "tool-call", id, name: toolFor("map"), input: { action: "map", budget: 16000 } },
          })
          const text =
            typeof result.content === "string"
              ? result.content
              : result.content?.find((part) => part.type === "text")?.text
          return JSON.parse(text!)
        }),
      )
    const first = yield* run("cold_index")
    const second = yield* run("restored_index")
    expect(first.stats).toMatchObject({ parserRuns: 1, fileReads: 1 })
    expect(second.stats).toMatchObject({ parserRuns: 0, fileReads: 0, cacheHits: 1 })
    expect(second.results).toEqual(first.results)
  }),
)

testEffect(Layer.empty).live("RLZX code map and symbol caches obey native canonical file permission assertions", () => {
  let denied = false
  const requests: Permission.AssertInput[] = []
  const policy = Layer.succeed(
    Permission.Service,
    Permission.Service.of({
      close: Effect.void,
      ask: (input) => Effect.succeed({ id: input.id ?? Permission.ID.create(), effect: "ask" }),
      assert: (input) =>
        Effect.sync(() => requests.push(input)).pipe(
          Effect.andThen(
            Effect.suspend(() =>
              denied && input.action === "read" && input.resources.some((resource) => resource.endsWith("dep.ts"))
                ? Effect.fail(
                    new Permission.BlockedError({ rules: [], permission: "read", resources: input.resources }),
                  )
                : Effect.void,
            ),
          ),
        ),
      assertNotDenied: () => Effect.void,
      allows: () => Effect.succeed(false),
      reply: () => Effect.void,
      get: () => Effect.succeed(undefined),
      forSession: () => Effect.succeed([]),
      list: () => Effect.succeed([]),
      nested: () => Effect.void,
    }),
  )
  return Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const tools = yield* Tool.Service
    const location = yield* Location.Service
    yield* Effect.promise(() => Bun.write(join(location.directory, "dep.ts"), "export const ready = true\n"))
    yield* Effect.promise(() => Bun.write(join(location.directory, "consumer.py"), "def run(): return True\n"))
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const registry = yield* tools.snapshot()
    const invoke = (id: string, input: Record<string, unknown>) =>
      registry.execute({
        sessionID: Session.ID.make("ses_code_index"),
        agent: Agent.ID.make("build"),
        messageID: SessionMessage.ID.make("msg_code_index"),
        call: { type: "tool-call", id, name: toolFor(input.action), input },
      })
    const first = yield* invoke("map", { action: "map", budget: 16000 })
    const text =
      typeof first.content === "string" ? first.content : first.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(text!)).toMatchObject({
      stats: { parserRuns: 2 },
      results: expect.arrayContaining([expect.objectContaining({ path: "consumer.py", language: "python" })]),
    })
    yield* invoke("symbols", { action: "symbols", path: "dep.ts" })
    denied = true
    expect(Exit.isFailure(yield* invoke("cached_map_denied", { action: "map" }).pipe(Effect.exit))).toBe(true)
    expect(
      Exit.isFailure(yield* invoke("cached_symbols_denied", { action: "symbols", path: "dep.ts" }).pipe(Effect.exit)),
    ).toBe(true)
    expect(
      requests.filter(
        (input) => input.action === "read" && input.resources.includes(join(location.directory, "dep.ts")),
      ).length,
    ).toBeGreaterThanOrEqual(3)
    denied = false
    const cleared = yield* invoke("clear_index", { action: "clear-index" })
    const clearText =
      typeof cleared.content === "string"
        ? cleared.content
        : cleared.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(clearText!)).toMatchObject({ removed: 2, sourceChanged: false })
    expect(yield* Effect.promise(() => Bun.file(join(location.directory, "dep.ts")).text())).toBe(
      "export const ready = true\n",
    )
  }).pipe(Effect.provide(makePluginTestLayer(policy)))
})

it.live("RLZX assesses declared work and scopes adaptive response budgets to the current native user turn", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const tools = yield* Tool.Service
    const hooks = yield* PluginHooks.Service
    const sessions = yield* Session.Service
    const location = yield* Location.Service
    const sessionID = Session.ID.make("ses_rlzx_assessment")
    yield* sessions.create({
      id: sessionID,
      title: "Task assessment",
      location: Location.Ref.make({ directory: location.directory }),
    })
    yield* Effect.promise(() => Bun.write(join(location.directory, "label.ts"), "export const label = 'Save'\n"))
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const registry = yield* tools.snapshot()
    const invoke = (id: string, input: Record<string, unknown>) =>
      registry
        .execute({
          sessionID,
          agent: Agent.ID.make("build"),
          messageID: SessionMessage.ID.make(`msg_${id}`),
          call: { type: "tool-call", id, name: toolFor(input.action), input },
        })
        .pipe(
          Effect.map((result) => {
            const text =
              typeof result.content === "string"
                ? result.content
                : result.content?.find((part) => part.type === "text")?.text
            if (!text) throw new Error("Tool content missing")
            return JSON.parse(text)
          }),
        )
    const context: SessionHooks["context"] = {
      sessionID,
      agent: Agent.ID.make("build"),
      model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("unavailable-catalog-model") }),
      system: [{ type: "text", text: "Preserve original instructions" }],
      messages: [{ id: "current-user", role: "user", content: [{ type: "text", text: "แก้คำผิดในข้อความปุ่ม" }] }],
      tools: {},
      options: { temperature: 0.5 },
    }
    yield* hooks.trigger("session", "context", context)
    const assessment = yield* invoke("assess", {
      action: "assess",
      task: { objective: "แก้คำผิดในข้อความปุ่ม", files: ["label.ts"], criteria: ["Label is correct"] },
    })
    expect(assessment).toMatchObject({
      mode: "flash",
      scopedToCurrentUserTurn: true,
      responseBudget: { bytes: 3000 },
      acceptance: [{ status: "not_verified" }],
      profile: { tools: null },
    })
    expect(yield* invoke("retrieve_small", { action: "retrieve", query: "label" })).toMatchObject({
      budgetBytes: 3000,
      results: [{ path: "label.ts" }],
    })
    expect(yield* invoke("retrieve_override", { action: "retrieve", query: "label", budget: 8000 })).toMatchObject({
      budgetBytes: 8000,
    })
    const before = structuredClone(context)
    yield* hooks.trigger("session", "context", context)
    expect(context).toEqual(before)
    context.messages = [{ id: "new-user", role: "user", content: [{ type: "text", text: "A different task" }] }]
    yield* hooks.trigger("session", "context", context)
    expect(yield* invoke("retrieve_reset", { action: "retrieve", query: "label" })).toMatchObject({ budgetBytes: 6000 })
    expect(context.model).toEqual(before.model)
    expect(context.options).toEqual(before.options)
    expect(yield* invoke("profile", { action: "model-profile" })).toMatchObject({
      selected: context.model,
      tools: null,
      limits: null,
    })
  }),
)

shellIt.live("RLZX records a real native shell verification and detects a subsequent source edit", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const tools = yield* Tool.Service
    const location = yield* Location.Service
    const sessions = yield* Session.Service
    const sessionID = Session.ID.make("ses_rlzx_native_shell")
    yield* sessions.create({
      id: sessionID,
      title: "RLZX native shell",
      location: Location.Ref.make({ directory: location.directory }),
    })
    yield* Effect.promise(() =>
      Bun.write(
        join(location.directory, "package.json"),
        JSON.stringify({
          name: "rlzx-native-shell",
          packageManager: "bun@1.4.4",
          scripts: { check: "bun --version" },
        }),
      ),
    )
    const host = yield* PluginHost.make(plugins, "rlzx.harness")
    yield* PluginPromise.fromPromise(harness).effect(host)
    yield* ShellTool.Plugin.effect(host)
    const snapshot = yield* tools.snapshot()
    const invoke = (id: string, name: string, input: Record<string, string>) =>
      snapshot.execute({
        sessionID,
        agent: Agent.ID.make("build"),
        messageID: SessionMessage.ID.make("msg_rlzx_native_shell"),
        call: { type: "tool-call", id, name, input },
      })
    yield* invoke("rlzx_prepare", toolFor("prepare"), { action: "prepare" })
    const executed = yield* invoke("rlzx_check", "shell", { command: "bun run check", workdir: location.directory })
    expect(executed.metadata?.exit).toBe(0)
    const reported = yield* invoke("rlzx_report", toolFor("report"), { action: "report" })
    const content =
      typeof reported.content === "string"
        ? reported.content
        : reported.content?.find((part) => part.type === "text")?.text
    const result = JSON.parse(content!)
    expect(result.status).toBe("passed")
    expect(result.checks[0].command).toBe("bun run check")
    const proposal = yield* invoke("rlzx_propose", toolFor("propose-experience"), {
      action: "propose-experience",
      path: "package.json",
      text: "Verify this package through its declared check script",
    })
    const proposalContent =
      typeof proposal.content === "string"
        ? proposal.content
        : proposal.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(proposalContent!).proposal).toMatchObject({
      state: "pending-review",
      evidence: { outcome: "passed" },
    })
    const inbox = yield* invoke("rlzx_experiences", toolFor("experiences"), { action: "experiences" })
    const inboxContent =
      typeof inbox.content === "string" ? inbox.content : inbox.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(inboxContent!).proposals).toMatchObject([{ stale: false }])
    yield* Effect.promise(() => Bun.write(join(location.directory, "new.ts"), "export const changed = true"))
    const edited = yield* invoke("rlzx_report_edited", toolFor("report"), { action: "report" })
    const text =
      typeof edited.content === "string" ? edited.content : edited.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(text!).status).toBe("stale")
    const stale = yield* invoke("rlzx_stale_experiences", toolFor("experiences"), { action: "experiences" })
    const staleContent =
      typeof stale.content === "string" ? stale.content : stale.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(staleContent!).proposals).toMatchObject([{ stale: true }])
  }),
)

it.live("RLZX registers and executes through the native tool registry", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const hooks = yield* PluginHooks.Service
    const tools = yield* Tool.Service
    const location = yield* Location.Service
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const snapshot = yield* tools.snapshot()
    const result = yield* snapshot.execute({
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      messageID: SessionMessage.ID.make("msg_rlzx_inspect"),
      call: { type: "tool-call", id: "call_rlzx_inspect", name: toolFor("inspect"), input: { action: "inspect", limit: 2 } },
    })
    const text =
      typeof result.content === "string" ? result.content : result.content?.find((part) => part.type === "text")?.text
    expect(text).toBeDefined()
    const inspected = JSON.parse(text!)
    expect(typeof inspected.workspace).toBe("string")
    expect(inspected.paths.length).toBeLessThanOrEqual(2)
    expect(typeof inspected.indexedPaths).toBe("number")
    const pathPage = yield* snapshot.execute({
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      messageID: SessionMessage.ID.make("msg_rlzx_paths"),
      call: { type: "tool-call", id: "call_rlzx_paths", name: toolFor("paths"), input: { action: "paths", offset: 2, limit: 2 } },
    })
    const pathContent =
      typeof pathPage.content === "string"
        ? pathPage.content
        : pathPage.content?.find((part) => part.type === "text")?.text
    const paged = JSON.parse(pathContent!)
    expect(paged.indexedPaths).toBe(inspected.indexedPaths)
    expect(paged).not.toHaveProperty("packages")
    const remembered = yield* snapshot.execute({
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      messageID: SessionMessage.ID.make("msg_rlzx_remember"),
      call: {
        type: "tool-call",
        id: "call_rlzx_remember",
        name: toolFor("remember"),
        input: { action: "remember", text: "Keep the user acceptance criteria" },
      },
    })
    const rememberedText =
      typeof remembered.content === "string"
        ? remembered.content
        : remembered.content?.find((part) => part.type === "text")?.text
    const note = JSON.parse(rememberedText!)
    const recalled = yield* snapshot.execute({
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      messageID: SessionMessage.ID.make("msg_rlzx_recall"),
      call: { type: "tool-call", id: "call_rlzx_recall", name: toolFor("recall"), input: { action: "recall" } },
    })
    const recalledText =
      typeof recalled.content === "string"
        ? recalled.content
        : recalled.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(recalledText!).notes[0].text).toBe("Keep the user acceptance criteria")
    const memoryContext: SessionHooks["context"] = {
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }),
      system: [],
      messages: [],
      options: {},
      tools: {},
    }
    yield* hooks.trigger("session", "context", memoryContext)
    expect(JSON.stringify(memoryContext)).not.toContain("Keep the user acceptance criteria")
    const forgotten = yield* snapshot.execute({
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      messageID: SessionMessage.ID.make("msg_rlzx_forget"),
      call: { type: "tool-call", id: "call_rlzx_forget", name: toolFor("forget"), input: { action: "forget", id: note.id } },
    })
    const forgottenText =
      typeof forgotten.content === "string"
        ? forgotten.content
        : forgotten.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(forgottenText!).removed).toBe(true)
    const cleared = yield* snapshot.execute({
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      messageID: SessionMessage.ID.make("msg_rlzx_clear_memory"),
      call: { type: "tool-call", id: "call_rlzx_clear_memory", name: toolFor("clear-memory"), input: { action: "clear-memory" } },
    })
    const clearedText =
      typeof cleared.content === "string"
        ? cleared.content
        : cleared.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(clearedText!).removed).toBe(0)
    yield* Effect.promise(() =>
      Bun.write(
        join(location.directory, "symbols.ts"),
        'import { value } from "./src"\nexport function run() { return value }\n',
      ),
    )
    const indexed = yield* snapshot.execute({
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      messageID: SessionMessage.ID.make("msg_rlzx_symbols"),
      call: {
        type: "tool-call",
        id: "call_rlzx_symbols",
        name: toolFor("symbols"),
        input: { action: "symbols", path: "symbols.ts" },
      },
    })
    const content =
      typeof indexed.content === "string"
        ? indexed.content
        : indexed.content?.find((part) => part.type === "text")?.text
    const symbols = JSON.parse(content!)
    expect(symbols.symbols).toEqual([{ name: "run", kind: "function", line: 2, exported: true }])
    expect(symbols.resolution).toBe("syntactic-only")
    yield* Effect.promise(() => Bun.write(join(location.directory, "dependency.ts"), "export const value = 1\n"))
    yield* Effect.promise(() =>
      Bun.write(
        join(location.directory, "symbols.ts"),
        'import { value } from "./dependency"\nexport function run() { return value }\n',
      ),
    )
    const linked = yield* snapshot.execute({
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      messageID: SessionMessage.ID.make("msg_rlzx_relations"),
      call: {
        type: "tool-call",
        id: "call_rlzx_relations",
        name: toolFor("relations"),
        input: { action: "relations", path: "symbols.ts", related: ["dependency.ts"] },
      },
    })
    const linkedContent =
      typeof linked.content === "string" ? linked.content : linked.content?.find((part) => part.type === "text")?.text
    const relationships = JSON.parse(linkedContent!)
    expect(relationships.cacheHit).toBe(false)
    expect(relationships.imports[0].definition).toEqual({ path: "dependency.ts", line: 1 })
    expect(relationships.imports[0].references).toEqual([{ path: "symbols.ts", line: 2 }])
    const reused = yield* snapshot.execute({
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      messageID: SessionMessage.ID.make("msg_rlzx_relations_cached"),
      call: {
        type: "tool-call",
        id: "call_rlzx_relations_cached",
        name: toolFor("relations"),
        input: { action: "relations", path: "symbols.ts", related: ["dependency.ts"] },
      },
    })
    const reusedContent =
      typeof reused.content === "string" ? reused.content : reused.content?.find((part) => part.type === "text")?.text
    expect(JSON.parse(reusedContent!).cacheHit).toBe(true)
    const loopResults: string[] = []
    for (const suffix of ["second", "third"]) {
      const result = yield* snapshot.execute({
        sessionID: Session.ID.make("ses_rlzx_inspect"),
        agent: Agent.ID.make("build"),
        messageID: SessionMessage.ID.make(`msg_rlzx_relations_${suffix}`),
        call: {
          type: "tool-call",
          id: `call_rlzx_relations_${suffix}`,
          name: toolFor("relations"),
          input: { action: "relations", path: "symbols.ts", related: ["dependency.ts"] },
        },
      })
      loopResults.push(
        typeof result.content === "string"
          ? result.content
          : (result.content ?? []).map((part) => (part.type === "text" ? part.text : "")).join("\n"),
      )
    }
    // The third identical outcome carries the notice in its own result; the second does not.
    expect(loopResults[0]).not.toContain("same result three times")
    expect(loopResults[1]).toContain("same result three times")
    expect(JSON.parse(loopResults[1].split("\n")[0]).cacheHit).toBe(true)
    const context: SessionHooks["context"] = {
      sessionID: Session.ID.make("ses_rlzx_inspect"),
      agent: Agent.ID.make("build"),
      model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }),
      system: [],
      messages: [],
      options: {},
      tools: {},
    }
    // The warning must never enter the system prompt: a system change mid-session breaks the provider's prompt cache.
    yield* hooks.trigger("session", "context", context)
    expect(context.system.map((part) => part.text)).toEqual([guidance])
    context.messages = [{ id: "user-before", role: "user", content: [{ type: "text", text: "first task" }] }]
    yield* hooks.trigger("session", "context", context)
    context.messages = [{ id: "user-after", role: "user", content: [{ type: "text", text: "new task" }] }]
    context.system = []
    yield* hooks.trigger("session", "context", context)
    expect(context.system.map((part) => part.text)).toEqual([guidance])
  }),
)

it.live("RLZX appends guidance once without altering model settings, messages or tool definitions", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const hooks = yield* PluginHooks.Service
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const event: SessionHooks["context"] = {
      sessionID: Session.ID.make("ses_rlzx_context"),
      agent: Agent.ID.make("build"),
      model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }),
      system: [{ type: "text", text: "Original upstream prompt" }],
      messages: [],
      options: { temperature: 0.7 },
      tools: {},
    }
    const before = structuredClone(event)
    yield* hooks.trigger("session", "context", event)
    yield* hooks.trigger("session", "context", event)
    expect(event.system.map((part) => part.text)).toEqual(["Original upstream prompt", guidance])
    expect(event.model).toEqual(before.model)
    expect(event.options).toEqual(before.options)
    expect(event.messages).toEqual(before.messages)
    expect(event.tools).toEqual(before.tools)
  }),
)

it.live("RLZX retrieves real source and reuses source-linked project notes across sessions through native tools", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const tools = yield* Tool.Service
    const hooks = yield* PluginHooks.Service
    const location = yield* Location.Service
    yield* Effect.promise(() =>
      Bun.write(join(location.directory, "runtime.ts"), "export const sourceFact = 'Bun runtime'\n"),
    )
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const registry = yield* tools.snapshot()
    const invoke = (session: string, id: string, input: Record<string, string>) =>
      registry
        .execute({
          sessionID: Session.ID.make(session),
          agent: Agent.ID.make("build"),
          messageID: SessionMessage.ID.make(`msg_${id}`),
          call: { type: "tool-call", id, name: toolFor(input.action), input },
        })
        .pipe(
          Effect.map((result) => {
            const text =
              typeof result.content === "string"
                ? result.content
                : result.content?.find((part) => part.type === "text")?.text
            if (!text) throw new Error("Tool content missing")
            return text
          }),
        )
    const retrieved = yield* invoke("ses_source_a", "retrieve", { action: "retrieve", query: "sourceFact" })
    expect(JSON.parse(retrieved)).toMatchObject({ results: [{ path: "runtime.ts", line: 1 }] })
    const reused = yield* invoke("ses_source_a", "retrieve_cached", { action: "retrieve", query: "sourceFact" })
    expect(JSON.parse(reused)).toMatchObject({ stats: { fileReads: 0 } })
    yield* invoke("ses_source_a", "project_note", {
      action: "remember",
      scope: "project",
      path: "runtime.ts",
      kind: "decision",
      text: "Use the Bun runtime in this project",
    })
    const recalled = yield* invoke("ses_source_b", "project_recall", { action: "recall", scope: "project" })
    expect(JSON.parse(recalled)).toMatchObject({
      notes: [{ originSession: "ses_source_a", stale: false, text: "Use the Bun runtime in this project" }],
    })
    const isolated = yield* invoke("ses_source_b", "session_recall", { action: "recall" })
    expect(JSON.parse(isolated)).toMatchObject({ total: 0 })
    const context: SessionHooks["context"] = {
      sessionID: Session.ID.make("ses_source_b"),
      agent: Agent.ID.make("build"),
      model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }),
      system: [],
      messages: [],
      tools: {},
      options: {},
    }
    yield* hooks.trigger("session", "context", context)
    expect(JSON.stringify(context)).not.toContain("Use the Bun runtime in this project")
    yield* Effect.promise(() =>
      Bun.write(join(location.directory, "runtime.ts"), "export const sourceFact = 'Node runtime'\n"),
    )
    const stale = yield* invoke("ses_source_b", "project_stale", { action: "recall", scope: "project" })
    expect(JSON.parse(stale)).toMatchObject({ notes: [{ stale: true, sourceState: "changed" }] })
  }),
)

it.live("RLZX inspector uses native usage and skill discovery without returning prompt or skill bodies", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const tools = yield* Tool.Service
    const location = yield* Location.Service
    const sessions = yield* Session.Service
    const skills = yield* Skill.Service
    const bus = yield* Bus.Service
    const session = yield* sessions.create({
      title: "Harness inspector",
      location: Location.Ref.make({ directory: location.directory }),
    })
    yield* bus.publish(SessionEvent.Synthetic, { sessionID: session.id, text: "private-prompt-body-must-not-appear" })
    yield* bus.publish(SessionEvent.UsageRecorded, {
      sessionID: session.id,
      source: "generate",
      cost: Money.USD.make(0.01),
      tokens: { input: 11, output: 3, reasoning: 0, cache: { read: 0, write: 0 } },
    })
    const assistantMessageID = SessionMessage.ID.make("msg_inspector_step")
    yield* bus.publish(SessionEvent.Step.Started, {
      sessionID: session.id,
      assistantMessageID,
      agent: Agent.ID.make("build"),
      model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }),
      started: Date.now(),
    })
    yield* bus.publish(SessionEvent.Step.FirstToken, { sessionID: session.id, assistantMessageID })
    yield* bus.publish(SessionEvent.Step.Ended, {
      sessionID: session.id,
      assistantMessageID,
      finish: "stop",
      cost: Money.USD.zero,
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    })
    yield* skills.transform((editor) =>
      editor.add({
        id: Skill.ID.make("rlzx-debug"),
        name: Skill.Name.make("Debugging"),
        description: "Debug failing code systematically",
        path: AbsolutePath.make(join(location.directory, "debug/SKILL.md")),
        content: "private-skill-body-must-not-appear",
      }),
    )
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const registry = yield* tools.snapshot()
    const invoke = (id: string, input: Record<string, string>) =>
      registry
        .execute({
          sessionID: session.id,
          agent: Agent.ID.make("build"),
          messageID: SessionMessage.ID.make(`msg_${id}`),
          call: { type: "tool-call", id, name: toolFor(input.action), input },
        })
        .pipe(
          Effect.map((result) => {
            const text =
              typeof result.content === "string"
                ? result.content
                : result.content?.find((part) => part.type === "text")?.text
            if (!text) throw new Error("Tool content missing")
            return text
          }),
        )
    const status = yield* invoke("inspector_status", { action: "status" })
    expect(JSON.parse(status)).toMatchObject({
      recordedUsage: { tokens: { input: 11, output: 3 }, costUSD: 0.01 },
      activeWindow: { messages: 2 },
      recentSteps: [{ id: assistantMessageID, firstTokenMs: expect.any(Number), completedMs: expect.any(Number) }],
    })
    expect(status).not.toContain("private-prompt-body-must-not-appear")
    const ranked = yield* invoke("inspector_skills", { action: "skill-search", query: "debug" })
    expect(JSON.parse(ranked)).toMatchObject({ results: [{ id: "rlzx-debug" }] })
    expect(ranked).not.toContain("private-skill-body-must-not-appear")
  }),
)

const repeatedPaths = (flag: string | undefined) =>
  Effect.gen(function* () {
    const previous = process.env.RLZX_LOOP_WARNING
    if (flag === undefined) delete process.env.RLZX_LOOP_WARNING
    else process.env.RLZX_LOOP_WARNING = flag
    try {
      const plugins = yield* Plugin.Service
      const tools = yield* Tool.Service
      yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
      const registry = yield* tools.snapshot()
      const results: string[] = []
      for (let index = 0; index < 4; index++) {
        const result = yield* registry.execute({
          sessionID: Session.ID.make("ses_rlzx_flag"),
          agent: Agent.ID.make("build"),
          messageID: SessionMessage.ID.make(`msg_rlzx_flag_${index}`),
          call: { type: "tool-call", id: `call_rlzx_flag_${index}`, name: toolFor("paths"), input: { action: "paths" } },
        })
        results.push(
          typeof result.content === "string"
            ? result.content
            : (result.content ?? []).map((part) => (part.type === "text" ? part.text : "")).join("\n"),
        )
      }
      return results
    } finally {
      if (previous === undefined) delete process.env.RLZX_LOOP_WARNING
      else process.env.RLZX_LOOP_WARNING = previous
    }
  })

it.live("RLZX loop notice rides on the third identical result by default and can be switched off", () =>
  Effect.gen(function* () {
    const results = yield* repeatedPaths(undefined)
    expect(results.map((text) => text.includes("same result three times"))).toEqual([false, false, true, false])
  }),
)

it.live("RLZX_LOOP_WARNING=0 never adds the notice", () =>
  Effect.gen(function* () {
    const results = yield* repeatedPaths("0")
    expect(results.some((text) => text.includes("same result three times"))).toBe(false)
  }),
)

const withEnv = <A, E, R>(vars: Record<string, string | undefined>, effect: Effect.Effect<A, E, R>) =>
  Effect.acquireUseRelease(
    Effect.sync(() => {
      const previous = Object.fromEntries(Object.keys(vars).map((key) => [key, process.env[key]]))
      for (const [key, value] of Object.entries(vars)) {
        if (value === undefined) delete process.env[key]
        else process.env[key] = value
      }
      return previous
    }),
    () => effect,
    (previous) =>
      Effect.sync(() => {
        for (const [key, value] of Object.entries(previous)) {
          if (value === undefined) delete process.env[key]
          else process.env[key] = value
        }
      }),
  )
const bytes = (value: unknown) => Buffer.byteLength(typeof value === "string" ? value : JSON.stringify(value))
const rlzxActionsOf = (definition: { inputSchema: unknown }) =>
  ((definition.inputSchema as { properties?: { action?: { enum?: string[] } } }).properties?.action?.enum ?? []) as string[]

it.live("RLZX registers four focused tools that cover all 20 actions once and shrink the prompt overhead", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const tools = yield* Tool.Service
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const definitions = (yield* tools.snapshot()).definitions.filter((tool) => tool.name.startsWith("rlzx"))
    expect(definitions.map((tool) => tool.name).sort()).toEqual(["rlzx_explore", "rlzx_memory", "rlzx_plan", "rlzx_verify"])
    for (const definition of definitions) expect(bytes(definition.description)).toBeLessThanOrEqual(450)
    const actions = definitions.flatMap(rlzxActionsOf)
    expect(actions).toHaveLength(20)
    expect(new Set(actions).size).toBe(20)
    expect(bytes(guidance)).toBeLessThanOrEqual(600)
    // Baseline at 74d5153: guidance 1,534 + single tool definition 3,192 = 4,726 bytes.
    expect(bytes(guidance) + definitions.reduce((sum, definition) => sum + bytes(definition), 0)).toBeLessThan(4726)
  }),
)

it.live("RLZX_SPLIT_TOOLS=0 keeps the single rlzx tool, with matching guidance, on the same handlers", () =>
  withEnv(
    { RLZX_SPLIT_TOOLS: "0" },
    Effect.gen(function* () {
      const plugins = yield* Plugin.Service
      const tools = yield* Tool.Service
      const hooks = yield* PluginHooks.Service
      const sessions = yield* Session.Service
      const location = yield* Location.Service
      yield* sessions.create({
        id: Session.ID.make("ses_rlzx_legacy"),
        title: "Legacy single tool",
        location: Location.Ref.make({ directory: location.directory }),
      })
      yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
      const registry = yield* tools.snapshot()
      const definitions = registry.definitions.filter((tool) => tool.name.startsWith("rlzx"))
      expect(definitions.map((tool) => tool.name)).toEqual(["rlzx"])
      expect(rlzxActionsOf(definitions[0]!)).toHaveLength(20)
      const text = (result: { content?: string | ReadonlyArray<{ type: string; text?: string }> }) =>
        typeof result.content === "string" ? result.content : (result.content ?? []).map((part) => part.text ?? "").join("")
      let sequence = 0
      for (const action of ["inspect", "recall", "report", "model-profile"]) {
        const result = yield* registry.execute({
          sessionID: Session.ID.make("ses_rlzx_legacy"),
          agent: Agent.ID.make("build"),
          messageID: SessionMessage.ID.make("msg_rlzx_legacy"),
          call: { type: "tool-call", id: `legacy_${sequence++}`, name: "rlzx", input: { action } },
        })
        expect(() => JSON.parse(text(result))).not.toThrow()
      }
      const event: SessionHooks["context"] = {
        sessionID: Session.ID.make("ses_rlzx_legacy"),
        agent: Agent.ID.make("build"),
        model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }),
        system: [{ type: "text", text: "Original upstream prompt" }],
        messages: [],
        options: {},
        tools: {},
      }
      yield* hooks.trigger("session", "context", event)
      const appended = event.system.at(-1)!.text
      expect(appended).toBe(buildGuidance({ split: false, compact: true }))
      expect(appended).not.toContain("rlzx_")
    }),
  ),
)

it.live("RLZX_COMPACT_GUIDANCE=0 restores the original guidance with tool names matching the split tools", () =>
  withEnv(
    { RLZX_COMPACT_GUIDANCE: "0" },
    Effect.gen(function* () {
      const plugins = yield* Plugin.Service
      const hooks = yield* PluginHooks.Service
      yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
      const event: SessionHooks["context"] = {
        sessionID: Session.ID.make("ses_rlzx_long_guidance"),
        agent: Agent.ID.make("build"),
        model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }),
        system: [],
        messages: [],
        options: {},
        tools: {},
      }
      yield* hooks.trigger("session", "context", event)
      yield* hooks.trigger("session", "context", event)
      expect(event.system.map((part) => part.text)).toEqual([buildGuidance({ split: true, compact: false })])
      expect(event.system[0]!.text).toContain("rlzx_explore inspect")
      expect(event.system[0]!.text).toContain("rlzx_verify prepare")
    }),
  ),
)

it.live("a session whose history calls the old single `rlzx` tool still replays and continues under split tools", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const hooks = yield* PluginHooks.Service
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const created = DateTime.makeUnsafe(0)
    const history = [
      SessionMessage.Assistant.make({
        id: SessionMessage.ID.make("msg_legacy_history"),
        type: "assistant",
        agent: AgentService.defaultID,
        model: { id: Model.ID.make("test"), providerID: Provider.ID.make("test") },
        content: [
          SessionMessage.AssistantTool.make({
            type: "tool",
            id: "old_call",
            name: "rlzx",
            state: SessionMessage.ToolStateCompleted.make({
              status: "completed",
              input: { action: "inspect" },
              content: [{ type: "text", text: "{}" }],
            }),
            time: { created, completed: created, ran: created },
          }),
        ],
        finish: "stop",
        time: { created, completed: created },
      }),
    ]
    // History replay never consults the tool registry, so the old name stays valid text in the transcript.
    const replayed = toLLMMessages(history, Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }))
    expect(JSON.stringify(replayed)).toContain('"name":"rlzx"')
    const event: SessionHooks["context"] = {
      sessionID: Session.ID.make("ses_rlzx_old_history"),
      agent: Agent.ID.make("build"),
      model: Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") }),
      system: [{ type: "text", text: "Original upstream prompt" }],
      messages: [{ id: "user-1", role: "user", content: [{ type: "text", text: "continue" }] }],
      options: {},
      tools: {},
    }
    yield* hooks.trigger("session", "context", event)
    expect(event.system.map((part) => part.text)).toEqual(["Original upstream prompt", guidance])
  }),
)

permissionIt.live("every RLZX action runs under allow and is refused before any work under a native read deny", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const tools = yield* Tool.Service
    const location = yield* Location.Service
    const agents = yield* AgentService.Service
    const sessions = yield* Session.Service
    const sessionID = Session.ID.make("ses_rlzx_matrix")
    yield* sessions.create({
      id: sessionID,
      title: "Action matrix",
      location: Location.Ref.make({ directory: location.directory }),
    })
    yield* Effect.promise(() => Bun.write(join(location.directory, "a.ts"), "export const a = 1\n"))
    const policy = (deny: boolean) =>
      agents.transform((editor) =>
        editor.update(Agent.ID.make("build"), (agent) => {
          agent.permissions = [
            { action: "*", resource: "*", effect: "allow" },
            ...(deny ? [{ action: "read", resource: "*", effect: "deny" as const }] : []),
          ]
        }),
      )
    yield* policy(false)
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const registry = yield* tools.snapshot()
    const inputs: Record<string, unknown>[] = [
      { action: "inspect" },
      { action: "paths" },
      { action: "symbols", path: "a.ts" },
      { action: "relations", path: "a.ts" },
      { action: "map" },
      { action: "clear-index" },
      { action: "retrieve", query: "a" },
      { action: "remember", text: "note" },
      { action: "recall" },
      { action: "forget", id: "missing" },
      { action: "clear-memory" },
      { action: "experiences" },
      { action: "forget-experience", id: "missing" },
      { action: "prepare" },
      { action: "report" },
      { action: "status" },
      { action: "assess", task: { objective: "Fix a typo" } },
      { action: "model-profile" },
      { action: "skill-search", query: "test" },
      { action: "propose-experience", text: "claim", path: "a.ts" },
    ]
    expect(new Set(inputs.map((input) => input.action)).size).toBe(20)
    let sequence = 0
    const run = (input: Record<string, unknown>) =>
      registry
        .execute({
          sessionID,
          agent: Agent.ID.make("build"),
          messageID: SessionMessage.ID.make("msg_rlzx_matrix"),
          call: { type: "tool-call", id: `matrix_${sequence++}`, name: toolFor(input.action), input },
        })
        .pipe(Effect.exit)
    // These legitimately refuse their placeholder input (unknown id, no fresh observed check outcomes): the handler ran
    // and said no. Their reachability is covered by the deny half below and by the dedicated tests above.
    const refusedByHandler = new Set(["propose-experience", "forget", "forget-experience"])
    const failedUnderAllow: string[] = []
    for (const input of inputs) {
      const exit = yield* run(input)
      if (!refusedByHandler.has(String(input.action)) && !Exit.isSuccess(exit)) failedUnderAllow.push(String(input.action))
    }
    expect(failedUnderAllow).toEqual([])
    yield* policy(true)
    const allowedUnderDeny: string[] = []
    for (const input of inputs) if (!Exit.isFailure(yield* run(input))) allowedUnderDeny.push(String(input.action))
    expect(allowedUnderDeny).toEqual([])
  }),
)

it.live("RLZX loop notice also reaches repeated identical errors without replacing them, and skips Code Mode", () =>
  Effect.gen(function* () {
    const plugins = yield* Plugin.Service
    const hooks = yield* PluginHooks.Service
    yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
    const after = (id: string, codemode: boolean, failed: boolean) => {
      const base = {
        tool: "read",
        codemode,
        sessionID: Session.ID.make("ses_rlzx_error_loop"),
        agent: Agent.ID.make("build"),
        messageID: SessionMessage.ID.make("msg_rlzx_error_loop"),
        id: Tool.CallID.make(id),
        input: { path: "missing.ts" },
      }
      return failed
        ? ({ ...base, status: "error", error: new Tool.Error({ message: "ENOENT: missing.ts" }) } as const)
        : ({ ...base, status: "completed", result: { content: "same" } } as const)
    }
    const errors = [0, 1, 2, 3].map((index) => after(`err_${index}`, false, true)) as unknown as ReadonlyArray<{ error: Error }>
    for (const event of errors) yield* hooks.trigger("tool", "execute.after", event as never)
    expect(errors.map((event) => event.error.message.includes("same result three times"))).toEqual([false, false, true, false])
    expect(errors[2]!.error.message.startsWith("ENOENT: missing.ts")).toBe(true)
    expect(errors[2]!.error).toBeInstanceOf(Tool.Error)

    // Code Mode programs read raw results: they are never annotated and never counted.
    const scripted = [0, 1, 2, 3].map((index) => after(`code_${index}`, true, false)) as unknown as ReadonlyArray<{
      result: { content: string }
    }>
    for (const event of scripted) yield* hooks.trigger("tool", "execute.after", event as never)
    expect(scripted.map((event) => event.result.content)).toEqual(["same", "same", "same", "same"])
  }),
)

const shellAfter = (flag: string | undefined, codemode = false) =>
  Effect.gen(function* () {
    const previous = process.env.RLZX_SHAPE_OUTPUT
    if (flag === undefined) delete process.env.RLZX_SHAPE_OUTPUT
    else process.env.RLZX_SHAPE_OUTPUT = flag
    try {
      const plugins = yield* Plugin.Service
      const hooks = yield* PluginHooks.Service
      yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
      const output = Array.from({ length: 1000 }, (_, index) => (index === 500 ? "FAIL src/a.test.ts" : `ok line number ${index}`)).join("\n")
      const event = {
        tool: "shell",
        codemode,
        sessionID: Session.ID.make("ses_rlzx_shape"),
        agent: Agent.ID.make("build"),
        messageID: SessionMessage.ID.make("msg_rlzx_shape"),
        id: Tool.CallID.make("call_rlzx_shape"),
        input: { command: "bun test" },
        status: "completed",
        result: {
          output: { output, exitCode: 1, outputPath: "/tmp/full.txt", wallTimeSeconds: 1 },
          content: [{ type: "text", text: output }],
          metadata: { status: "completed", exitCode: 1 },
        },
      } as const
      yield* hooks.trigger("tool", "execute.after", event as never)
      return { event, output }
    } finally {
      if (previous === undefined) delete process.env.RLZX_SHAPE_OUTPUT
      else process.env.RLZX_SHAPE_OUTPUT = previous
    }
  })

it.live("RLZX shapes long completed shell text by default and keeps failures, output and metadata", () =>
  Effect.gen(function* () {
    const { event, output } = yield* shellAfter(undefined)
    const text = (event.result.content as ReadonlyArray<{ text: string }>)[0]!.text
    expect(text).toContain("FAIL src/a.test.ts")
    expect(text).toContain("[RLZX:")
    expect(text.length).toBeLessThan(output.length)
    expect(event.result.output.output).toBe(output)
    expect(event.result.metadata).toEqual({ status: "completed", exitCode: 1 })
  }),
)

it.live("RLZX_SHAPE_OUTPUT=0 and Code Mode leave shell results untouched", () =>
  Effect.gen(function* () {
    for (const [flag, codemode] of [["0", false], [undefined, true]] as const) {
      const { event, output } = yield* shellAfter(flag, codemode)
      expect((event.result.content as ReadonlyArray<{ text: string }>)[0]!.text).toBe(output)
    }
  }),
)

type ReadEvent = { result: { content: ReadonlyArray<{ type: "text"; text: string }> } } & Record<string, unknown>

// RLZX_READ_DEDUP: a repeated identical read becomes a pointer only while the earlier result is still in context.
const readDedup = (flag: string | undefined, run: (api: {
  read: (id: string, text: string, path?: string) => ReadEvent
  verify: (history: ReadonlyArray<{ id: string; text: string }>) => Effect.Effect<any, any, any>
  after: (event: ReadEvent) => Effect.Effect<void, any, any>
}) => Effect.Effect<void, any, any>) =>
  Effect.gen(function* () {
    const previous = process.env.RLZX_READ_DEDUP
    const previousLoop = process.env.RLZX_LOOP_WARNING
    if (flag === undefined) delete process.env.RLZX_READ_DEDUP
    else process.env.RLZX_READ_DEDUP = flag
    // Isolate the feature: the loop notice would otherwise change the third identical result.
    process.env.RLZX_LOOP_WARNING = "0"
    try {
      const plugins = yield* Plugin.Service
      const hooks = yield* PluginHooks.Service
      yield* PluginPromise.fromPromise(harness).effect(yield* PluginHost.make(plugins, "rlzx.harness"))
      const sessionID = Session.ID.make(`ses_rlzx_dedup_${Math.random().toString(36).slice(2)}`)
      const ref = Model.Ref.make({ providerID: Provider.ID.make("test"), id: Model.ID.make("test") })
      const created = DateTime.makeUnsafe(0)
      const readEvent = (id: string, text: string, path = "src/big.ts") =>
        ({
          tool: "read",
          codemode: false,
          sessionID,
          agent: Agent.ID.make("build"),
          messageID: SessionMessage.ID.make("msg_rlzx_dedup"),
          id: Tool.CallID.make(id),
          input: { path },
          status: "completed",
          result: { output: { type: "text", content: text }, content: [{ type: "text", text }], metadata: { truncated: false } },
        }) as ReadEvent
      yield* run({
        read: readEvent,
        after: (event) => hooks.trigger("tool", "execute.after", event as never),
        // Messages are built by Core's own history conversion, so the fingerprint is matched against the stored form.
        verify: (history) =>
          Effect.gen(function* () {
          const event = {
            sessionID,
            agent: Agent.ID.make("build"),
            model: ref,
            system: [],
            messages: toLLMMessages(
              history.map((entry) =>
                SessionMessage.Assistant.make({
                  id: SessionMessage.ID.make(`msg_${entry.id}`),
                  type: "assistant",
                  agent: AgentService.defaultID,
                  model: { id: Model.ID.make("test"), providerID: Provider.ID.make("test") },
                  content: [
                    SessionMessage.AssistantTool.make({
                      type: "tool",
                      id: entry.id,
                      name: "read",
                      state: SessionMessage.ToolStateCompleted.make({
                        status: "completed",
                        input: { path: "src/big.ts" },
                        content: [{ type: "text", text: entry.text }],
                      }),
                      time: { created, completed: created, ran: created },
                    }),
                  ],
                  finish: "stop",
                  time: { created, completed: created },
                }),
              ),
              ref,
            ) as never,
            options: {},
            tools: {},
          } as never
          yield* hooks.trigger("session", "context", event)
          return (event as { messages: unknown }).messages
          }),
      })
    } finally {
      if (previous === undefined) delete process.env.RLZX_READ_DEDUP
      else process.env.RLZX_READ_DEDUP = previous
      if (previousLoop === undefined) delete process.env.RLZX_LOOP_WARNING
      else process.env.RLZX_LOOP_WARNING = previousLoop
    }
  })

const body = (label: string) => Array.from({ length: 200 }, (_, index) => `${index + 1}: ${label} line ${index}`).join("\n")
const textOf = (event: { result: { content: ReadonlyArray<{ text: string }> } }) => event.result.content[0]!.text

it.live("RLZX_READ_DEDUP replaces a repeated identical read only while the earlier result is in context", () =>
  readDedup("1", ({ read, verify, after }) =>
    Effect.gen(function* () {
      const text = body("same")
      const first = read("call_a", text)
      yield* after(first)
      expect(textOf(first)).toBe(text)

      // Same step, before the first result has been seen in context: never a source.
      const sameStep = read("call_same_step", text)
      yield* after(sameStep)
      expect(textOf(sameStep)).toBe(text)

      yield* verify([{ id: "call_same_step", text }])
      const repeated = read("call_b", text)
      yield* after(repeated)
      expect(textOf(repeated)).toContain("unchanged since tool call call_same_step")
      expect(textOf(repeated).length).toBeLessThan(text.length / 4)
      expect(repeated.result.content).toHaveLength(1)

      // A different range of the same file is a different read.
      const other = read("call_range", text)
      ;(other.input as { offset?: number }).offset = 50
      yield* after(other)
      expect(textOf(other)).toBe(text)
    }),
  ),
)

it.live("RLZX_READ_DEDUP gives up a source once compaction removed, shortened or rewrote its result", () =>
  readDedup("1", ({ read, verify, after }) =>
    Effect.gen(function* () {
      const text = body("kept")
      yield* after(read("call_src", text))

      // Compaction replaced the history: the source result is not in the messages any more.
      yield* verify([])
      const compacted = read("call_after_compaction", text)
      yield* after(compacted)
      expect(textOf(compacted)).toBe(text)

      // Pruned to a placeholder: present, but no longer the recorded content.
      yield* verify([{ id: "call_after_compaction", text: "[output pruned]" }])
      const pruned = read("call_after_prune", text)
      yield* after(pruned)
      expect(textOf(pruned)).toBe(text)

      // Still intact: dedup applies again.
      yield* verify([{ id: "call_after_prune", text }])
      const intact = read("call_intact", text)
      yield* after(intact)
      expect(textOf(intact)).toContain("unchanged since tool call call_after_prune")
    }),
  ),
)

it.live("RLZX_READ_DEDUP never matches a changed file", () =>
  readDedup("1", ({ read, verify, after }) =>
    Effect.gen(function* () {
      const text = body("before")
      yield* after(read("call_old", text))
      yield* verify([{ id: "call_old", text }])
      const edited = read("call_new", body("after"))
      yield* after(edited)
      expect(textOf(edited)).toBe(body("after"))
      // The new content is the next source; an unchanged repeat of it dedups.
      yield* verify([{ id: "call_old", text }, { id: "call_new", text: body("after") }])
      const repeat = read("call_repeat", body("after"))
      yield* after(repeat)
      expect(textOf(repeat)).toContain("unchanged since tool call call_new")
    }),
  ),
)

it.live("RLZX_READ_DEDUP is off by default and with 0, and leaves small reads and Code Mode alone", () =>
  Effect.gen(function* () {
    for (const flag of [undefined, "0"])
      yield* readDedup(flag, ({ read, verify, after }) =>
        Effect.gen(function* () {
          const text = body("off")
          yield* after(read("call_x", text))
          yield* verify([{ id: "call_x", text }])
          const repeated = read("call_y", text)
          yield* after(repeated)
          expect(textOf(repeated)).toBe(text)
        }),
      )
    yield* readDedup("1", ({ read, verify, after }) =>
      Effect.gen(function* () {
        const small = "1: tiny"
        yield* after(read("call_s1", small))
        yield* verify([{ id: "call_s1", text: small }])
        const smallAgain = read("call_s2", small)
        yield* after(smallAgain)
        expect(textOf(smallAgain)).toBe(small)

        const text = body("code")
        yield* after(read("call_c1", text))
        yield* verify([{ id: "call_c1", text }])
        const scripted = read("call_c2", text)
        yield* after({ ...scripted, codemode: true } as never)
        expect(textOf(scripted)).toBe(text)
      }),
    )
  }),
)

it.live("RLZX_READ_DEDUP tells the model when the source of an earlier pointer is gone", () =>
  readDedup("1", ({ read, verify, after }) =>
    Effect.gen(function* () {
      const text = body("pointed")
      yield* after(read("call_src", text))
      yield* verify([{ id: "call_src", text }])
      const repeated = read("call_ptr", text)
      yield* after(repeated)
      const pointerText = textOf(repeated)
      expect(pointerText).toContain("unchanged since tool call call_src")

      const intact = yield* verify([{ id: "call_src", text }, { id: "call_ptr", text: pointerText }])
      expect(JSON.stringify(intact)).toContain("unchanged since tool call call_src")

      // The source was compacted or pruned away but the newer pointer is still in the history.
      const orphaned = yield* verify([{ id: "call_ptr", text: pointerText }])
      expect(JSON.stringify(orphaned)).toContain("no longer in this conversation")
      expect(JSON.stringify(orphaned)).not.toContain("unchanged since tool call")
    }),
  ),
)
