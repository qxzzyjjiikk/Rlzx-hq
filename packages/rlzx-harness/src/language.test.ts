import { expect, test } from "bun:test"
import { requestedThinkLanguage, thaiThinking } from "./language"

test("the latest user message decides the thinking language", () => {
  expect(requestedThinkLanguage([])).toBeUndefined()
  expect(requestedThinkLanguage([{ role: "user" }])).toBeUndefined()
  expect(requestedThinkLanguage([{ role: "user", metadata: { rlzx: { thinkLanguage: "th" } } }])).toBe("th")
  // Turning the setting off applies from the next prompt, even with an older Thai prompt in history.
  expect(
    requestedThinkLanguage([
      { role: "user", metadata: { rlzx: { thinkLanguage: "th" } } },
      { role: "assistant" },
      { role: "user", metadata: {} },
    ]),
  ).toBeUndefined()
  // Assistant or tool metadata never switches it on.
  expect(
    requestedThinkLanguage([{ role: "user" }, { role: "assistant", metadata: { rlzx: { thinkLanguage: "th" } } }]),
  ).toBeUndefined()
})

test("unknown values and shapes are ignored", () => {
  expect(requestedThinkLanguage([{ role: "user", metadata: { rlzx: { thinkLanguage: "fr" } } }])).toBeUndefined()
  expect(requestedThinkLanguage([{ role: "user", metadata: { rlzx: "th" } }])).toBeUndefined()
  expect(requestedThinkLanguage([{ role: "user", metadata: { rlzx: null } }])).toBeUndefined()
})

test("the instruction keeps code and commands untouched", () => {
  expect(thaiThinking).toContain("Thai")
  expect(thaiThinking).toContain("Keep code")
})
