import { Plugin } from "@opencode/plugin"
import { Schema } from "effect"
import { realpath } from "node:fs/promises"
import { relative, resolve } from "node:path"
import { createEvidence } from "./evidence"
import { inspect, listPaths } from "./repository"
import { attachLoopWarning, attachLoopWarningToError, createLoopDetector } from "./loop"
import { readFlags } from "./flags"
import { addShellDescription } from "./describe"
import { requestedThinkLanguage, thaiThinking } from "./language"
import { shapeShellResult, shapesCommand } from "./shape"
import { createReadDedup } from "./dedup"
import { changedPaths, createVerifyGate, declinesChecks, latestUserText, runGate } from "./gate"
import { checks } from "./checks"
import { attachText } from "./attach"
import { readSource } from "./source"
import type { createSemantic, Diagnostic } from "./diagnostics"
import { buildGuidance } from "./guidance"
import {
  descriptions,
  ExploreInput,
  exploreActions,
  LegacyInput,
  MemoryInput,
  memoryActions,
  PlanInput,
  planActions,
  VerifyInput,
  verifyActions,
} from "./tools"
import { createMemory } from "./memory"
import { namespace } from "./evidence"
import type { Model } from "@opencode/plugin"
import type { createExperience } from "./experience"
import type { createCodeIndex } from "./code-index"
import type { createSymbolIndex } from "./symbols"
import type { createRelationshipIndex } from "./relations"
import type { createRetrieval } from "./retrieval"

export { guidance } from "./guidance"

const Assessment = Schema.Struct({
  mode: Schema.Literals(["flash", "standard", "deep", "mission"]),
  user: Schema.String,
})

export default Plugin.define({
  id: "rlzx.harness",
  async setup(ctx) {
    if (ctx.location.workspaceID !== undefined)
      throw new Error(
        "RLZX host source intelligence is unavailable in sandbox/remote workspace placements; use native workspace file tools. No server-host path was read.",
      )
    const flags = readFlags()
    const guidance = buildGuidance({ split: flags.RLZX_SPLIT_TOOLS, compact: flags.RLZX_COMPACT_GUIDANCE })
    const root = await realpath(ctx.location.directory)
    // Native internal read policies match location-relative resources. Keep absolute
    // forms too so a canonical-path deny cannot be bypassed through an alias.
    const readResources = (files: readonly string[]) => [
      ...new Set(
        files.flatMap((file) => {
          const local = (relative(root, file) || ".").replaceAll("\\", "/")
          return [
            file.replaceAll("\\", "/"),
            resolve(ctx.location.directory, local).replaceAll("\\", "/"),
            local,
            ...(/^[A-Za-z0-9_-]+:(?:\/|~)/.test(local) ? [`./${local}`] : []),
          ]
        }),
      ),
    ]
    const evidence = createEvidence(root, ctx.storage)
    const loops = createLoopDetector()
    const memory = createMemory(root, ctx.storage)
    let symbolIndex: ReturnType<typeof createSymbolIndex> | undefined
    let relationshipIndex: ReturnType<typeof createRelationshipIndex> | undefined
    let retrieval: ReturnType<typeof createRetrieval> | undefined
    let experience: Promise<ReturnType<typeof createExperience>> | undefined
    let codeIndex: Promise<ReturnType<typeof createCodeIndex>> | undefined
    const repositoryIndex = () =>
      (codeIndex ??= (async () => {
        const { createCodeIndex } = await import("./code-index")
        return createCodeIndex(root, ctx.storage)
      })())
    const experienceInbox = () =>
      (experience ??= (async () => {
        const { createExperience } = await import("./experience")
        return createExperience(root, ctx.storage)
      })())
    const active = new Map<string, { user?: string; model: Model.Ref; declined: boolean }>()
    const modeKey = (session: string) => `${namespace(root, session)}/assessment`
    const modelInfo = async (session: string, resolveSession = false) => {
      const selected =
        active.get(session)?.model ??
        (resolveSession ? (await ctx.session.get({ sessionID: session })).model : undefined)
      if (!selected) return { selected, model: undefined }
      const catalog = await ctx.model.list({ location: { directory: root } })
      return {
        selected,
        model: catalog.data.find((item) => item.providerID === selected.providerID && item.id === selected.id),
      }
    }
    const responseBudget = async (session: string, explicit?: number) => {
      const { contextBudget } = await import("./task")
      const value = await ctx.storage.get(modeKey(session))
      const saved = value === undefined ? undefined : Schema.decodeUnknownSync(Assessment)(value)
      const mode = saved && saved.user === active.get(session)?.user ? saved.mode : "standard"
      const info = await modelInfo(session)
      return contextBudget(mode, info.model, explicit)
    }
    const reads = createReadDedup()
    const gate = createVerifyGate()
    // Diagnostics of each file as it was before an edit call ran, keyed by call id; the matching after-hook consumes it.
    type Snapshot = { syntax: Diagnostic[]; semantic?: Diagnostic[] }
    const before = new Map<string, Map<string, Snapshot | undefined>>()
    let semantic: ReturnType<typeof createSemantic> | undefined
    const editedScripts = async (tool: string, input: unknown) => {
      const { diagnosable } = await import("./diagnostics")
      return changedPaths(tool, input).filter(diagnosable).slice(0, 5)
    }
    // Undefined means "could not be checked": the file is then left out rather than reported as clean or as all new.
    const snapshotFile = async (file: string): Promise<Snapshot | undefined> => {
      try {
        const { createSemantic, syntaxDiagnostics } = await import("./diagnostics")
        if (!(await Bun.file(resolve(root, file)).exists())) return { syntax: [], semantic: [] }
        const source = await readSource(root, file)
        const syntax = syntaxDiagnostics(file, source.text)
        if (!flags.RLZX_EDIT_SEMANTIC) return { syntax }
        semantic ??= createSemantic(root)
        return { syntax, semantic: await semantic.diagnostics(file) }
      } catch {
        return undefined
      }
    }
    const unhealthy = new Set<string>()
    const exited = new Map<string, { exit?: number; status: string }>()
    const controller = new AbortController()
    let eventsHealthy = true
    const fail = (session: string) => {
      unhealthy.add(session)
      console.warn("[RLZX] Evidence tracking unavailable; native tool execution is unchanged")
    }
    const observing = (async () => {
      for await (const event of ctx.event.subscribe({ types: ["shell.exited"], signal: controller.signal })) {
        const value = event.data
        exited.set(value.id, { exit: value.exit, status: value.status })
        if (exited.size > 512) exited.delete(exited.keys().next().value!)
        await evidence.exited(value.id, value.exit, value.status)
      }
    })().catch(() => {
      if (!controller.signal.aborted) {
        eventsHealthy = false
        console.warn("[RLZX] Background evidence stream unavailable; pending checks must be reverified")
      }
    })
    const memoryCleanup = (async () => {
      for await (const event of ctx.event.subscribe({ types: ["session.deleted"], signal: controller.signal })) {
        await memory.clear(event.data.sessionID)
        active.delete(event.data.sessionID)
        reads.clear(event.data.sessionID)
        gate.clear(event.data.sessionID)
        await ctx.storage.remove(modeKey(event.data.sessionID))
        await (await experienceInbox()).clear(event.data.sessionID)
      }
    })().catch(() => {
      if (!controller.signal.aborted)
        console.warn("[RLZX] Memory deletion stream unavailable; use clear-memory before deleting a session")
    })

    // Handlers keep the exact behavior of the original single tool; only their grouping into tools changes.
    type Editor = Parameters<Parameters<typeof ctx.tool.transform>[0]>[0]
    type Call = Parameters<Parameters<Editor["add"]>[0]["execute"]>[1]
    type Authorize = (files: readonly string[]) => Promise<void>
    type Handler<Input> = (input: Input, call: Call, authorize: Authorize) => Promise<unknown>
    type Handlers<Actions extends string, Input> = { readonly [Action in Actions]: Handler<Input> }
    const assertRoot = (call: Call) =>
      ctx.permission.assert({
        action: "read",
        resources: readResources([root]),
        save: [root],
        sessionID: call.sessionID,
        agent: call.agent,
        source: { type: "tool", messageID: call.messageID, id: call.id },
      })
    const authorizer =
      (call: Call): Authorize =>
      async (files) => {
        if (!files.length) return
        await ctx.permission.assert({
          action: "read",
          resources: readResources(files),
          save: [],
          sessionID: call.sessionID,
          agent: call.agent,
          source: { type: "tool", messageID: call.messageID, id: call.id },
        })
      }
    const evidenceReport = (call: Call) =>
      evidence.report(call.sessionID, !unhealthy.has(call.sessionID) && eventsHealthy, call.signal)

    const exploreHandlers: Handlers<(typeof exploreActions)[number], typeof ExploreInput.Type> = {
      inspect: (input, call) => inspect(root, input.path ?? ".", input.offset ?? 0, input.limit ?? 60, call.signal),
      paths: (input, call) => listPaths(root, input.path ?? ".", input.offset ?? 0, input.limit ?? 60, call.signal),
      symbols: async (input, call, authorize) =>
        (symbolIndex ??= (await import("./symbols")).createSymbolIndex(root))(
          input.path ?? ".",
          input.offset ?? 0,
          input.limit ?? 60,
          call.signal,
          authorize,
        ),
      relations: async (input, call, authorize) =>
        (relationshipIndex ??= (await import("./relations")).createRelationshipIndex(root))(
          input.path ?? ".",
          input.related ?? [],
          input.offset ?? 0,
          input.limit ?? 60,
          call.signal,
          authorize,
        ),
      map: async (input, call, authorize) =>
        (await repositoryIndex()).map({
          path: input.path,
          query: input.query,
          offset: input.offset,
          scanOffset: input.scanOffset,
          limit: input.limit,
          budget: (await responseBudget(call.sessionID, input.budget)).bytes,
          signal: call.signal,
          authorize,
        }),
      "clear-index": async (_input, call) => (await repositoryIndex()).clear(call.signal),
      retrieve: async (input, call, authorize) =>
        (retrieval ??= (await import("./retrieval")).createRetrieval(root))({
          query: input.query ?? "",
          path: input.path,
          limit: input.limit,
          budget: (await responseBudget(call.sessionID, input.budget)).bytes,
          signal: call.signal,
          authorize,
        }),
    }

    const memoryHandlers: Handlers<(typeof memoryActions)[number], typeof MemoryInput.Type> = {
      remember: (input, call, authorize) =>
        input.scope === "project"
          ? memory.rememberProject(call.sessionID, input.text ?? "", input.path ?? "", input.kind, authorize, call.signal)
          : memory.remember(call.sessionID, input.text ?? ""),
      recall: async (input, call, authorize) =>
        input.scope === "project"
          ? memory.recallProject(
              input.offset ?? 0,
              input.limit ?? 5,
              input.query ?? "",
              (await responseBudget(call.sessionID, input.budget)).bytes,
              authorize,
              call.signal,
            )
          : memory.recall(call.sessionID, input.offset ?? 0, input.limit ?? 5, input.query ?? ""),
      forget: async (input, call) =>
        input.scope === "project" ? memory.forgetProject(input.id ?? "") : memory.forget(call.sessionID, input.id ?? ""),
      "clear-memory": async (input, call) =>
        input.scope === "project" ? memory.clearProject() : memory.clear(call.sessionID),
      "propose-experience": async (input, call, authorize) =>
        (await experienceInbox()).propose(
          call.sessionID,
          input.text ?? "",
          input.path ?? "",
          () => evidenceReport(call),
          authorize,
          call.signal,
        ),
      experiences: async (input, call, authorize) =>
        (await experienceInbox()).list(
          call.sessionID,
          (await responseBudget(call.sessionID, input.budget)).bytes,
          input.offset,
          authorize,
          call.signal,
        ),
      "forget-experience": async (input, call) => (await experienceInbox()).forget(call.sessionID, input.id ?? ""),
    }

    const verifyHandlers: Handlers<(typeof verifyActions)[number], typeof VerifyInput.Type> = {
      prepare: (input, call) => evidence.prepare(call.sessionID, input.path ?? ".", call.signal, gate.code(call.sessionID)),
      report: (_input, call) => evidenceReport(call),
      status: async (_input, call) => {
        const { inspectSession } = await import("./intelligence")
        return inspectSession(root, ctx.session, call.sessionID)
      },
    }

    const planHandlers: Handlers<(typeof planActions)[number], typeof PlanInput.Type> = {
      assess: async (input, call) => {
        const { assessTask, capabilityProfile, contextBudget } = await import("./task")
        const info = await modelInfo(call.sessionID, true)
        const profile = capabilityProfile(info.model, info.selected)
        if (!input.task) throw new Error("assess requires a declared task")
        const assessment = assessTask(input.task)
        const user = active.get(call.sessionID)?.user
        if (user) await ctx.storage.set(modeKey(call.sessionID), { mode: assessment.mode, user })
        return {
          ...assessment,
          profile,
          responseBudget: contextBudget(assessment.mode, info.model, input.budget),
          scopedToCurrentUserTurn: !!user,
        }
      },
      "model-profile": async (_input, call) => {
        const { capabilityProfile } = await import("./task")
        const info = await modelInfo(call.sessionID, true)
        return capabilityProfile(info.model, info.selected)
      },
      "skill-search": async (input, call) => {
        const { rankSkills } = await import("./intelligence")
        const catalog = await ctx.skill.list()
        const result = rankSkills(
          catalog.data,
          input.query ?? "",
          (await responseBudget(call.sessionID, input.budget)).bytes,
          input.limit,
        )
        const skillIDs = [
          ...new Set([
            ...result.results.map((item) => item.id),
            ...result.duplicates.flatMap((item) => [item.id, item.duplicateOf]),
          ]),
        ]
        if (skillIDs.length)
          await ctx.permission.assert({
            action: "skill",
            resources: skillIDs,
            save: [],
            sessionID: call.sessionID,
            agent: call.agent,
            source: { type: "tool", messageID: call.messageID, id: call.id },
          })
        return result
      },
    }

    await ctx.tool.transform((tools) => {
      // One definition per tool; every call asserts the same project read permission before any action runs.
      const register = <Input extends { readonly action: string }>(
        name: string,
        description: string,
        schema: Schema.Codec<Input, any, never, never>,
        handlers: { readonly [action: string]: Handler<Input> },
      ) =>
        tools.add({
          name,
          description,
          input: schema,
          options: { codemode: false, permission: "read" },
          async execute(input: Input, call: Call) {
            await assertRoot(call)
            const result = await handlers[input.action]!(input, call, authorizer(call))
            return { content: JSON.stringify(result), metadata: { action: input.action } }
          },
        })
      if (flags.RLZX_SPLIT_TOOLS) {
        register("rlzx_explore", descriptions.explore, ExploreInput, exploreHandlers)
        register("rlzx_memory", descriptions.memory, MemoryInput, memoryHandlers)
        register("rlzx_verify", descriptions.verify, VerifyInput, verifyHandlers)
        register("rlzx_plan", descriptions.plan, PlanInput, planHandlers)
      } else
        // The legacy input is the union of every group's fields; each handler is only reached for its own actions.
        register<typeof LegacyInput.Type>("rlzx", descriptions.legacy, LegacyInput, {
          ...exploreHandlers,
          ...memoryHandlers,
          ...verifyHandlers,
          ...planHandlers,
        } as unknown as { readonly [action: string]: Handler<typeof LegacyInput.Type> })
    })
    await ctx.tool.hook("execute.before", async (event) => {
      if (event.tool !== "shell") return
      try {
        await evidence.before(event.sessionID, event.id, event.input)
      } catch {
        fail(event.sessionID)
      }
    })
    await ctx.tool.hook("execute.before", async (event) => {
      if (!flags.RLZX_EDIT_DIAGNOSTICS || event.codemode) return
      try {
        const files = await editedScripts(event.tool, event.input)
        if (!files.length) return
        before.set(event.id, new Map(await Promise.all(files.map(async (file) => [file, await snapshotFile(file)] as const))))
        if (before.size > 64) before.delete(before.keys().next().value!)
      } catch {
        before.delete(event.id)
      }
    })
    type After = Parameters<Parameters<typeof ctx.tool.hook<"execute.after">>[1]>[0]
    const recordShellEvidence = async (event: After) => {
      if (event.tool !== "shell") return
      try {
        if (event.status === "error")
          await evidence.after(event.sessionID, event.id, { status: "error", error: event.error.message })
        else {
          await evidence.after(event.sessionID, event.id, {
            status: "completed",
            metadata: event.result.metadata,
            output: event.result.output,
            content:
              typeof event.result.content === "string" ? event.result.content : JSON.stringify(event.result.content),
          })
          // A fast background command may exit before execute.after publishes its shell pointer.
          const metadata = event.result.metadata
          if (typeof metadata?.shellID === "string") {
            const value = exited.get(metadata.shellID)
            if (value) await evidence.exited(metadata.shellID, value.exit, value.status)
          }
        }
      } catch {
        fail(event.sessionID)
      }
    }
    await ctx.tool.hook("execute.after", async (event) => {
      // Best-effort diagnostic: never change native tool success or permissions.
      // The signal is computed from the untouched result, so the warning can never alter its own signature.
      // Code Mode programs consume raw tool results, so they are neither observed nor annotated.
      const looping =
        flags.RLZX_LOOP_WARNING &&
        !event.codemode &&
        loops.observe({
          session: event.sessionID,
          id: event.id,
          tool: event.tool,
          input: event.input,
          status: event.status,
          output: event.status === "error" ? event.error.message : (event.result.content ?? event.result.output),
        })
      // The verify gate only needs to know which files a finished edit changed.
      if (flags.RLZX_VERIFY_GATE && !event.codemode && event.status === "completed")
        gate.edited(event.sessionID, changedPaths(event.tool, event.input))
      // Evidence for shell checks is recorded from the original result first; the warning is attached last.
      await recordShellEvidence(event)
      // Shaping and dedup are optimizations: if one throws, the executed tool call must still return its result.
      try {
        // Only the text the model reads is shaped; Code Mode programs, failed commands and content viewers keep the raw result.
        if (
          flags.RLZX_SHAPE_OUTPUT &&
          !event.codemode &&
          event.tool === "shell" &&
          event.status === "completed" &&
          shapesCommand((event.input as { command?: unknown }).command)
        )
          event.result = shapeShellResult(event.result)
        // A repeated identical read becomes a pointer only while the earlier result is verifiably still in context.
        if (flags.RLZX_READ_DEDUP && !event.codemode && event.tool === "read" && event.status === "completed") {
          const input = event.input as { path?: unknown; offset?: unknown; limit?: unknown }
          if (typeof input.path === "string") {
            const text = reads.record({
              session: event.sessionID,
              id: event.id,
              path: input.path,
              offset: input.offset,
              limit: input.limit,
              content: event.result.content,
            })
            if (text) event.result = { ...event.result, content: [{ type: "text", text }] }
          }
        }
      } catch {
        console.warn("[RLZX] Output optimization skipped for one result; native tool output is unchanged")
      }
      if (looping)
        if (event.status === "completed") event.result = attachLoopWarning(event.result)
        else event.error = attachLoopWarningToError(event.error)
    })
    // Registered after the loop notice so the loop detector sees the result untouched; errors are appended last.
    await ctx.tool.hook("execute.after", async (event) => {
      const snapshots = before.get(event.id)
      if (!snapshots) return
      before.delete(event.id)
      if (event.status !== "completed" || event.codemode) return
      try {
        const { formatDiagnostics, newDiagnostics } = await import("./diagnostics")
        const found = await Promise.all(
          [...snapshots].map(async ([file, previous]) => {
            const after = previous ? await snapshotFile(file) : undefined
            if (!previous || !after) return { file, items: [] as Diagnostic[] }
            return {
              file,
              items: [
                ...newDiagnostics(previous.syntax, after.syntax),
                ...(previous.semantic && after.semantic ? newDiagnostics(previous.semantic, after.semantic) : []),
              ],
            }
          }),
        )
        const note = formatDiagnostics(found)
        if (note) event.result = attachText(event.result, note)
      } catch {
        console.warn("[RLZX] Edit diagnostics skipped for one result; native tool output is unchanged")
      }
    })
    await ctx.session.hook("context", (event) => {
      const user = event.messages.filter((message) => message.role === "user").at(-1)
      active.set(event.sessionID, {
        user: user?.id,
        model: event.model,
        declined: declinesChecks(latestUserText(event.messages)),
      })
      gate.begin(event.sessionID, user?.id)
      if (active.size > 256) active.delete(active.keys().next().value!)
      loops.begin(event.sessionID, user?.id)
      if (flags.RLZX_READ_DEDUP) reads.verify(event.sessionID, event.messages)
      if (!event.system.some((part) => part.text === guidance)) event.system.push({ type: "text", text: guidance })
      // The app's "think in Thai" setting rides on the prompt's metadata; it never reaches the model as user text.
      if (
        flags.RLZX_THINK_LANGUAGE &&
        requestedThinkLanguage(event.messages) === "th" &&
        !event.system.some((part) => part.text === thaiThinking)
      )
        event.system.push({ type: "text", text: thaiThinking })
      // The app labels each command with this sentence; without it the app guesses a label from the command text.
      if (flags.RLZX_STEP_DESCRIPTIONS)
        addShellDescription(event.tools, flags.RLZX_THINK_LANGUAGE && requestedThinkLanguage(event.messages) === "th")
    })
    // Before the session goes idle after code changes nothing has checked, ask the model to run the project's checks.
    if (flags.RLZX_VERIFY_GATE)
      await ctx.session.hook("experimental.idle", async (event) => {
        await runGate(gate, {
          session: event.sessionID,
          background: event.background,
          declined: active.get(event.sessionID)?.declined ?? false,
          verified: async () =>
            (await evidence.report(event.sessionID, !unhealthy.has(event.sessionID) && eventsHealthy)).status === "passed",
          discover: async (files) => {
            const found = await checks(root, files[0]!, files)
            // Preparing records the plan, so the commands the reminder names are tracked as evidence when the model runs them.
            if (found.checks.length) await evidence.prepare(event.sessionID, files[0]!, undefined, files)
            return found.checks
          },
          remind: (text) => ctx.session.synthetic({ sessionID: event.sessionID, text, description: "RLZX: verify changes" }),
        })
      })
    return async () => {
      controller.abort()
      semantic?.dispose()
      await Promise.all([observing, memoryCleanup])
    }
  },
})
