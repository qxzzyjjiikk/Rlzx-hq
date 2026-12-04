import type { SessionMessageAssistantTool } from "@opencode/client/promise"

export function contextActivityIcon(
  tools: readonly SessionMessageAssistantTool[],
  busy: boolean,
  reasoning: boolean,
) {
  const active = tools.findLast((tool) => tool.state.status === "running" || tool.state.status === "streaming")

  if (!active && (busy || (reasoning && tools.length === 0))) return "brain"
  const name = (active ?? tools.at(-1))?.name

  if (name === "read") return "book-open"
  if (name === "shell" || name === "execute") return "terminal"
  if (name === "grep" || name === "glob" || name === "websearch" || name === "list") return "magnifying-glass"
  return "mcp"
}
