import { expect, test } from "bun:test"
import { storyTool } from "../storybook/current-session-scenarios"
import { contextActivityIcon } from "./tool-activity"
import { shellDescription, shellPurpose } from "./shell-purpose"

const read = storyTool("read", "read", "completed", { path: "/repo/app.ts" })

test.each([
  { name: "idle", tools: [], busy: false, reasoning: false, icon: "mcp" },
  { name: "read result", tools: [read], busy: false, reasoning: false, icon: "book-open" },
  { name: "reasoning history", tools: [], busy: false, reasoning: true, icon: "brain" },
  { name: "thinking after a read", tools: [read], busy: true, reasoning: false, icon: "brain" },
  { name: "completed mixed work", tools: [read], busy: false, reasoning: true, icon: "book-open" },
  {
    name: "active command",
    tools: [storyTool("shell", "shell", "running", { command: "bun test" })],
    busy: true,
    reasoning: false,
    icon: "terminal",
  },
  {
    name: "active search before a completed read",
    tools: [storyTool("search", "grep", "running", { pattern: "test" }), read],
    busy: true,
    reasoning: true,
    icon: "magnifying-glass",
  },
  {
    name: "streaming search",
    tools: [storyTool("search", "websearch", "streaming", { query: "docs" })],
    busy: true,
    reasoning: false,
    icon: "magnifying-glass",
  },
  {
    name: "failed read",
    tools: [storyTool("read", "read", "error", { path: "/missing.ts" })],
    busy: false,
    reasoning: false,
    icon: "book-open",
  },
])("context activity uses the actual current operation: $name", ({ tools, busy, reasoning, icon }) => {
  expect(contextActivityIcon(tools, busy, reasoning)).toBe(icon)
})

test.each([
  ["bun test src", "test"],
  ["bun run build", "build"],
  ["npm run typecheck", "types"],
  ["git diff --stat", "changes"],
  ["rg TODO packages", "search"],
  ["python3 app.py", "program"],
  ["unknown-command --flag", "terminal"],
] as const)("shell purpose describes work without showing raw command: %s", (command, purpose) => {
  expect(shellPurpose(command)).toBe(purpose)
})

test("agent prose is shown only when it is not another command", () => {
  expect(shellDescription("Run the calculator demo")).toBe("Run the calculator demo")
  expect(shellDescription("bun run build && echo done")).toBeUndefined()
  expect(shellDescription("Run bun test src/tools/tool-activity.test.ts")).toBeUndefined()
  expect(shellDescription("python3 app.py")).toBeUndefined()
})
