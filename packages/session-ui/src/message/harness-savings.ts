import type { SessionMessageAssistant } from "@opencode/client/promise"
import { currentToolOutput } from "./current-tool-state"

/** What the RLZX harness trimmed from a turn's tool results, read from the notes it leaves in the results themselves. */
export type HarnessSavings = {
  /** Lines the harness cut from long command output (`[RLZX: N lines omitted]`). */
  omittedLines: number
  /** File reads the harness answered with a note that the file was unchanged since an earlier read. */
  unchangedReads: number
}

const omitted = /\[RLZX: (\d+) lines omitted\]/g
const unchanged = /\[RLZX: [^\]]*? is unchanged since tool call /g

/**
 * The harness runs on the server and the app has no channel to it, so the only trace it leaves is its own notes in
 * finished tool results. A turn with none has no savings to show.
 */
export function harnessSavings(messages: readonly SessionMessageAssistant[]): HarnessSavings | undefined {
  const total = messages
    .flatMap((message) => message.content)
    .flatMap((part) => (part.type === "tool" && part.state.status === "completed" ? [currentToolOutput(part)] : []))
    .reduce<HarnessSavings>(
      (sum, output) => ({
        omittedLines:
          sum.omittedLines + [...(output ?? "").matchAll(omitted)].reduce((lines, match) => lines + Number(match[1]), 0),
        unchangedReads: sum.unchangedReads + [...(output ?? "").matchAll(unchanged)].length,
      }),
      { omittedLines: 0, unchangedReads: 0 },
    )

  return total.omittedLines + total.unchangedReads > 0 ? total : undefined
}
