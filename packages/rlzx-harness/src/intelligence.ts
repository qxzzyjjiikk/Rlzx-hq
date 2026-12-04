import type { Plugin } from "@opencode/plugin"
import { realpath } from "node:fs/promises"
import { digest } from "./repository"

type Skills = ReadonlyArray<{ id: string; name: string; description?: string; content: string }>
const clipped = (text: string, bytes: number) =>
  new TextDecoder().decode(Buffer.from(text).subarray(0, bytes), { stream: true })

export function rankSkills(skills: Skills, query: string, budget = 6000, limit = 8) {
  if (!query.trim() || Buffer.byteLength(query) > 256) throw new Error("Skill query must be 1–256 UTF-8 bytes")
  if (!Number.isInteger(budget) || budget < 1024 || budget > 16_384)
    throw new Error("Skill budget must be 1024–16384 UTF-8 bytes")
  if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new Error("Skill limit must be 1–20")
  const words = [...new Set(query.toLowerCase().match(/[\p{L}\p{N}_-]+/gu) ?? [])].slice(0, 16)
  if (!words.length) throw new Error("Skill query needs searchable terms")
  const ranked = skills
    .slice(0, 2048)
    .map((skill) => ({
      skill,
      score: words.reduce(
        (score, word) =>
          score +
          (skill.name.toLowerCase().includes(word) || skill.id.toLowerCase().includes(word) ? 6 : 0) +
          (skill.description?.toLowerCase().includes(word) ? 2 : 0),
        0,
      ),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.skill.id.localeCompare(b.skill.id))
  const versions = new Map<string, string>()
  const duplicates: Array<{ id: string; duplicateOf: string }> = []
  const results = []
  for (const item of ranked.slice(0, 40)) {
    const bytes = Buffer.byteLength(item.skill.content)
    const version = bytes <= 256 * 1024 ? digest(item.skill.content) : null
    const previous = version ? versions.get(version) : undefined
    if (previous) {
      duplicates.push({ id: item.skill.id, duplicateOf: previous })
      continue
    }
    if (version) versions.set(version, item.skill.id)
    results.push({
      id: item.skill.id,
      name: clipped(item.skill.name, 120),
      description: clipped(item.skill.description ?? "", 280),
      score: item.score,
      bodyUtf8Bytes: bytes,
      version,
      nameConflict: ranked.some(
        (other) =>
          other.skill.id !== item.skill.id &&
          other.skill.name === item.skill.name &&
          other.skill.content !== item.skill.content,
      ),
    })
    if (results.length >= limit) break
  }
  const output = {
    method: "native catalog lexical ranking",
    completeCatalog: skills.length <= 2048,
    matched: ranked.length,
    results,
    duplicates,
    budgetBytes: budget,
    trust:
      "Search is not a trust audit. Load chosen IDs through the native skill tool and its permissions; review referenced scripts separately.",
    limitations:
      "Hashes version SKILL.md content only. Duplicate/conflict hints cover ranked candidates, not semantic contradictions or dependency compatibility. Existing discovery, catalog and model selection are unchanged.",
  }
  while (Buffer.byteLength(JSON.stringify(output)) > budget && results.length) results.pop()
  while (Buffer.byteLength(JSON.stringify(output)) > budget && duplicates.length) duplicates.pop()
  if (Buffer.byteLength(JSON.stringify(output)) > budget) throw new Error("Skill metadata exceeds the budget")
  return output
}

/** Categories are based on native error codes, never a model's guess or copied response body. */
export function failureCategory(type: string) {
  if (type.startsWith("harness.")) return "runtime"
  if (type.includes("context") || type.includes("output-limit")) return "context"
  if (type.includes("permission") || type.includes("declined")) return "permission"
  if (type.startsWith("provider.")) return "provider"
  if (type.startsWith("tool.")) return "tool"
  if (type === "aborted") return "interruption"
  return "unknown"
}

export async function inspectSession(
  root: string,
  session: Plugin.Context["session"],
  sessionID: Parameters<Plugin.Context["session"]["get"]>[0]["sessionID"],
) {
  const info = await session.get({ sessionID })
  if ((await realpath(info.location.directory)) !== root)
    throw new Error("Inspector Session does not belong to this hosted workspace")
  const context = await session.context({ sessionID })
  const messages = context.slice(-1000)
  const assistants = messages.filter((message) => message.type === "assistant")
  const tools = assistants.flatMap((message) => message.content.filter((part) => part.type === "tool"))
  const failures = assistants.flatMap((message) => [
    ...(message.error ? [failureCategory(message.error.type)] : []),
    ...message.content.flatMap((part) =>
      part.type === "tool" && part.state.status === "error" ? [failureCategory(part.state.error.type)] : [],
    ),
  ])
  return {
    scope: "current-session-only",
    model: info.model ?? null,
    lastOutcome: info.outcome ?? null,
    recordedUsage: {
      tokens: info.tokens,
      costUSD: info.cost,
      source: "native Session totals, including auxiliary requests",
    },
    activeWindow: {
      messages: context.length,
      analyzed: messages.length,
      completeAnalysis: context.length <= 1000,
      steps: assistants.length,
      activatedSkills: messages.filter((message) => message.type === "skill").length,
      tools: {
        total: tools.length,
        completed: tools.filter((tool) => tool.state.status === "completed").length,
        failed: tools.filter((tool) => tool.state.status === "error").length,
        pending: tools.filter((tool) => tool.state.status === "running" || tool.state.status === "streaming").length,
      },
    },
    recentSteps: assistants.slice(-8).map((message) => ({
      id: message.id,
      firstTokenMs: message.time.firstToken ? Math.max(0, message.time.firstToken - message.time.created) : null,
      completedMs: message.time.completed ? Math.max(0, message.time.completed - message.time.created) : null,
      inputTokens: message.tokens
        ? message.tokens.input + message.tokens.cache.read + message.tokens.cache.write
        : null,
      outputTokens: message.tokens ? message.tokens.output + message.tokens.reasoning : null,
    })),
    failureCategories: [...new Set(failures)],
    limitations:
      "Counts/timings cover the active context window, not compacted-away history. Native token usage may be provider-reported or estimated and pricing may be unavailable. Error categories locate a subsystem, not a proven root cause. No prompt bodies, tool arguments or raw errors are returned.",
  }
}
